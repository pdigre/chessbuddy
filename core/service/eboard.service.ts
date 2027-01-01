import { Chess, SQUARES } from 'chess.js';
import { FEN } from '../model/fen';
import { bluetoothService, mediaService, playService } from './index.service';

export class EboardService {
  /** Minimum stable duration (ms) before committing a move that can still slide further. */
  slideDelayMs = 1000;

  // Track last full board string (a8..h1) for move detection.
  private lastBrd: string | null = null;
  private lastMove: string | null = null;
  private botBrd: string | null = null;
  private slideTimer?: ReturnType<typeof setTimeout>;
  private pendingMove: { move: [number, number]; brd: string } | null = null;

  reset() {
    this.clearPendingMove();
    this.lastBrd = null;
    this.lastMove = null;
    this.botBrd = null;
  }

  clearPendingMove() {
    if (this.slideTimer) {
      clearTimeout(this.slideTimer);
      this.slideTimer = undefined;
    }
    this.pendingMove = null;
  }

  setExpectedBoard(brd: string | null) {
    this.clearPendingMove();
    this.botBrd = brd;
  }

  copyBoard() {
    if (this.lastBrd) {
      const fen = playService.fen;
      const i = fen.indexOf(' ');
      playService.fen = FEN.brd2fen(this.lastBrd) + fen.substring(i);
      bluetoothService.clearLeds();
      this.reset();
    }
  }

  onBoardUpdate(brd: string) {
    if (brd === this.lastBrd) {
      return;
    }

    console.log('Bluetooth: Board: ' + FEN.brd2fen(brd) + ' "' + brd + '"');
    this.lastBrd = brd;
    this.clearPendingMove();

    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    if (brd === startBrd) {
      // Reset if starting position
      console.log('BLE: Board starting pos ');
      if (playService.log.length > 0 || playService.fen !== FEN.NEW_GAME) {
        playService.resetGameAction();
      }
      bluetoothService.clearLeds();
      this.lastMove = brd;
      this.botBrd = null;
      return;
    }

    if (brd === this.botBrd) {
      // Check if updated according to Bot
      console.log('BLE: Updated BOT position ');
      this.lastMove = brd;
      bluetoothService.clearLeds();
      this.botBrd = null;
      mediaService.soundClick();
      return;
    }

    if (!this.lastMove) {
      this.lastMove = brd;
      return;
    }

    if (this.botBrd !== null) {
      return;
    }

    // New human move
    const move = EboardService.detectMove(this.lastMove, brd);
    if (!move) {
      return;
    }

    const legalTargets = EboardService.getLegalTargets(playService.fen, move[0]);
    if (!legalTargets.has(SQUARES[move[1]])) {
      bluetoothService.signalIllegal();
      return;
    }

    if (
      this.slideDelayMs > 0 &&
      EboardService.canContinueSlide(playService.fen, move[0], move[1], legalTargets)
    ) {
      this.pendingMove = { move, brd };
      this.slideTimer = setTimeout(() => {
        if (this.pendingMove?.brd === brd && this.botBrd === null) {
          this.commitMove(move, brd);
        }
      }, this.slideDelayMs);
      return;
    }

    this.commitMove(move, brd);
  }

  private commitMove(move: [number, number], brd: string) {
    this.clearPendingMove();
    this.lastMove = brd;
    console.log('Bluetooth: Move: ' + SQUARES[move[0]] + ' ' + SQUARES[move[1]]);

    const isLegalMove = playService.pieceMoveAction(SQUARES[move[0]], SQUARES[move[1]]);
    if (isLegalMove) {
      bluetoothService.signalMove(move);
    } else {
      bluetoothService.signalIllegal();
    }
  }

  static getLegalTargets(fen: string, from: number): Set<string> {
    const square = SQUARES[from];
    if (!square) return new Set();
    try {
      const legalMoves = new Chess(fen).moves({ square, verbose: true });
      return new Set(legalMoves.map(m => m.to));
    } catch {
      return new Set();
    }
  }

  /**
   * Returns true if the piece moved from `from` to `to` still has at least one legal
   * destination further along the same straight or diagonal ray past `to`.
   * Covers 2-step initial pawn pushes, rook/bishop/queen slides, and king slides toward castling.
   */
  static canContinueSlide(
    fen: string,
    from: number,
    to: number,
    legalTargets?: Set<string>
  ): boolean {
    const fromRow = Math.floor(from / 8);
    const fromCol = from % 8;
    const toRow = Math.floor(to / 8);
    const toCol = to % 8;
    const dRow = toRow - fromRow;
    const dCol = toCol - fromCol;

    if (dRow === 0 && dCol === 0) {
      return false;
    }

    const isStraight = dRow === 0 || dCol === 0;
    const isDiagonal = Math.abs(dRow) === Math.abs(dCol);
    if (!isStraight && !isDiagonal) {
      return false;
    }

    const targets = legalTargets ?? EboardService.getLegalTargets(fen, from);
    const stepRow = Math.sign(dRow);
    const stepCol = Math.sign(dCol);

    let r = toRow + stepRow;
    let c = toCol + stepCol;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      if (targets.has(SQUARES[r * 8 + c])) {
        return true;
      }
      r += stepRow;
      c += stepCol;
    }
    return false;
  }

  /**
   * Detect if a move is legal and finished.
   * Castling and promotion are typical moves that require more than one piece to be moved
   * same thing with killing pieces.
   * We may need to distinguish sliding moves and allow a timer for completing them.
   */
  static detectMove(brd1: string, brd2: string): [number, number] | null {
    let from = -1;
    for (let i = 0; i < 64; i++) {
      const c1 = brd1.charAt(i);
      const c2 = brd2.charAt(i);
      if (c2 == ' ' && c1 != ' ') {
        if (from == -1 || c1.toUpperCase() == 'K') {
          // Castling - keep king move
          from = i;
        }
      }
    }
    if (from == -1) {
      return null;
    }
    let to = -1;
    for (let i = 0; i < 64; i++) {
      const c1 = brd1.charAt(i);
      const c2 = brd2.charAt(i);
      if (c1 != c2) {
        // Piece different
        const src = brd1.charAt(from);
        // Check incomplete
        if (src == 'P' && i < 8) {
          // Promotion white
          if (c2 == 'Q' || c2 == 'R' || c2 == 'B' || c2 == 'N') {
            to = i;
          }
        } else if (src == 'p' && i > 55) {
          // Promotion black
          if (c2 == 'q' || c2 == 'r' || c2 == 'b' || c2 == 'n') {
            to = i;
          }
        } else if (src == 'K' && from == 60 && (i == 58 || i == 62)) {
          // Castling white
          if (
            c2 == 'K' &&
            ((i == 58 && brd2.charAt(59) == 'R') || (i == 62 && brd2.charAt(61) == 'R'))
          ) {
            to = i;
          }
        } else if (src == 'k' && from == 4 && (i == 2 || i == 6)) {
          // Castling black
          if (
            c2 == 'k' &&
            ((i == 6 && brd2.charAt(5) == 'r') || (i == 2 && brd2.charAt(3) == 'r'))
          ) {
            to = i;
          }
        } else if (c2 == src) {
          // Simple move to
          to = i;
        }
      }
    }
    return to == -1 ? null : [from, to];
  }
}

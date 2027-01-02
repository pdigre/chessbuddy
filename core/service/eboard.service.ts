import { Chess, SQUARES } from 'chess.js';
import { runInAction } from 'mobx';
import { FEN } from '../model/fen';
import { bluetoothService, configService, mediaService, playService } from './index.service';

export type PromotionPiece = 'b' | 'n' | 'r' | 'q';
export type DetectedMove = [number, number] | [number, number, PromotionPiece];

export class EboardService {
  /** Minimum stable duration (ms) before committing a move that can still slide further. */
  get slideDelayMs(): number {
    return configService.bt.getSlideDelayMs();
  }

  set slideDelayMs(ms: number) {
    configService.bt.slideDelay = ms;
  }

  // Track last full board string (a8..h1) for move detection.
  private lastBrd: string | null = null;
  private lastMove: string | null = null;
  private botBrd: string | null = null;
  private slideTimer?: ReturnType<typeof setTimeout>;
  private pendingMove: { move: DetectedMove; brd: string } | null = null;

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

  getExpectedBoard(): string | null {
    return this.botBrd;
  }

  copyBoard() {
    if (this.lastBrd) {
      const fen = playService.fen;
      const i = fen.indexOf(' ');
      runInAction(() => {
        playService.fen = FEN.brd2fen(this.lastBrd!) + fen.substring(i);
      });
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

    const slideDelayMs = this.slideDelayMs;
    if (
      slideDelayMs > 0 &&
      EboardService.canContinueSlide(playService.fen, move[0], move[1], legalTargets)
    ) {
      this.pendingMove = { move, brd };
      this.slideTimer = setTimeout(() => {
        if (this.pendingMove?.brd === brd && this.botBrd === null) {
          this.commitMove(move, brd);
        }
      }, slideDelayMs);
      return;
    }

    this.commitMove(move, brd);
  }

  private commitMove(move: DetectedMove, brd: string) {
    this.clearPendingMove();
    this.lastMove = brd;
    const promoSuffix = move[2] ? '=' + move[2].toUpperCase() : '';
    console.log('Bluetooth: Move: ' + SQUARES[move[0]] + ' ' + SQUARES[move[1]] + promoSuffix);

    const isLegalMove = playService.pieceMoveAction(SQUARES[move[0]], SQUARES[move[1]], move[2]);
    if (isLegalMove) {
      bluetoothService.signalMove([move[0], move[1]]);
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
   * Castling, promotion, and en passant require more than one piece change on the board,
   * same thing with killing pieces.
   * We may need to distinguish sliding moves and allow a timer for completing them.
   */
  static detectMove(brd1: string, brd2: string): DetectedMove | null {
    const vacated: number[] = [];
    for (let i = 0; i < 64; i++) {
      const c1 = brd1.charAt(i);
      const c2 = brd2.charAt(i);
      if (c2 == ' ' && c1 != ' ') {
        vacated.push(i);
      }
    }
    if (vacated.length == 0) {
      return null;
    }

    // Castling - keep king move when both king and rook squares are vacated.
    let from = vacated.find(i => brd1.charAt(i).toUpperCase() == 'K') ?? vacated[0];

    // Multi-vacate moves without a king (e.g. en passant): pick the vacated square
    // whose piece landed on a destination square.
    if (vacated.length > 1 && brd1.charAt(from).toUpperCase() != 'K') {
      const match = vacated.find(v => {
        const piece = brd1.charAt(v);
        for (let i = 0; i < 64; i++) {
          if (brd1.charAt(i) != brd2.charAt(i) && brd2.charAt(i) == piece) {
            return true;
          }
        }
        return false;
      });
      if (match !== undefined) {
        from = match;
      }
    }

    let to = -1;
    let promotion: PromotionPiece | undefined;
    const src = brd1.charAt(from);
    for (let i = 0; i < 64; i++) {
      const c1 = brd1.charAt(i);
      const c2 = brd2.charAt(i);
      if (c1 != c2) {
        // Piece different
        // Check incomplete
        if (src == 'P' && i < 8) {
          // Promotion white
          if (c2 == 'Q' || c2 == 'R' || c2 == 'B' || c2 == 'N') {
            to = i;
            promotion = c2.toLowerCase() as PromotionPiece;
          }
        } else if (src == 'p' && i > 55) {
          // Promotion black
          if (c2 == 'q' || c2 == 'r' || c2 == 'b' || c2 == 'n') {
            to = i;
            promotion = c2 as PromotionPiece;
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
          // En passant: diagonal pawn move onto an empty square is incomplete until the
          // adjacent enemy pawn is also removed from the board.
          if (EboardService.isIncompleteEnPassant(src, from, i, brd1, brd2)) {
            continue;
          }
          // Simple move to
          to = i;
        }
      }
    }
    if (to == -1) {
      return null;
    }
    return promotion ? [from, to, promotion] : [from, to];
  }

  private static isIncompleteEnPassant(
    src: string,
    from: number,
    to: number,
    brd1: string,
    brd2: string
  ): boolean {
    if (src != 'P' && src != 'p') return false;
    if (brd1.charAt(to) != ' ') return false;

    const fromRow = Math.floor(from / 8);
    const fromCol = from % 8;
    const toRow = Math.floor(to / 8);
    const toCol = to % 8;
    const expectedDRow = src == 'P' ? -1 : 1;
    if (toRow - fromRow != expectedDRow || Math.abs(toCol - fromCol) != 1) {
      return false;
    }

    const capturedSq = fromRow * 8 + toCol;
    const enemyPawn = src == 'P' ? 'p' : 'P';
    return brd1.charAt(capturedSq) == enemyPawn && brd2.charAt(capturedSq) == enemyPawn;
  }
}

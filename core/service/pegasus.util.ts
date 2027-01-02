import { Chess, SQUARES } from 'chess.js';
import { FEN } from '../model/fen';

// DGT Pegasus BLE (Nordic UART Service) UUIDs
export const PEGASUS_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const PEGASUS_WRITE_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
export const PEGASUS_NOTIFY_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

// Host -> Board commands
export const CMD_RESET = new Uint8Array([0x40]);
export const CMD_BOARD_DUMP = new Uint8Array([0x42]);
export const CMD_UPDATE_BOARD = new Uint8Array([0x44]);
export const CMD_BATTERY = new Uint8Array([0x4c]);
export const CMD_DEVKEY_STATE = new Uint8Array([0x5a]);
// Developer key handshake required by DGT Pegasus firmware to unlock real occupancy data
export const CMD_DEVKEY = new Uint8Array([0x63, 0x07, 0xbe, 0xf5, 0xae, 0xdd, 0xa9, 0x5f, 0x00]);
export const CMD_LEDS_OFF = new Uint8Array([0x60, 0x02, 0x00, 0x00]);

// Board -> Host message IDs (bit 7 always set)
export const MSG_BOARD_DUMP = 0x86;
export const MSG_FIELD_UPDATE = 0x8e;
export const MSG_BATTERY_STATUS = 0xa0;
export const MSG_DEVKEY_STATE = 0xa5;

// Hardware-calibrated LED defaults (speed 0x02 = normal blink, mode 0 = steady, intensity 0x05 = medium-bright)
export const DEFAULT_LED_SPEED = 0x02;
export const DEFAULT_LED_MODE = 0x00;
export const DEFAULT_LED_INTENSITY = 0x05;

const HEADER_LENGTH = 3;
const MAX_FRAME_LENGTH = 256;
const LOCKED_SQUARE_BYTE = 0x7f;

export interface PegasusFrame {
  type: number;
  payload: Uint8Array;
}

/**
 * Encodes a DGT Pegasus LED illumination command:
 * `0x60 <payloadLen> 0x05 <speed> <mode> <intensity> <squareIndices...> 0x00`
 */
export function encodePegasusLeds(
  squares: number[],
  speed = DEFAULT_LED_SPEED,
  mode = DEFAULT_LED_MODE,
  intensity = DEFAULT_LED_INTENSITY
): Uint8Array {
  if (squares.length === 0) {
    return CMD_LEDS_OFF;
  }
  const validSquares = squares.filter(sq => sq >= 0 && sq < 64);
  if (validSquares.length === 0) {
    return CMD_LEDS_OFF;
  }
  const out = new Uint8Array(6 + validSquares.length + 1);
  out[0] = 0x60;
  out[1] = out.length - 2;
  out[2] = 0x05;
  out[3] = speed & 0xff;
  out[4] = mode & 0xff;
  out[5] = intensity & 0xff;
  for (let i = 0; i < validSquares.length; i++) {
    out[6 + i] = validSquares[i] & 0xff;
  }
  out[out.length - 1] = 0x00;
  return out;
}

/**
 * Reassembles framed DGT Pegasus messages arriving across arbitrary BLE notification chunks.
 * Frame header: `[type (bit7=1), lenHi (7-bit), lenLo (7-bit), ...payload]`
 * Total frame length (including 3-byte header): `(lenHi << 7) | lenLo`.
 */
export class PegasusFrameParser {
  private buffer: number[] = [];

  reset() {
    this.buffer = [];
  }

  feed(chunk: Uint8Array): PegasusFrame[] {
    for (let i = 0; i < chunk.length; i++) {
      this.buffer.push(chunk[i]);
    }

    const frames: PegasusFrame[] = [];
    while (this.buffer.length >= HEADER_LENGTH) {
      const type = this.buffer[0];
      const lenHi = this.buffer[1];
      const lenLo = this.buffer[2];

      if ((type & 0x80) === 0 || (lenHi & 0x80) !== 0 || (lenLo & 0x80) !== 0) {
        this.buffer.shift();
        continue;
      }

      const totalLen = ((lenHi & 0x7f) << 7) | (lenLo & 0x7f);
      if (totalLen < HEADER_LENGTH || totalLen > MAX_FRAME_LENGTH) {
        this.buffer.shift();
        continue;
      }

      if (this.buffer.length < totalLen) {
        break;
      }

      const payload = new Uint8Array(this.buffer.slice(HEADER_LENGTH, totalLen));
      this.buffer.splice(0, totalLen);
      frames.push({ type, payload });
    }

    return frames;
  }
}

export function isLockedBoardDump(payload: Uint8Array): boolean {
  if (payload.length !== 64) return false;
  for (let i = 0; i < 64; i++) {
    if (payload[i] !== LOCKED_SQUARE_BYTE) {
      return false;
    }
  }
  return true;
}

export function isStartOccupancy(occupancy: readonly boolean[]): boolean {
  if (occupancy.length !== 64) return false;
  for (let i = 0; i < 64; i++) {
    const shouldBeOccupied = i < 16 || i >= 48;
    if (occupancy[i] !== shouldBeOccupied) {
      return false;
    }
  }
  return true;
}

function matchesBoardOccupancy(occupancy: readonly boolean[], brd: string): boolean {
  for (let i = 0; i < 64; i++) {
    if (occupancy[i] !== (brd.charAt(i) !== ' ')) {
      return false;
    }
  }
  return true;
}

function applyPieceMove(brd: string, from: number, to: number): string {
  const chars = brd.split('');
  const src = chars[from];
  chars[from] = ' ';
  if (src === 'P' && to < 8) {
    chars[to] = 'Q';
  } else if (src === 'p' && to > 55) {
    chars[to] = 'q';
  } else {
    chars[to] = src;
  }
  return chars.join('');
}

/**
 * Translates DGT Pegasus occupancy-only sensor events into 64-char piece board strings
 * (`a8..h1`) compatible with EboardService, using the current chess position (`fen`)
 * and optional expected post-bot board (`expectedBrd`).
 */
export class OccupancyBoardTracker {
  private occupancy: boolean[] = new Array<boolean>(64).fill(false);
  private hasDump = false;
  private referenceBrd: string | null = null;
  private liftedSquares = new Set<number>();
  private lastPlacedSquare: number | null = null;

  reset() {
    this.occupancy.fill(false);
    this.hasDump = false;
    this.referenceBrd = null;
    this.liftedSquares.clear();
    this.lastPlacedSquare = null;
  }

  getOccupancy(): readonly boolean[] {
    return this.occupancy;
  }

  applyBoardDump(payload: Uint8Array): boolean {
    if (payload.length !== 64 || isLockedBoardDump(payload)) {
      return false;
    }
    for (let i = 0; i < 64; i++) {
      this.occupancy[i] = payload[i] !== 0;
    }
    this.hasDump = true;
    this.liftedSquares.clear();
    this.lastPlacedSquare = null;
    return true;
  }

  applyFieldUpdate(square: number, pieceCode: number, fen?: string): boolean {
    if (!this.hasDump || square < 0 || square >= 64) {
      return false;
    }
    if (fen !== undefined) {
      this.syncReference(fen);
    }
    const occupied = pieceCode !== 0;
    const prev = this.occupancy[square];
    if (prev === occupied) {
      return false;
    }
    this.occupancy[square] = occupied;
    if (!occupied) {
      this.liftedSquares.add(square);
    } else {
      this.lastPlacedSquare = square;
    }
    return true;
  }

  private syncReference(fen: string) {
    const currentBrd = FEN.fen2brd(fen);
    if (this.referenceBrd !== currentBrd) {
      this.referenceBrd = currentBrd;
      this.liftedSquares.clear();
      this.lastPlacedSquare = null;
    }
  }

  /**
   * Resolves the current physical occupancy into a 64-char piece board string (`a8..h1`),
   * or `null` when no meaningful board update should be emitted (e.g. still waiting for
   * the user to mirror a bot move).
   */
  resolveBoard(fen: string, expectedBrd: string | null): string | null {
    if (!this.hasDump) {
      return null;
    }

    if (isStartOccupancy(this.occupancy)) {
      const startBrd = FEN.fen2brd(FEN.NEW_GAME);
      this.referenceBrd = startBrd;
      this.liftedSquares.clear();
      this.lastPlacedSquare = null;
      return startBrd;
    }

    if (expectedBrd !== null) {
      if (matchesBoardOccupancy(this.occupancy, expectedBrd)) {
        this.referenceBrd = expectedBrd;
        this.liftedSquares.clear();
        this.lastPlacedSquare = null;
        return expectedBrd;
      }
      return null;
    }

    this.syncReference(fen);
    const currentBrd = this.referenceBrd!;

    if (matchesBoardOccupancy(this.occupancy, currentBrd)) {
      this.liftedSquares.clear();
      this.lastPlacedSquare = null;
      return currentBrd;
    }

    const vacated: number[] = [];
    const added: number[] = [];
    for (let i = 0; i < 64; i++) {
      const wasOccupied = currentBrd.charAt(i) !== ' ';
      if (wasOccupied && !this.occupancy[i]) {
        vacated.push(i);
      } else if (!wasOccupied && this.occupancy[i]) {
        added.push(i);
      }
    }

    // Quiet move, sliding intermediate square, or quiet promotion (1 vacated, 1 added)
    if (vacated.length === 1 && added.length === 1) {
      return applyPieceMove(currentBrd, vacated[0], added[0]);
    }

    // Capture or capture-promotion (1 vacated, 0 added, target square was lifted and re-occupied)
    if (vacated.length === 1 && added.length === 0) {
      const from = vacated[0];
      const captureTarget = this.findCaptureTarget(from);
      if (captureTarget !== null) {
        return applyPieceMove(currentBrd, from, captureTarget);
      }
    }

    // Multi-square legal moves (castling: 2 vacated + 2 added; en passant: 2 vacated + 1 added)
    if (vacated.length === 2 && (added.length === 1 || added.length === 2)) {
      const specialBrd = this.matchLegalMoveOccupancy(fen);
      if (specialBrd !== null) {
        return specialBrd;
      }
    }

    // Incomplete transition (piece lifted in the air, castling mid-move, etc.)
    const chars = currentBrd.split('');
    for (const sq of vacated) {
      chars[sq] = ' ';
    }
    return chars.join('');
  }

  private findCaptureTarget(from: number): number | null {
    if (
      this.lastPlacedSquare !== null &&
      this.lastPlacedSquare !== from &&
      this.liftedSquares.has(this.lastPlacedSquare) &&
      this.occupancy[this.lastPlacedSquare]
    ) {
      return this.lastPlacedSquare;
    }
    for (const sq of this.liftedSquares) {
      if (sq !== from && this.occupancy[sq]) {
        return sq;
      }
    }
    return null;
  }

  private matchLegalMoveOccupancy(fen: string): string | null {
    try {
      const chess = new Chess(fen);
      const moves = chess.moves({ verbose: true });
      for (const m of moves) {
        const next = new Chess(fen);
        next.move(m);
        const nextBrd = FEN.fen2brd(next.fen());
        if (matchesBoardOccupancy(this.occupancy, nextBrd)) {
          return nextBrd;
        }
      }
    } catch {
      // ignore invalid FEN
    }
    return null;
  }
}

export function squareNameFromIndex(index: number): string {
  return SQUARES[index] ?? String(index);
}

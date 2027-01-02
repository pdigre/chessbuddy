import { describe, expect, test } from '@jest/globals';
import { SQUARES, type Square } from 'chess.js';
import { FEN } from '../model/fen';
import {
  CMD_LEDS_OFF,
  MSG_BATTERY_STATUS,
  MSG_BOARD_DUMP,
  MSG_DEVKEY_STATE,
  MSG_FIELD_UPDATE,
  OccupancyBoardTracker,
  PegasusFrameParser,
  encodePegasusLeds,
  isLockedBoardDump,
  isStartOccupancy,
} from './pegasus.util';

const sq = (name: Square) => SQUARES.indexOf(name);

function makeFrame(type: number, payload: number[]): Uint8Array {
  const totalLen = 3 + payload.length;
  const lenHi = (totalLen >> 7) & 0x7f;
  const lenLo = totalLen & 0x7f;
  return new Uint8Array([type, lenHi, lenLo, ...payload]);
}

function occupancyPayloadFromFen(fen: string): Uint8Array {
  const brd = FEN.fen2brd(fen);
  const out = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    out[i] = brd.charAt(i) === ' ' ? 0x00 : 0x01;
  }
  return out;
}

describe('PegasusFrameParser', () => {
  test('reassembles a 67-byte BOARD_DUMP split across 20-byte BLE MTU chunks', () => {
    const parser = new PegasusFrameParser();
    const payload = Array.from(occupancyPayloadFromFen(FEN.NEW_GAME));
    const fullFrame = makeFrame(MSG_BOARD_DUMP, payload);
    expect(fullFrame.length).toBe(67);

    const parsed = [];
    for (let offset = 0; offset < fullFrame.length; offset += 20) {
      parsed.push(...parser.feed(fullFrame.slice(offset, offset + 20)));
    }

    expect(parsed).toHaveLength(1);
    expect(parsed[0].type).toBe(MSG_BOARD_DUMP);
    expect(parsed[0].payload.length).toBe(64);
    expect(Array.from(parsed[0].payload)).toEqual(payload);
  });

  test('parses multiple coalesced FIELD_UPDATE frames in one notification', () => {
    const parser = new PegasusFrameParser();
    const f1 = makeFrame(MSG_FIELD_UPDATE, [sq('e2'), 0x00]);
    const f2 = makeFrame(MSG_FIELD_UPDATE, [sq('e4'), 0x01]);
    const combined = new Uint8Array([...f1, ...f2]);

    const frames = parser.feed(combined);
    expect(frames).toHaveLength(2);
    expect(frames[0].type).toBe(MSG_FIELD_UPDATE);
    expect(Array.from(frames[0].payload)).toEqual([sq('e2'), 0x00]);
    expect(frames[1].type).toBe(MSG_FIELD_UPDATE);
    expect(Array.from(frames[1].payload)).toEqual([sq('e4'), 0x01]);
  });

  test('discards leading non-header garbage bytes and parses valid frames', () => {
    const parser = new PegasusFrameParser();
    const devKey = makeFrame(MSG_DEVKEY_STATE, [0x01]);
    const battery = makeFrame(MSG_BATTERY_STATUS, [85]);
    const noisy = new Uint8Array([0x00, 0x12, 0x34, ...devKey, ...battery]);

    const frames = parser.feed(noisy);
    expect(frames).toHaveLength(2);
    expect(frames[0].type).toBe(MSG_DEVKEY_STATE);
    expect(Array.from(frames[0].payload)).toEqual([1]);
    expect(frames[1].type).toBe(MSG_BATTERY_STATUS);
    expect(Array.from(frames[1].payload)).toEqual([85]);
  });
});

describe('Pegasus LED command encoder', () => {
  test('encodes from/to squares with hardware-calibrated defaults', () => {
    const cmd = encodePegasusLeds([sq('e2'), sq('e4')]);
    expect(Array.from(cmd)).toEqual([0x60, 0x07, 0x05, 0x02, 0x00, 0x05, sq('e2'), sq('e4'), 0x00]);
  });

  test('returns CMD_LEDS_OFF when square list is empty', () => {
    expect(Array.from(encodePegasusLeds([]))).toEqual(Array.from(CMD_LEDS_OFF));
    expect(Array.from(CMD_LEDS_OFF)).toEqual([0x60, 0x02, 0x00, 0x00]);
  });
});

describe('Pegasus occupancy helpers', () => {
  test('detects locked 0x7f board dump', () => {
    expect(isLockedBoardDump(new Uint8Array(64).fill(0x7f))).toBe(true);
    expect(isLockedBoardDump(occupancyPayloadFromFen(FEN.NEW_GAME))).toBe(false);
  });

  test('detects starting position occupancy', () => {
    const startOcc = Array.from(occupancyPayloadFromFen(FEN.NEW_GAME)).map(b => b !== 0);
    expect(isStartOccupancy(startOcc)).toBe(true);
    startOcc[sq('e2')] = false;
    expect(isStartOccupancy(startOcc)).toBe(false);
  });
});

describe('OccupancyBoardTracker', () => {
  test('resolves quiet move and ignores piece lifted in the air', () => {
    const tracker = new OccupancyBoardTracker();
    expect(tracker.applyBoardDump(occupancyPayloadFromFen(FEN.NEW_GAME))).toBe(true);
    expect(tracker.resolveBoard(FEN.NEW_GAME, null)).toBe(FEN.fen2brd(FEN.NEW_GAME));

    tracker.applyFieldUpdate(sq('e2'), 0, FEN.NEW_GAME);
    const liftedBrd = tracker.resolveBoard(FEN.NEW_GAME, null)!;
    expect(liftedBrd.charAt(sq('e2'))).toBe(' ');
    expect(liftedBrd.charAt(sq('e4'))).toBe(' ');

    tracker.applyFieldUpdate(sq('e4'), 1, FEN.NEW_GAME);
    const movedBrd = tracker.resolveBoard(FEN.NEW_GAME, null)!;
    expect(movedBrd.charAt(sq('e2'))).toBe(' ');
    expect(movedBrd.charAt(sq('e4'))).toBe('P');
  });

  test('resolves capture in both attacker-first and victim-first order without false capture on lift', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';

    // Order A: lift attacker e4 first, then remove victim d5, then place on d5
    const trackerA = new OccupancyBoardTracker();
    trackerA.applyBoardDump(occupancyPayloadFromFen(fen));
    trackerA.resolveBoard(fen, null);

    trackerA.applyFieldUpdate(sq('e4'), 0, fen);
    // Just lifting e4 must NOT falsely trigger exd5
    const afterLiftE4 = trackerA.resolveBoard(fen, null)!;
    expect(afterLiftE4.charAt(sq('e4'))).toBe(' ');
    expect(afterLiftE4.charAt(sq('d5'))).toBe('p');

    trackerA.applyFieldUpdate(sq('d5'), 0, fen);
    trackerA.resolveBoard(fen, null);
    trackerA.applyFieldUpdate(sq('d5'), 1, fen);
    const afterCapA = trackerA.resolveBoard(fen, null)!;
    expect(afterCapA.charAt(sq('e4'))).toBe(' ');
    expect(afterCapA.charAt(sq('d5'))).toBe('P');

    // Order B: remove victim d5 first, then lift attacker e4, then place on d5
    const trackerB = new OccupancyBoardTracker();
    trackerB.applyBoardDump(occupancyPayloadFromFen(fen));
    trackerB.resolveBoard(fen, null);

    trackerB.applyFieldUpdate(sq('d5'), 0, fen);
    trackerB.resolveBoard(fen, null);
    trackerB.applyFieldUpdate(sq('e4'), 0, fen);
    trackerB.resolveBoard(fen, null);
    trackerB.applyFieldUpdate(sq('d5'), 1, fen);
    const afterCapB = trackerB.resolveBoard(fen, null)!;
    expect(afterCapB.charAt(sq('e4'))).toBe(' ');
    expect(afterCapB.charAt(sq('d5'))).toBe('P');
  });

  test('resolves kingside castling and en passant from multi-square occupancy', () => {
    const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const tracker = new OccupancyBoardTracker();
    tracker.applyBoardDump(occupancyPayloadFromFen(castleFen));
    tracker.resolveBoard(castleFen, null);

    tracker.applyFieldUpdate(sq('e1'), 0, castleFen);
    tracker.applyFieldUpdate(sq('g1'), 1, castleFen);
    tracker.applyFieldUpdate(sq('h1'), 0, castleFen);
    tracker.applyFieldUpdate(sq('f1'), 1, castleFen);

    const castledBrd = tracker.resolveBoard(castleFen, null)!;
    expect(castledBrd.charAt(sq('e1'))).toBe(' ');
    expect(castledBrd.charAt(sq('h1'))).toBe(' ');
    expect(castledBrd.charAt(sq('g1'))).toBe('K');
    expect(castledBrd.charAt(sq('f1'))).toBe('R');

    const epFen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    const epTracker = new OccupancyBoardTracker();
    epTracker.applyBoardDump(occupancyPayloadFromFen(epFen));
    epTracker.resolveBoard(epFen, null);

    epTracker.applyFieldUpdate(sq('e5'), 0, epFen);
    epTracker.applyFieldUpdate(sq('d6'), 1, epFen);
    epTracker.applyFieldUpdate(sq('d5'), 0, epFen);

    const epBrd = epTracker.resolveBoard(epFen, null)!;
    expect(epBrd.charAt(sq('e5'))).toBe(' ');
    expect(epBrd.charAt(sq('d5'))).toBe(' ');
    expect(epBrd.charAt(sq('d6'))).toBe('P');
  });
});

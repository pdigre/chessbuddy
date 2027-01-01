import { describe, expect, test } from '@jest/globals';
import './index.service';
import { EboardService, type DetectedMove } from './eboard.service';
import { FEN } from '../model/fen';
import { SQUARES } from 'chess.js';

function move2string(move: DetectedMove | null) {
  if (!move) return null;
  return SQUARES[move[0]] + ' ' + SQUARES[move[1]] + (move[2] ? ' ' + move[2] : '');
}

describe('Move diff', () => {
  test('D2 D4', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
    const fen2 = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR';
    const move = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move2string(move)).toBe('d2 d4');
  });

  test('E7 E5', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR';
    const fen2 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR';
    const move = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move2string(move)).toBe('e7 e5');
  });

  test('Promo white to queeen', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = '8/PK6/8/8/8/8/pk6/8';
    const fen2 = 'P7/1K6/8/8/8/8/pk6/8';
    const fen3 = 'Q7/1K6/8/8/8/8/pk6/8';
    const move1 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move1).toBe(null);
    const move2 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen3));
    expect(move2string(move2)).toBe('a7 a8 q');
  });

  test('Promo black to knight', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = '8/PK6/8/8/8/8/pk6/8';
    const fen2 = '8/PK6/8/8/8/8/1k6/p7';
    const fen3 = '8/PK6/8/8/8/8/1k6/n7';
    const move1 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move1).toBe(null);
    const move2 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen3));
    expect(move2string(move2)).toBe('a2 a1 n');
  });

  test('Promo white to rook and bishop', () => {
    const fen1 = '8/PK6/8/8/8/8/pk6/8';
    const fenRook = 'R7/1K6/8/8/8/8/pk6/8';
    const fenBishop = 'B7/1K6/8/8/8/8/pk6/8';
    expect(move2string(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenRook)))).toBe(
      'a7 a8 r'
    );
    expect(move2string(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenBishop)))).toBe(
      'a7 a8 b'
    );
  });

  test('Castling white queeen', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = 'r3k2r/8/8/8/8/8/8/R3K2R';
    const fen2 = 'r3k2r/8/8/8/8/8/8/R1K4R';
    const fen3 = 'r3k2r/8/8/8/8/8/8/2KR3R';
    const move1 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move1).toBe(null);
    const move2 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen3));
    expect(move2string(move2)).toBe('e1 c1');
  });

  test('Castling white king', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = 'r3k2r/8/8/8/8/8/8/R3K2R';
    const fen2 = 'r3k2r/8/8/8/8/8/8/R5KR';
    const fen3 = 'r3k2r/8/8/8/8/8/8/R4RK1';
    const move1 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move1).toBe(null);
    const move2 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen3));
    expect(move2string(move2)).toBe('e1 g1');
  });

  test('Castling black queeen', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = 'r3k2r/8/8/8/8/8/8/R3K2R';
    const fen2 = 'r1k4r/8/8/8/8/8/8/R3K2R';
    const fen3 = '2kr3r/8/8/8/8/8/8/R3K2R';
    const move1 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move1).toBe(null);
    const move2 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen3));
    expect(move2string(move2)).toBe('e8 c8');
  });

  test('Castling black king', () => {
    // Simple position: black bishop on c8, target square g4 empty.
    const fen1 = 'r3k2r/8/8/8/8/8/8/R3K2R';
    const fen2 = 'r5kr/8/8/8/8/8/8/R3K2R';
    const fen3 = 'r4rk1/8/8/8/8/8/8/R3K2R';
    const move1 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen2));
    expect(move1).toBe(null);
    const move2 = EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fen3));
    expect(move2string(move2)).toBe('e8 g8');
  });

  test('En passant white left (e5xd6)', () => {
    const fen1 = '4k3/8/8/3pP3/8/8/8/4K3';
    // Moving pawn first while d5 is still present is incomplete
    const fenPawnFirst = '4k3/8/3P4/3p4/8/8/8/4K3';
    // Removing d5 first while e5 is still present is incomplete
    const fenCaptureFirst = '4k3/8/8/4P3/8/8/8/4K3';
    const fenDone = '4k3/8/3P4/8/8/8/8/4K3';
    expect(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenPawnFirst))).toBe(null);
    expect(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenCaptureFirst))).toBe(null);
    expect(move2string(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenDone)))).toBe(
      'e5 d6'
    );
  });

  test('En passant white right (e5xf6)', () => {
    const fen1 = '4k3/8/8/4Pp2/8/8/8/4K3';
    const fenPawnFirst = '4k3/8/5P2/5p2/8/8/8/4K3';
    const fenDone = '4k3/8/5P2/8/8/8/8/4K3';
    expect(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenPawnFirst))).toBe(null);
    expect(move2string(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenDone)))).toBe(
      'e5 f6'
    );
  });

  test('En passant black left (d4xc3)', () => {
    const fen1 = '4k3/8/8/8/2Pp4/8/8/4K3';
    const fenPawnFirst = '4k3/8/8/8/2P5/2p5/8/4K3';
    const fenDone = '4k3/8/8/8/8/2p5/8/4K3';
    expect(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenPawnFirst))).toBe(null);
    expect(move2string(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenDone)))).toBe(
      'd4 c3'
    );
  });

  test('En passant black right (d4xe3)', () => {
    const fen1 = '4k3/8/8/8/3pP3/8/8/4K3';
    const fenPawnFirst = '4k3/8/8/8/4P3/4p3/8/4K3';
    const fenDone = '4k3/8/8/8/8/4p3/8/4K3';
    expect(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenPawnFirst))).toBe(null);
    expect(move2string(EboardService.detectMove(FEN.fen2brd(fen1), FEN.fen2brd(fenDone)))).toBe(
      'd4 e3'
    );
  });
});

describe('Slide continuation detection', () => {
  const sq = (name: (typeof SQUARES)[number]) => SQUARES.indexOf(name);

  test('white pawn initial 1-step can continue to 2-step, 2-step cannot', () => {
    expect(EboardService.canContinueSlide(FEN.NEW_GAME, sq('e2'), sq('e3'))).toBe(true);
    expect(EboardService.canContinueSlide(FEN.NEW_GAME, sq('e2'), sq('e4'))).toBe(false);
  });

  test('white pawn 1-step cannot continue when 2-step square is blocked', () => {
    const fen = 'rnbqkbnr/pppp1ppp/8/8/4p3/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(EboardService.canContinueSlide(fen, sq('e2'), sq('e3'))).toBe(false);
  });

  test('black pawn initial 1-step can continue to 2-step, 2-step cannot', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(EboardService.canContinueSlide(fen, sq('e7'), sq('e6'))).toBe(true);
    expect(EboardService.canContinueSlide(fen, sq('e7'), sq('e5'))).toBe(false);
  });

  test('rook slide can continue along open file until last legal square', () => {
    const fen = '4k3/8/8/p7/8/8/8/R3K3 w Q - 0 1';
    expect(EboardService.canContinueSlide(fen, sq('a1'), sq('a2'))).toBe(true);
    expect(EboardService.canContinueSlide(fen, sq('a1'), sq('a4'))).toBe(true);
    // Capture on a5 is the farthest legal square on the a-file
    expect(EboardService.canContinueSlide(fen, sq('a1'), sq('a5'))).toBe(false);
  });

  test('king 1-step can continue when castling in that direction is legal', () => {
    const fen = '4k3/8/8/8/8/8/8/4K2R w K - 0 1';
    expect(EboardService.canContinueSlide(fen, sq('e1'), sq('f1'))).toBe(true);
    expect(EboardService.canContinueSlide(fen, sq('e1'), sq('d1'))).toBe(false);
  });

  test('knight move never continues sliding', () => {
    expect(EboardService.canContinueSlide(FEN.NEW_GAME, sq('g1'), sq('f3'))).toBe(false);
  });

  test('en passant capture never continues sliding', () => {
    const fen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    expect(EboardService.canContinueSlide(fen, sq('e5'), sq('d6'))).toBe(false);
  });
});

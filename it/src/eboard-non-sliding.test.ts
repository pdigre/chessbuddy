import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test';
import { SQUARES, type Square } from 'chess.js';
import { runInAction } from 'mobx';
import { FEN } from '../../core/model/fen';
import {
  bluetoothService,
  configService,
  eboardService,
  messageService,
  playService,
} from '../../core/service/index.service';
import { createCoreHarness } from './harness';

function movePieceOnBoard(brd: string, from: Square, to: Square | null): string {
  const fromIdx = SQUARES.indexOf(from);
  const piece = brd.charAt(fromIdx);
  const chars = brd.split('');
  chars[fromIdx] = ' ';
  if (to !== null) {
    chars[SQUARES.indexOf(to)] = piece;
  }
  return chars.join('');
}

function setPieceOnBoard(brd: string, square: Square, piece: string): string {
  const chars = brd.split('');
  chars[SQUARES.indexOf(square)] = piece;
  return chars.join('');
}

function setPosition(fen: string): string {
  runInAction(() => {
    playService.log = [];
    playService.fen = fen;
    playService.run();
  });
  const brd = FEN.fen2brd(fen);
  eboardService.onBoardUpdate(brd);
  return brd;
}

describe('Eboard non-sliding move integration (no delay)', () => {
  let h: ReturnType<typeof createCoreHarness>;
  let setTimeoutSpy: ReturnType<typeof spyOn>;
  let signalMoveSpy: ReturnType<typeof spyOn>;

  function expectNoSlideDelayScheduled() {
    const slideTimerCalls = setTimeoutSpy.mock.calls.filter(
      (call: unknown[]) => call[1] === eboardService.slideDelayMs
    );
    expect(slideTimerCalls).toHaveLength(0);
  }

  beforeEach(() => {
    jest.useFakeTimers();
    h = createCoreHarness();
    expect(eboardService.slideDelayMs).toBe(1000);
    setTimeoutSpy = spyOn(globalThis, 'setTimeout');
    signalMoveSpy = spyOn(bluetoothService, 'signalMove');
  });

  afterEach(() => {
    signalMoveSpy.mockRestore();
    setTimeoutSpy.mockRestore();
    h.dispose();
    jest.useRealTimers();
  });

  test('knight move (g1 -> f3, then g8 -> f6) commits immediately without slide delay', () => {
    const turns = h.record(() => playService.isWhiteTurn);
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    // Lift and place white knight on f3 (no timer advancement)
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'g1', null));
    const afterNf3 = movePieceOnBoard(startBrd, 'g1', 'f3');
    eboardService.onBoardUpdate(afterNf3);

    expect(playService.log).toEqual(['Nf3']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledTimes(1);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('g1'), SQUARES.indexOf('f3')]);
    expectNoSlideDelayScheduled();

    // Black responds with knight g8 -> f6 immediately
    const afterNf6 = movePieceOnBoard(afterNf3, 'g8', 'f6');
    eboardService.onBoardUpdate(afterNf6);

    expect(playService.log).toEqual(['Nf3', 'Nf6']);
    expect(turns).toEqual([false, true]);
    expect(signalMoveSpy).toHaveBeenCalledTimes(2);
    expect(signalMoveSpy).toHaveBeenLastCalledWith([SQUARES.indexOf('g8'), SQUARES.indexOf('f6')]);
    expectNoSlideDelayScheduled();

    // Advancing timers later causes no extra move or signal
    jest.advanceTimersByTime(2000);
    expect(playService.log).toEqual(['Nf3', 'Nf6']);
    expect(signalMoveSpy).toHaveBeenCalledTimes(2);
  });

  test('sliding a knight across intermediate empty squares (e4 -> e5 -> e6 -> f6) commits immediately on f6 without delay', () => {
    const signalIllegalSpy = spyOn(bluetoothService, 'signalIllegal');
    try {
      const brd = setPosition('k7/8/8/8/4N3/8/8/4K3 w - - 0 1');

      // Slide knight along the board through illegal intermediate squares
      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e4', 'e5'));
      jest.advanceTimersByTime(100);
      expect(playService.log).toEqual([]);
      expect(signalMoveSpy).not.toHaveBeenCalled();

      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e4', 'e6'));
      jest.advanceTimersByTime(100);
      expect(playService.log).toEqual([]);
      expect(signalMoveSpy).not.toHaveBeenCalled();
      expect(signalIllegalSpy).toHaveBeenCalledTimes(2);

      // Knight reaches legal destination f6 -> commits immediately with 0ms delay
      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e4', 'f6'));
      expect(playService.log).toEqual(['Nf6']);
      expect(playService.isWhiteTurn).toBe(false);
      expect(signalMoveSpy).toHaveBeenCalledTimes(1);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e4'), SQUARES.indexOf('f6')]);
      expectNoSlideDelayScheduled();

      jest.advanceTimersByTime(2000);
      expect(playService.log).toEqual(['Nf6']);
    } finally {
      signalIllegalSpy.mockRestore();
    }
  });

  test('knight capture (lifting target piece then placing knight) commits immediately without delay', () => {
    const brd = setPosition('4k3/8/8/4p3/8/5N2/8/4K3 w - - 0 1');

    // Lift captured black pawn, lift knight, place knight on e5
    const targetLifted = movePieceOnBoard(brd, 'e5', null);
    eboardService.onBoardUpdate(targetLifted);
    expect(playService.log).toEqual([]);

    const bothLifted = movePieceOnBoard(targetLifted, 'f3', null);
    eboardService.onBoardUpdate(bothLifted);
    expect(playService.log).toEqual([]);

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'f3', 'e5'));
    expect(playService.log).toEqual(['Nxe5']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('f3'), SQUARES.indexOf('e5')]);
    expectNoSlideDelayScheduled();
  });

  test('direct initial two-step pawn push (e2 -> e4 without touching e3) commits immediately without delay', () => {
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', null));
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e4'));

    expect(playService.log).toEqual(['e4']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e2'), SQUARES.indexOf('e4')]);
    expectNoSlideDelayScheduled();
  });

  test('non-initial 1-step pawn push (e4 -> e5) commits immediately without delay', () => {
    const brd = setPosition('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e4', 'e5'));

    expect(playService.log).toEqual(['e5']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e4'), SQUARES.indexOf('e5')]);
    expectNoSlideDelayScheduled();
  });

  test('pawn diagonal capture (e4 -> d5) commits immediately without delay', () => {
    const brd = setPosition('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e4', 'd5'));

    expect(playService.log).toEqual(['exd5']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e4'), SQUARES.indexOf('d5')]);
    expectNoSlideDelayScheduled();
  });

  test('king 1-step move without castling rights (e1 -> f1) commits immediately without delay', () => {
    const brd = setPosition('4k3/8/8/8/8/8/8/4K3 w - - 0 1');

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e1', 'f1'));

    expect(playService.log).toEqual(['Kf1']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e1'), SQUARES.indexOf('f1')]);
    expectNoSlideDelayScheduled();
  });

  test('king 1-step move away from castling ray (e1 -> d1) commits immediately even when O-O is legal', () => {
    const brd = setPosition('4k3/8/8/8/8/8/8/4K2R w K - 0 1');

    const afterKd1 = movePieceOnBoard(brd, 'e1', 'd1');
    eboardService.onBoardUpdate(afterKd1);

    expect(playService.log).toEqual(['Kd1']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e1'), SQUARES.indexOf('d1')]);
    expectNoSlideDelayScheduled();

    // Black king 1-step move also commits immediately
    eboardService.onBoardUpdate(movePieceOnBoard(afterKd1, 'e8', 'e7'));
    expect(playService.log).toEqual(['Kd1', 'Ke7']);
    expect(playService.isWhiteTurn).toBe(true);
    expectNoSlideDelayScheduled();
  });

  test('rook 1-step move blocked from continuing further (a1 -> a2 with pawn on a3) commits immediately without delay', () => {
    const brd = setPosition('4k3/8/8/8/8/P7/8/R3K3 w - - 0 1');

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'a1', 'a2'));

    expect(playService.log).toEqual(['Ra2']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('a1'), SQUARES.indexOf('a2')]);
    expectNoSlideDelayScheduled();
  });

  test('bishop 1-step capture (c1 -> d2) commits immediately without delay', () => {
    const brd = setPosition('4k3/8/8/8/8/8/3p4/2B1K3 w - - 0 1');

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'c1', 'd2'));

    expect(playService.log).toEqual(['Bxd2']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('c1'), SQUARES.indexOf('d2')]);
    expectNoSlideDelayScheduled();
  });

  test('pawn promotion (a7 -> a8=Q) commits immediately once promoted piece is placed without delay or dialog', () => {
    const brd = setPosition('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');

    // Pawn on a8 is incomplete until replaced with a promotion piece
    const pawnOnA8 = movePieceOnBoard(brd, 'a7', 'a8');
    eboardService.onBoardUpdate(pawnOnA8);
    expect(playService.log).toEqual([]);

    // Placing promoted queen commits immediately with no promotion selection dialog
    const queenOnA8 = setPieceOnBoard(pawnOnA8, 'a8', 'Q');
    eboardService.onBoardUpdate(queenOnA8);

    expect(playService.log).toEqual(['a8=Q+']);
    expect(playService.isWhiteTurn).toBe(false);
    expect(messageService.show).toBe(false);
    expect(h.messages).toEqual([]);
    expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('a7'), SQUARES.indexOf('a8')]);
    expectNoSlideDelayScheduled();
  });

  test('knight move against bot commits immediately and triggers bot reply without slide delay', async () => {
    h.mockBot('Stockfish easy', [{ from: 'e7', to: 'e5' }]);
    configService.game.black = 'Stockfish easy';
    playService.initBots();

    const botMoveSpy = spyOn(bluetoothService, 'botMove');
    try {
      const startBrd = FEN.fen2brd(FEN.NEW_GAME);
      eboardService.onBoardUpdate(startBrd);

      // Play Nf3 with zero timer advancement
      eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'g1', 'f3'));
      expect(playService.log).toEqual(['Nf3']);
      expectNoSlideDelayScheduled();

      // Bot responds on microtask without waiting for slideDelayMs
      await Promise.resolve();
      expect(playService.log).toEqual(['Nf3', 'e5']);
      expect(botMoveSpy).toHaveBeenCalledTimes(1);
      expectNoSlideDelayScheduled();
    } finally {
      botMoveSpy.mockRestore();
    }
  });
});

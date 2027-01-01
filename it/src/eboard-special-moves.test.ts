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
  eboardService.reset();
  const brd = FEN.fen2brd(fen);
  eboardService.onBoardUpdate(brd);
  return brd;
}

describe('Eboard castling and en passant integration', () => {
  let h: ReturnType<typeof createCoreHarness>;
  let setTimeoutSpy: ReturnType<typeof spyOn>;
  let signalMoveSpy: ReturnType<typeof spyOn>;
  let signalIllegalSpy: ReturnType<typeof spyOn>;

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
    signalIllegalSpy = spyOn(bluetoothService, 'signalIllegal');
  });

  afterEach(() => {
    signalIllegalSpy.mockRestore();
    signalMoveSpy.mockRestore();
    setTimeoutSpy.mockRestore();
    h.dispose();
    jest.useRealTimers();
  });

  describe('Castling', () => {
    test('white kingside castling (direct lift e1 -> g1, then Rh1 -> f1) commits O-O immediately without delay', () => {
      const brd = setPosition('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');

      // Lift king and place on g1 (incomplete until rook moves)
      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e1', null));
      const kingOnG1 = movePieceOnBoard(brd, 'e1', 'g1');
      eboardService.onBoardUpdate(kingOnG1);
      expect(playService.log).toEqual([]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();

      // Move rook h1 -> f1 -> commits O-O immediately
      const castled = movePieceOnBoard(kingOnG1, 'h1', 'f1');
      eboardService.onBoardUpdate(castled);

      expect(playService.log).toEqual(['O-O']);
      expect(playService.isWhiteTurn).toBe(false);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e1'), SQUARES.indexOf('g1')]);
      expectNoSlideDelayScheduled();

      // Subsequent black move works cleanly
      eboardService.onBoardUpdate(movePieceOnBoard(castled, 'e8', 'e7'));
      expect(playService.log).toEqual(['O-O', 'Ke7']);
    });

    test('white queenside castling via sliding (e1 -> d1 -> c1, then Ra1 -> d1) commits O-O-O instead of Kd1', () => {
      const brd = setPosition('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');

      // Slide king through d1 (waits because O-O-O is further on the ray)
      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e1', 'd1'));
      jest.advanceTimersByTime(300);
      expect(playService.log).toEqual([]);

      // King reaches c1 (incomplete until rook moves)
      const kingOnC1 = movePieceOnBoard(brd, 'e1', 'c1');
      eboardService.onBoardUpdate(kingOnC1);
      jest.advanceTimersByTime(400);
      expect(playService.log).toEqual([]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();

      // Rook completes queenside castling on d1
      const castled = movePieceOnBoard(kingOnC1, 'a1', 'd1');
      eboardService.onBoardUpdate(castled);

      expect(playService.log).toEqual(['O-O-O']);
      expect(playService.isWhiteTurn).toBe(false);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e1'), SQUARES.indexOf('c1')]);

      // Subsequent black move works cleanly
      eboardService.onBoardUpdate(movePieceOnBoard(castled, 'e8', 'e7'));
      expect(playService.log).toEqual(['O-O-O', 'Ke7']);
    });

    test('white queenside castling (direct lift e1 -> c1, then Ra1 -> d1) commits O-O-O immediately without delay', () => {
      const brd = setPosition('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');

      const kingOnC1 = movePieceOnBoard(brd, 'e1', 'c1');
      eboardService.onBoardUpdate(kingOnC1);
      expect(playService.log).toEqual([]);

      const castled = movePieceOnBoard(kingOnC1, 'a1', 'd1');
      eboardService.onBoardUpdate(castled);

      expect(playService.log).toEqual(['O-O-O']);
      expect(playService.isWhiteTurn).toBe(false);
      expectNoSlideDelayScheduled();
    });

    test('black kingside castling via sliding (e8 -> f8 -> g8, then Rh8 -> f8) commits O-O instead of Kf8', () => {
      const brd = setPosition('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1');

      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e8', 'f8'));
      jest.advanceTimersByTime(300);
      expect(playService.log).toEqual([]);

      const kingOnG8 = movePieceOnBoard(brd, 'e8', 'g8');
      eboardService.onBoardUpdate(kingOnG8);
      jest.advanceTimersByTime(300);
      expect(playService.log).toEqual([]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();

      const castled = movePieceOnBoard(kingOnG8, 'h8', 'f8');
      eboardService.onBoardUpdate(castled);

      expect(playService.log).toEqual(['O-O']);
      expect(playService.isWhiteTurn).toBe(true);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e8'), SQUARES.indexOf('g8')]);

      // Subsequent white move works cleanly
      eboardService.onBoardUpdate(movePieceOnBoard(castled, 'e1', 'e2'));
      expect(playService.log).toEqual(['O-O', 'Ke2']);
    });

    test('black queenside castling via sliding (e8 -> d8 -> c8, then Ra8 -> d8) commits O-O-O instead of Kd8', () => {
      const brd = setPosition('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1');

      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e8', 'd8'));
      jest.advanceTimersByTime(300);
      expect(playService.log).toEqual([]);

      const kingOnC8 = movePieceOnBoard(brd, 'e8', 'c8');
      eboardService.onBoardUpdate(kingOnC8);
      jest.advanceTimersByTime(300);
      expect(playService.log).toEqual([]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();

      const castled = movePieceOnBoard(kingOnC8, 'a8', 'd8');
      eboardService.onBoardUpdate(castled);

      expect(playService.log).toEqual(['O-O-O']);
      expect(playService.isWhiteTurn).toBe(true);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e8'), SQUARES.indexOf('c8')]);

      // Subsequent white move works cleanly
      eboardService.onBoardUpdate(movePieceOnBoard(castled, 'e1', 'e2'));
      expect(playService.log).toEqual(['O-O-O', 'Ke2']);
    });

    test('castling in a full opening sequence from starting position', () => {
      let brd = FEN.fen2brd(FEN.NEW_GAME);
      eboardService.onBoardUpdate(brd);

      const opening: Array<[Square, Square]> = [
        ['e2', 'e4'],
        ['e7', 'e5'],
        ['g1', 'f3'],
        ['b8', 'c6'],
        ['f1', 'c4'],
        ['f8', 'c5'],
      ];
      for (const [from, to] of opening) {
        brd = movePieceOnBoard(brd, from, to);
        eboardService.onBoardUpdate(brd);
        // Advance timers in case a bishop/sliding piece move had further squares on its ray
        jest.advanceTimersByTime(eboardService.slideDelayMs);
      }

      // White castles kingside directly
      const kingOnG1 = movePieceOnBoard(brd, 'e1', 'g1');
      eboardService.onBoardUpdate(kingOnG1);
      brd = movePieceOnBoard(kingOnG1, 'h1', 'f1');
      eboardService.onBoardUpdate(brd);

      // Black plays Nf6
      brd = movePieceOnBoard(brd, 'g8', 'f6');
      eboardService.onBoardUpdate(brd);

      expect(playService.log).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6']);
      expect(playService.isWhiteTurn).toBe(true);
    });
  });

  describe('En passant', () => {
    test('white en passant left (e5xd6) removing captured pawn first commits immediately without delay', () => {
      const brd = setPosition('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');

      // 1. Remove captured black pawn on d5
      const d5Removed = movePieceOnBoard(brd, 'd5', null);
      eboardService.onBoardUpdate(d5Removed);
      expect(playService.log).toEqual([]);

      // 2. Lift white pawn on e5
      const bothLifted = movePieceOnBoard(d5Removed, 'e5', null);
      eboardService.onBoardUpdate(bothLifted);
      expect(playService.log).toEqual([]);

      // 3. Place white pawn on d6 -> commits exd6 immediately
      const afterEp = movePieceOnBoard(d5Removed, 'e5', 'd6');
      eboardService.onBoardUpdate(afterEp);

      expect(playService.log).toEqual(['exd6']);
      expect(playService.isWhiteTurn).toBe(false);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e5'), SQUARES.indexOf('d6')]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();
      expectNoSlideDelayScheduled();

      // Subsequent black move works cleanly (board state is in sync)
      eboardService.onBoardUpdate(movePieceOnBoard(afterEp, 'g8', 'f6'));
      expect(playService.log).toEqual(['exd6', 'Nf6']);
    });

    test('white en passant left (e5xd6) moving pawn first then removing d5 waits until d5 is lifted and stays in sync', () => {
      const brd = setPosition('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');

      // 1. Place white pawn on d6 while black pawn is still on d5 -> incomplete
      const pawnOnD6 = movePieceOnBoard(brd, 'e5', 'd6');
      eboardService.onBoardUpdate(pawnOnD6);
      expect(playService.log).toEqual([]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();
      expectNoSlideDelayScheduled();

      // 2. Lift captured black pawn on d5 -> commits exd6 immediately
      const afterEp = movePieceOnBoard(pawnOnD6, 'd5', null);
      eboardService.onBoardUpdate(afterEp);

      expect(playService.log).toEqual(['exd6']);
      expect(playService.isWhiteTurn).toBe(false);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('e5'), SQUARES.indexOf('d6')]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();
      expectNoSlideDelayScheduled();

      // Subsequent black move works cleanly (proves lastMove does not still contain d5)
      eboardService.onBoardUpdate(movePieceOnBoard(afterEp, 'g8', 'f6'));
      expect(playService.log).toEqual(['exd6', 'Nf6']);
    });

    test('white en passant right (e5xf6) played from starting position commits immediately without delay', () => {
      let brd = FEN.fen2brd(FEN.NEW_GAME);
      eboardService.onBoardUpdate(brd);

      // 1. e4 a6 2. e5 f5
      for (const [from, to] of [
        ['e2', 'e4'],
        ['a7', 'a6'],
        ['e4', 'e5'],
        ['f7', 'f5'],
      ] as Array<[Square, Square]>) {
        brd = movePieceOnBoard(brd, from, to);
        eboardService.onBoardUpdate(brd);
        if (from === 'a7') {
          jest.advanceTimersByTime(eboardService.slideDelayMs);
        }
      }
      setTimeoutSpy.mockClear();

      // 3. exf6 (move pawn first, then remove f5)
      const pawnOnF6 = movePieceOnBoard(brd, 'e5', 'f6');
      eboardService.onBoardUpdate(pawnOnF6);
      expect(playService.log).toEqual(['e4', 'a6', 'e5', 'f5']);

      const afterEp = movePieceOnBoard(pawnOnF6, 'f5', null);
      eboardService.onBoardUpdate(afterEp);

      expect(playService.log).toEqual(['e4', 'a6', 'e5', 'f5', 'exf6']);
      expect(playService.isWhiteTurn).toBe(false);
      expectNoSlideDelayScheduled();

      // Black recaptures g7xf6
      eboardService.onBoardUpdate(movePieceOnBoard(afterEp, 'g7', 'f6'));
      expect(playService.log).toEqual(['e4', 'a6', 'e5', 'f5', 'exf6', 'gxf6']);
    });

    test('black en passant left (d4xc3) removing captured pawn first commits immediately without delay', () => {
      const brd = setPosition('rnbqkbnr/ppp1pppp/8/8/2Pp4/8/PP1PPPPP/RNBQKBNR b KQkq c3 0 3');

      const c4Removed = movePieceOnBoard(brd, 'c4', null);
      eboardService.onBoardUpdate(c4Removed);
      expect(playService.log).toEqual([]);

      const afterEp = movePieceOnBoard(c4Removed, 'd4', 'c3');
      eboardService.onBoardUpdate(afterEp);

      expect(playService.log).toEqual(['dxc3']);
      expect(playService.isWhiteTurn).toBe(true);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('d4'), SQUARES.indexOf('c3')]);
      expectNoSlideDelayScheduled();

      // White recaptures b2xc3
      eboardService.onBoardUpdate(movePieceOnBoard(afterEp, 'b2', 'c3'));
      expect(playService.log).toEqual(['dxc3', 'bxc3']);
    });

    test('black en passant right (d4xe3) moving pawn first then removing e4 waits until e4 is lifted', () => {
      const brd = setPosition('rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 3');

      const pawnOnE3 = movePieceOnBoard(brd, 'd4', 'e3');
      eboardService.onBoardUpdate(pawnOnE3);
      expect(playService.log).toEqual([]);
      expect(signalIllegalSpy).not.toHaveBeenCalled();

      const afterEp = movePieceOnBoard(pawnOnE3, 'e4', null);
      eboardService.onBoardUpdate(afterEp);

      expect(playService.log).toEqual(['dxe3']);
      expect(playService.isWhiteTurn).toBe(true);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('d4'), SQUARES.indexOf('e3')]);
      expectNoSlideDelayScheduled();

      // White recaptures f2xe3
      eboardService.onBoardUpdate(movePieceOnBoard(afterEp, 'f2', 'e3'));
      expect(playService.log).toEqual(['dxe3', 'fxe3']);
    });

    test('normal diagonal pawn capture on occupied square is not delayed by adjacent enemy pawn', () => {
      // White pawn on e5 captures black knight on d6 while black pawn sits on d5
      const brd = setPosition('4k3/8/3n4/3pP3/8/8/8/4K3 w - - 0 1');

      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e5', 'd6'));

      expect(playService.log).toEqual(['exd6']);
      expect(playService.isWhiteTurn).toBe(false);
      expectNoSlideDelayScheduled();
    });

    test('en passant against bot commits immediately and triggers bot reply', async () => {
      h.mockBot('Stockfish easy', [{ from: 'c7', to: 'd6' }]);
      configService.game.black = 'Stockfish easy';
      playService.initBots();

      const botMoveSpy = spyOn(bluetoothService, 'botMove');
      try {
        const brd = setPosition('rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');

        // Move pawn first, then lift d5
        const pawnOnD6 = movePieceOnBoard(brd, 'e5', 'd6');
        eboardService.onBoardUpdate(pawnOnD6);
        await Promise.resolve();
        expect(playService.log).toEqual([]);
        expect(botMoveSpy).not.toHaveBeenCalled();

        const afterEp = movePieceOnBoard(pawnOnD6, 'd5', null);
        eboardService.onBoardUpdate(afterEp);
        expect(playService.log).toEqual(['exd6']);
        expectNoSlideDelayScheduled();

        await Promise.resolve();
        expect(playService.log).toEqual(['exd6', 'cxd6']);
        expect(botMoveSpy).toHaveBeenCalledTimes(1);
      } finally {
        botMoveSpy.mockRestore();
      }
    });
  });

  describe('Promotion', () => {
    test('white promotion on eboard uses placed piece (Q, R, B, N) without triggering UI dialog', () => {
      const cases: Array<[string, string]> = [
        ['Q', 'a8=Q'],
        ['R', 'a8=R'],
        ['B', 'a8=B'],
        ['N', 'a8=N'],
      ];

      for (const [piece, expectedSan] of cases) {
        const brd = setPosition('8/P6k/8/8/8/8/8/4K3 w - - 0 1');
        // Moving pawn onto a8 is incomplete until replaced with the chosen piece
        const pawnOnA8 = movePieceOnBoard(brd, 'a7', 'a8');
        eboardService.onBoardUpdate(pawnOnA8);
        expect(playService.log).toEqual([]);
        expect(h.messages).toEqual([]);

        // Placing the promoted piece commits immediately without opening a selection dialog
        const promoted = setPieceOnBoard(pawnOnA8, 'a8', piece);
        eboardService.onBoardUpdate(promoted);

        expect(playService.log).toEqual([expectedSan]);
        expect(playService.isWhiteTurn).toBe(false);
        expect(messageService.show).toBe(false);
        expect(h.messages).toEqual([]);
        expect(signalIllegalSpy).not.toHaveBeenCalled();
        expectNoSlideDelayScheduled();
      }
    });

    test('black underpromotion to knight on eboard (a2 -> a1=n) commits without dialog and stays in sync', () => {
      const brd = setPosition('4k3/8/8/8/8/8/p7/7K b - - 0 1');

      const pawnOnA1 = movePieceOnBoard(brd, 'a2', 'a1');
      eboardService.onBoardUpdate(pawnOnA1);
      expect(playService.log).toEqual([]);

      const knightOnA1 = setPieceOnBoard(pawnOnA1, 'a1', 'n');
      eboardService.onBoardUpdate(knightOnA1);

      expect(playService.log).toEqual(['a1=N']);
      expect(playService.isWhiteTurn).toBe(true);
      expect(messageService.show).toBe(false);
      expect(h.messages).toEqual([]);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('a2'), SQUARES.indexOf('a1')]);
      expectNoSlideDelayScheduled();

      // Subsequent white move works cleanly
      eboardService.onBoardUpdate(movePieceOnBoard(knightOnA1, 'h1', 'g1'));
      expect(playService.log).toEqual(['a1=N', 'Kg1']);
    });

    test('capture-promotion on eboard (b7xa8=N) commits without dialog', () => {
      const brd = setPosition('r6k/1P6/8/8/8/8/8/4K3 w - - 0 1');

      // Remove captured rook on a8, lift pawn on b7, place white knight on a8
      const rookRemoved = movePieceOnBoard(brd, 'a8', null);
      eboardService.onBoardUpdate(rookRemoved);
      const bothLifted = movePieceOnBoard(rookRemoved, 'b7', null);
      eboardService.onBoardUpdate(bothLifted);
      const promoted = setPieceOnBoard(bothLifted, 'a8', 'N');
      eboardService.onBoardUpdate(promoted);

      expect(playService.log).toEqual(['bxa8=N']);
      expect(playService.isWhiteTurn).toBe(false);
      expect(messageService.show).toBe(false);
      expect(h.messages).toEqual([]);
      expect(signalMoveSpy).toHaveBeenCalledWith([SQUARES.indexOf('b7'), SQUARES.indexOf('a8')]);
      expectNoSlideDelayScheduled();
    });

    test('UI promotion without preselected piece still triggers the promotion selection dialog', () => {
      setPosition('8/P6k/8/8/8/8/8/4K3 w - - 0 1');

      playService.pieceMoveAction('a7', 'a8');
      expect(messageService.show).toBe(true);
      expect(h.messages.at(-1)?.name).toBe('promotion');
      expect(playService.log).toEqual([]);

      h.answerDialog('r');
      expect(messageService.show).toBe(false);
      expect(playService.log).toEqual(['a8=R']);
    });
  });
});

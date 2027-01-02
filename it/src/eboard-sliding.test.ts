import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test';
import { SQUARES, type Square } from 'chess.js';
import { runInAction } from 'mobx';
import { FEN } from '../../core/model/fen';
import type { BleBoardDriver, EboardCue } from '../../core/service/ble.driver';
import {
  bluetoothService,
  configService,
  eboardService,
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

describe('Eboard sliding move integration', () => {
  let h: ReturnType<typeof createCoreHarness>;

  beforeEach(() => {
    jest.useFakeTimers();
    h = createCoreHarness();
  });

  afterEach(() => {
    h.dispose();
    jest.useRealTimers();
  });

  test('fast pawn two-step slide (e2 -> e3 -> e4 under 1s) plays e4 without committing e3', () => {
    const turns = h.record(() => playService.isWhiteTurn);
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    // Slide pawn onto intermediate legal square e3
    const onE3 = movePieceOnBoard(startBrd, 'e2', 'e3');
    eboardService.onBoardUpdate(onE3);

    // Still under 1s: e3 must NOT be committed yet
    jest.advanceTimersByTime(400);
    expect(playService.log).toEqual([]);
    expect(playService.isWhiteTurn).toBe(true);

    // Continue slide to e4 before 1s elapses
    const onE4 = movePieceOnBoard(startBrd, 'e2', 'e4');
    eboardService.onBoardUpdate(onE4);

    // e4 cannot slide further so it commits immediately; no extra move occurs later
    expect(playService.log).toEqual(['e4']);
    expect(turns).toEqual([false]);

    jest.advanceTimersByTime(2000);
    expect(playService.log).toEqual(['e4']);
  });

  test('slow pawn one-step move (e2 -> e3 held >= 1s with repeated polling frames) commits e3', () => {
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    const onE3 = movePieceOnBoard(startBrd, 'e2', 'e3');
    eboardService.onBoardUpdate(onE3);

    // Simulate Chessnut periodic ~200ms duplicate frames while resting on e3
    for (let elapsed = 200; elapsed < 1000; elapsed += 200) {
      jest.advanceTimersByTime(200);
      eboardService.onBoardUpdate(onE3);
      expect(playService.log).toEqual([]);
    }

    // At 1000ms the settle timer commits e3
    jest.advanceTimersByTime(200);
    expect(playService.log).toEqual(['e3']);
    expect(playService.isWhiteTurn).toBe(false);
  });

  test('fast black pawn two-step slide (e7 -> e6 -> e5 under 1s) after white slide', () => {
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    // White slides e2 -> e3 -> e4
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e3'));
    jest.advanceTimersByTime(200);
    const afterE4 = movePieceOnBoard(startBrd, 'e2', 'e4');
    eboardService.onBoardUpdate(afterE4);
    expect(playService.log).toEqual(['e4']);

    // Black slides e7 -> e6 -> e5
    eboardService.onBoardUpdate(movePieceOnBoard(afterE4, 'e7', 'e6'));
    jest.advanceTimersByTime(500);
    expect(playService.log).toEqual(['e4']);

    eboardService.onBoardUpdate(movePieceOnBoard(afterE4, 'e7', 'e5'));
    expect(playService.log).toEqual(['e4', 'e5']);
    expect(playService.isWhiteTurn).toBe(true);
  });

  test('brief sensor gap (piece between e3 and e4) cancels pending e3 and commits e4', () => {
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    // Pawn passes over e3
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e3'));
    jest.advanceTimersByTime(300);

    // Pawn briefly between sensors (e2 empty, not detected on e3 or e4)
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', null));
    jest.advanceTimersByTime(900);
    expect(playService.log).toEqual([]);

    // Pawn lands on e4
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e4'));
    expect(playService.log).toEqual(['e4']);
  });

  test('sliding pawn to e3 and back to e2 under 1s cancels the move', () => {
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e3'));
    jest.advanceTimersByTime(400);
    eboardService.onBoardUpdate(startBrd);

    jest.advanceTimersByTime(2000);
    expect(playService.log).toEqual([]);
    expect(playService.fen).toBe(FEN.NEW_GAME);
  });

  test('pawn 1-step commits immediately when 2-step square is blocked', () => {
    const brd = setPosition('rnbqkbnr/pppp1ppp/8/8/4p3/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e2', 'e3'));
    expect(playService.log).toEqual(['e3']);
  });

  test('rook fast slide across multiple legal squares (a1 -> a2 -> a3 -> a4) only commits final square after settle', () => {
    const brd = setPosition('4k3/8/8/8/8/8/8/R3K3 w Q - 0 1');

    // Slide fast across a2 -> a3 -> a4 (300ms per square)
    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'a1', 'a2'));
    jest.advanceTimersByTime(300);
    expect(playService.log).toEqual([]);

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'a1', 'a3'));
    jest.advanceTimersByTime(300);
    expect(playService.log).toEqual([]);

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'a1', 'a4'));
    jest.advanceTimersByTime(999);
    expect(playService.log).toEqual([]);

    // Settles on a4 at 1000ms -> commits Ra4
    jest.advanceTimersByTime(1);
    expect(playService.log).toEqual(['Ra4']);
    expect(playService.isWhiteTurn).toBe(false);
  });

  test('bishop fast diagonal slide to board edge (c1 -> d2 -> e3 -> f4 -> g5 -> h6) commits immediately on edge', () => {
    const brd = setPosition('4k3/8/8/8/8/8/8/2B1K3 w - - 0 1');

    for (const sq of ['d2', 'e3', 'f4', 'g5'] as Square[]) {
      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'c1', sq));
      jest.advanceTimersByTime(150);
      expect(playService.log).toEqual([]);
    }

    // h6 is the end of the diagonal -> commits immediately without waiting 1s
    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'c1', 'h6'));
    expect(playService.log).toEqual(['Bh6']);
  });

  test('queen fast slide ending in capture (d1 -> d2 -> d3 -> d4 -> d5) commits immediately on capture', () => {
    const brd = setPosition('4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1');

    for (const sq of ['d2', 'd3', 'd4'] as Square[]) {
      eboardService.onBoardUpdate(movePieceOnBoard(brd, 'd1', sq));
      jest.advanceTimersByTime(200);
      expect(playService.log).toEqual([]);
    }

    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'd1', 'd5'));
    expect(playService.log).toEqual(['Qxd5']);
  });

  test('sliding king toward castling (e1 -> f1 -> g1, then Rh1 -> f1) commits O-O instead of Kf1', () => {
    const brd = setPosition('4k3/8/8/8/8/8/8/4K2R w K - 0 1');

    // Slide king through f1 (legal 1-step, but O-O is further along the same ray)
    eboardService.onBoardUpdate(movePieceOnBoard(brd, 'e1', 'f1'));
    jest.advanceTimersByTime(250);
    expect(playService.log).toEqual([]);

    // King reaches g1 (castling incomplete until rook moves)
    const kingOnG1 = movePieceOnBoard(brd, 'e1', 'g1');
    eboardService.onBoardUpdate(kingOnG1);
    jest.advanceTimersByTime(400);
    expect(playService.log).toEqual([]);

    // Rook completes castling on f1
    const castled = movePieceOnBoard(kingOnG1, 'h1', 'f1');
    eboardService.onBoardUpdate(castled);
    expect(playService.log).toEqual(['O-O']);
  });

  test('fast pawn slide against bot does not trigger bot on intermediate square', async () => {
    h.mockBot('Stockfish easy', [{ from: 'e7', to: 'e5' }]);
    configService.game.black = 'Stockfish easy';
    playService.initBots();

    const botMoveSpy = spyOn(bluetoothService, 'botMove');
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    // Slide e2 -> e3 (must NOT commit or trigger bot)
    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e3'));
    jest.advanceTimersByTime(300);
    await Promise.resolve();
    expect(playService.log).toEqual([]);
    expect(botMoveSpy).not.toHaveBeenCalled();

    // Finish slide on e4 -> commits e4 and triggers bot reply e5
    const afterE4 = movePieceOnBoard(startBrd, 'e2', 'e4');
    eboardService.onBoardUpdate(afterE4);
    await Promise.resolve();

    expect(playService.log).toEqual(['e4', 'e5']);
    expect(botMoveSpy).toHaveBeenCalledTimes(1);

    // User physically mirrors bot move by sliding black pawn e7 -> e6 -> e5
    eboardService.onBoardUpdate(movePieceOnBoard(afterE4, 'e7', 'e6'));
    jest.advanceTimersByTime(300);
    const afterE5 = movePieceOnBoard(afterE4, 'e7', 'e5');
    eboardService.onBoardUpdate(afterE5);

    // Board synced with bot; white can now slide d2 -> d3 -> d4
    eboardService.onBoardUpdate(movePieceOnBoard(afterE5, 'd2', 'd3'));
    jest.advanceTimersByTime(200);
    expect(playService.log).toEqual(['e4', 'e5']);

    eboardService.onBoardUpdate(movePieceOnBoard(afterE5, 'd2', 'd4'));
    expect(playService.log).toEqual(['e4', 'e5', 'd4']);

    botMoveSpy.mockRestore();
  });

  test('custom BleBoardDriver integrates with BluetoothService discovery, sliding moves, and LED/beep cues', async () => {
    const shownMoves: Array<[number, number]> = [];
    const beeps: EboardCue[] = [];
    let clearCount = 0;
    let detached = false;
    let emitBoard: ((brd: string) => void) | undefined;

    const customDriver: BleBoardDriver = {
      id: 'fake-pegasus',
      name: 'Fake Pegasus',
      filters: [{ namePrefix: 'FakePegasus' }],
      optionalServices: ['00001800-0000-1000-8000-00805f9b34fb'],
      matches: device => (device.name || '').startsWith('FakePegasus'),
      async attach(_server, onBoard) {
        emitBoard = onBoard;
      },
      async detach() {
        detached = true;
        emitBoard = undefined;
      },
      async showMove(from, to) {
        shownMoves.push([from, to]);
      },
      async clearLeds() {
        clearCount++;
      },
      async beep(cue) {
        beeps.push(cue);
      },
    };

    let requestedOptions: RequestDeviceOptions | undefined;
    const fakeServer = {} as BluetoothRemoteGATTServer;
    const fakeDevice = {
      id: 'fake-1',
      name: 'FakePegasus 01',
      gatt: {
        connected: false,
        connect: async () => fakeServer,
        disconnect: () => {},
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as BluetoothDevice;

    const prevNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        bluetooth: {
          getDevices: async () => [],
          requestDevice: async (opts: RequestDeviceOptions) => {
            requestedOptions = opts;
            return fakeDevice;
          },
        },
      },
    });

    const prevSettle = bluetoothService.connectSettleMs;
    bluetoothService.connectSettleMs = 0;
    bluetoothService.registerDriver(customDriver);
    configService.bt.driver = '';

    try {
      await bluetoothService.connect();

      // Auto-detect (empty driver) merges filters from both default ChessnutDriver and customDriver
      expect(requestedOptions && 'filters' in requestedOptions).toBe(true);
      const filters = (requestedOptions as { filters: BluetoothLEScanFilter[] }).filters;
      expect(filters).toEqual(
        expect.arrayContaining([{ namePrefix: 'Chessnut' }, { namePrefix: 'FakePegasus' }])
      );
      expect(bluetoothService.getActiveDriver()?.id).toBe('fake-pegasus');

      const startBrd = FEN.fen2brd(FEN.NEW_GAME);
      emitBoard!(startBrd);
      expect(clearCount).toBe(1);

      // Fast slide e2 -> e3 -> e4 through the custom driver
      emitBoard!(movePieceOnBoard(startBrd, 'e2', 'e3'));
      jest.advanceTimersByTime(250);
      expect(playService.log).toEqual([]);
      expect(shownMoves).toEqual([]);

      emitBoard!(movePieceOnBoard(startBrd, 'e2', 'e4'));
      await Promise.resolve();
      await Promise.resolve();

      expect(playService.log).toEqual(['e4']);
      expect(shownMoves).toEqual([[SQUARES.indexOf('e2'), SQUARES.indexOf('e4')]]);
      expect(beeps).toEqual(['move']);

      await bluetoothService.disconnect();
      expect(detached).toBe(true);
      expect(bluetoothService.getActiveDriver()).toBeNull();

      // Selecting a specific Ble Driver restricts discovery filters to only that driver
      requestedOptions = undefined;
      configService.bt.driver = 'Fake Pegasus';
      await bluetoothService.connect();
      const filteredOptions = requestedOptions as { filters: BluetoothLEScanFilter[] } | undefined;
      expect(filteredOptions?.filters).toEqual([{ namePrefix: 'FakePegasus' }]);
      expect(bluetoothService.getActiveDriver()?.id).toBe('fake-pegasus');
    } finally {
      await bluetoothService.disconnect();
      bluetoothService.unregisterDriver(customDriver.id);
      bluetoothService.connectSettleMs = prevSettle;
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: prevNavigator,
      });
    }
  });

  test('configured slideDelay in configService.bt controls eboard sliding settle delay', () => {
    const startBrd = FEN.fen2brd(FEN.NEW_GAME);
    eboardService.onBoardUpdate(startBrd);

    configService.bt.slideDelay = 300;
    expect(eboardService.slideDelayMs).toBe(300);

    eboardService.onBoardUpdate(movePieceOnBoard(startBrd, 'e2', 'e3'));
    jest.advanceTimersByTime(299);
    expect(playService.log).toEqual([]);

    jest.advanceTimersByTime(1);
    expect(playService.log).toEqual(['e3']);
  });
});

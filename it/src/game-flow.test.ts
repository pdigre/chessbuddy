import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  analyzerService,
  configService,
  historyService,
  playService,
} from '../../core/service/index.service';
import { createCoreHarness } from './harness';

describe('Game flow integration (MobX glue)', () => {
  let h: ReturnType<typeof createCoreHarness>;

  beforeEach(() => {
    h = createCoreHarness();
  });

  afterEach(() => {
    h.dispose();
  });

  test('human vs human Scholar’s Mate updates turns, winner view, and history', () => {
    const turns = h.record(() => playService.isWhiteTurn);
    const completed = h.record(() => playService.isComplete);
    const whiteBarSnapshots = h.observeView(() => playService.getPlayerInfo(false));

    const moves: [
      Parameters<typeof playService.pieceMoveAction>[0],
      Parameters<typeof playService.pieceMoveAction>[1],
    ][] = [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['d1', 'h5'],
      ['b8', 'c6'],
      ['f1', 'c4'],
      ['g8', 'f6'],
      ['h5', 'f7'],
    ];

    for (const [from, to] of moves) {
      expect(playService.pieceMoveAction(from, to)).toBe(true);
    }

    expect(playService.log).toEqual(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']);
    expect(turns).toEqual([false, true, false, true, false, true, false]);
    expect(completed).toEqual([true]);
    expect(playService.whoWon()).toBe('White');
    expect(whiteBarSnapshots.at(-1)?.banner).toBe(' ** Winner **');
    expect(historyService.history.length).toBe(1);
  });

  test('human move triggers async bot reply observed via MobX when()', async () => {
    h.mockBot('Stockfish easy', [{ from: 'e7', to: 'e5' }]);
    configService.game.black = 'Stockfish easy';
    playService.initBots();

    const turns = h.record(() => playService.isWhiteTurn);
    const fens = h.record(() => playService.fen);

    expect(playService.pieceMoveAction('e2', 'e4')).toBe(true);

    await h.waitFor(() => playService.log.length === 2);

    expect(playService.log).toEqual(['e4', 'e5']);
    expect(turns).toEqual([false, true]);
    expect(fens.length).toBe(2);
  });

  test('analyzer updates help squares and CP evaluation reactively after a move', async () => {
    h.mockAnalyzer(async () => ({
      moves: ['e7', 'e5', 'd7', 'd5'],
      cp: -35,
    }));

    const cpInfoSnapshots = h.observeView(() => analyzerService.getCpInfo());

    expect(playService.pieceMoveAction('e2', 'e4')).toBe(true);

    await h.waitFor(() => analyzerService.help.length > 0);

    expect(analyzerService.help).toEqual(['e7', 'e5', 'd7', 'd5']);
    // Black to move (isWhiteTurn === false): -(-35) => +35 for White
    expect(analyzerService.cp).toBe(35);
    expect(cpInfoSnapshots.at(-1)?.txt).toBe('cp 35 white');
  });
});

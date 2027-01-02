import { describe, expect, test } from 'bun:test';
import { dashboardService, playService } from './index.service';
import { HistoryService } from './history.service';
import { runInAction } from 'mobx';

describe('HistoryService', () => {
  test('should decode game correctly', () => {
    const service = new HistoryService();
    // Example game string: time;white;black;result;?;moves
    // Using a fake timestamp for testing
    const timestamp = new Date('2023-01-01T12:00:00Z').getTime().toString(36);
    const gameString = `${timestamp};WhitePlayer;BlackPlayer;1-0;?;e4 e5 Nf3 Nc6`;

    const decoded = service.decodeGame(gameString);

    expect(decoded.c1).toBe('WhitePlayer');
    expect(decoded.c2).toBe('BlackPlayer');
    expect(decoded.moves).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
  });

  test('should filter games by player name', () => {
    const service = new HistoryService();
    const timestamp = new Date().getTime().toString(36);
    service.history = [
      `${timestamp};Alice;Bob;1-0;?;e4`,
      `${timestamp};Charlie;Alice;0-1;?;d4`,
      `${timestamp};Dave;Eve;1/2-1/2;?;c4`,
    ];

    const aliceGames = service.getFilteredGames('Alice');
    expect(aliceGames.length).toBe(2);
    expect(aliceGames[0]).toContain('Alice');
    expect(aliceGames[1]).toContain('Alice');
  });

  test('toggleMarkHistAction toggles selection and updates shouldAutoScroll', () => {
    const service = new HistoryService();
    expect(service.markHist).toBe(-1);
    expect(service.shouldAutoScroll).toBe(true);

    service.toggleMarkHistAction(2);
    expect(service.markHist).toBe(2);
    expect(service.shouldAutoScroll).toBe(false);

    service.toggleMarkHistAction(2);
    expect(service.markHist).toBe(-1);
    expect(service.shouldAutoScroll).toBe(true);
  });

  test('getLogViewRows includes move index and marked state', () => {
    const service = new HistoryService();
    runInAction(() => {
      playService.log = ['e4', 'e5', 'Nf3'];
      dashboardService.markLog = 1;
    });

    const rows = service.getLogViewRows();
    expect(rows).toEqual([
      {
        moveNumber: 0,
        cells: [
          { index: 0, san: 'e4', isMarked: false },
          { index: 1, san: 'e5', isMarked: true },
        ],
      },
      {
        moveNumber: 1,
        cells: [
          { index: 2, san: 'Nf3', isMarked: false },
          { index: 3, san: '', isMarked: false },
        ],
      },
    ]);

    dashboardService.setMarkLogAction(-1);
  });
});

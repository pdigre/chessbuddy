import { describe, expect, test } from 'bun:test';
import { runInAction } from 'mobx';
import {
  bluetoothService,
  configService,
  connectService,
  dashboardService,
  editService,
  historyService,
  playService,
  renderingService,
} from './index.service';
import {
  CONFIG_TABS,
  DARK_SQUARE_COLOR,
  isLightSquare,
  LIGHT_SQUARE_COLOR,
  ListMode,
  ListType,
  xy2square,
} from './config.service';
import { EDIT_FLAGS } from './edit.service';
import { Human } from '../model/human';
import { Bot } from '../model/bot';
import { setProp } from '../model/model';
import { FEN } from '../model/fen';

describe('Headless UI logic in core', () => {
  test('setProp coerces boolean and numeric fields inside a MobX action', () => {
    const bot = new Bot('Test', 'Stockfish-10', 5, 2, 0);
    setProp(bot, 'skill', '12');
    expect(bot.skill).toBe(12);
    setProp(bot, 'time', '');
    expect(bot.time).toBe(0);

    const prevDark = renderingService.darkTheme;
    setProp(renderingService, 'darkTheme', 'false');
    expect(renderingService.darkTheme).toBe(false);
    setProp(renderingService, 'darkTheme', 'true');
    expect(renderingService.darkTheme).toBe(true);
    setProp(renderingService, 'darkTheme', prevDark);
  });

  test('ConfigService exposes option lists, tabs, display toggles, and popup metadata', () => {
    expect(CONFIG_TABS.map(t => t.key)).toEqual([
      'game',
      'display',
      'human',
      'bot',
      'clock',
      'bluetooth',
    ]);
    expect(configService.playerNames.length).toBe(
      configService.humans.length + configService.bots.length
    );
    expect(configService.clockNames).toEqual(configService.clocks.map(c => c.name));
    expect(configService.engineNames).toContain('Stockfish-10');
    expect(configService.getDisplayToggles().map(t => t.id)).toEqual([
      'darkTheme',
      'showFacts',
      'showHints',
      'showCP',
      'playCorrect',
      'playMistake',
      'playWinner',
    ]);

    configService.switchTabAction(CONFIG_TABS.find(t => t.key === 'human')!.id);
    configService.setListModeAction(ListMode.Add);
    const addLogic = configService.getListLogic(ListType.Human);
    expect(addLogic.popupTitle).toBe('Add Human');
    expect(addLogic.saveLabel).toBe('Add Human');
    expect(addLogic.saveIcon).toBe('add');

    configService.setListModeAction(ListMode.Edit);
    const editLogic = configService.getListLogic(ListType.Human);
    expect(editLogic.popupTitle).toBe('Edit Human');
    expect(editLogic.saveLabel).toBe('Save Human');
    expect(editLogic.saveIcon).toBe('save');

    editLogic.onClose();
    expect(configService.listMode).toBe(ListMode.None);
  });

  test('ConfigService.getBoardLogic provides view-model, markers, and coordinates', () => {
    runInAction(() => {
      renderingService.rotation = 0;
      renderingService.showBlank = false;
      editService.showEdit = false;
      playService.resetGameAction();
    });

    const board = configService.getBoardLogic();
    expect(board.position).toBe(FEN.NEW_GAME);
    expect(board.orientation).toBe('white');
    expect(board.lightSquareColor).toBe(LIGHT_SQUARE_COLOR);
    expect(board.darkSquareColor).toBe(DARK_SQUARE_COLOR);
    expect(isLightSquare('a8', false)).toBe(true);
    expect(isLightSquare('a1', false)).toBe(false);
    expect(xy2square(0, 0, 800, false)).toBe('a8');
    expect(xy2square(799, 799, 800, false)).toBe('h1');
    expect(xy2square(0, 0, 800, true)).toBe('h1');

    runInAction(() => {
      renderingService.rotation = 2;
      renderingService.showBlank = true;
    });
    const rotated = configService.getBoardLogic();
    expect(rotated.orientation).toBe('black');
    expect(rotated.position).toBe(FEN.CLEAR_GAME);

    runInAction(() => {
      renderingService.rotation = 0;
      renderingService.showBlank = false;
    });
  });

  test('DashboardService computes panel page and button states consistently', () => {
    runInAction(() => {
      editService.showEdit = false;
      dashboardService.showHist = false;
      dashboardService.markLog = -1;
      dashboardService.showUndo = false;
      historyService.markHist = -1;
      playService.isPlaying = false;
    });

    expect(dashboardService.getPanelState()).toMatchObject({
      activePage: 'log',
      playButtonState: 'pause',
      historyButtonState: 'history',
    });

    runInAction(() => {
      playService.isPlaying = true;
    });
    expect(dashboardService.playButtonState).toBe('play');

    runInAction(() => {
      dashboardService.showUndo = true;
    });
    expect(dashboardService.playButtonState).toBe('undo');

    dashboardService.toggleHistoryAction();
    expect(dashboardService.activePage).toBe('hist');
    expect(dashboardService.historyButtonState).toBe('open');

    historyService.toggleMarkHistAction(0);
    expect(dashboardService.historyButtonState).toBe('load');

    runInAction(() => {
      editService.showEdit = true;
      historyService.markHist = -1;
    });
    expect(dashboardService.activePage).toBe('edit');
    expect(dashboardService.historyButtonState).toBe('edit');

    runInAction(() => {
      editService.showEdit = false;
      dashboardService.showHist = false;
      dashboardService.showUndo = false;
      playService.isPlaying = false;
    });
  });

  test('ConnectService tracks online state and canConnect guard', () => {
    const withEmail = new Human('Alice', 'alice@example.com');
    const noEmail = new Human('Bob', '');

    connectService.setOnlineAction(true);
    expect(connectService.connectLabel).toBe('Update');
    expect(connectService.canConnect(withEmail)).toBe(true);
    expect(connectService.canConnect(noEmail)).toBe(false);

    connectService.setOnlineAction(false);
    expect(connectService.connectLabel).toBe('Update (Offline)');
    expect(connectService.canConnect(withEmail)).toBe(false);

    connectService.setOnlineAction(true);
  });

  test('BluetoothService driver names and EditService descriptors', () => {
    expect(bluetoothService.getDriverNames().length).toBeGreaterThan(0);
    expect(EDIT_FLAGS.map(f => f.id)).toEqual(['wcck', 'wccq', 'bcck', 'bccq', 'bFirst']);
  });
});

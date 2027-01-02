import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
  configService,
  dashboardService,
  editService,
  historyService,
  messageService,
  playService,
} from '../../core/service/index.service';
import { FEN } from '../../core/model/fen';
import { createCoreHarness } from './harness';

describe('Dialogs, undo, and edit integration (MobX glue)', () => {
  let h: ReturnType<typeof createCoreHarness>;

  beforeEach(() => {
    h = createCoreHarness();
  });

  afterEach(() => {
    h.dispose();
  });

  test('playButtonAction triggers undo dialog and reverts move on Yes', () => {
    const undoFlags = h.record(() => dashboardService.showUndo);
    const dialogVisible = h.record(() => messageService.show);

    expect(playService.pieceMoveAction('e2', 'e4')).toBe(true);
    expect(playService.log).toEqual(['e4']);

    playService.playButtonAction();
    expect(messageService.show).toBe(true);
    expect(h.messages.at(-1)?.name).toBe('undo');

    h.answerDialog('Yes');

    expect(undoFlags).toEqual([true]);
    expect(dialogVisible).toEqual([true, false]);
    expect(playService.log).toEqual([]);
    expect(playService.fen).toBe(FEN.NEW_GAME);
  });

  test('endGameAction records manual winner and stores game in history', () => {
    expect(playService.pieceMoveAction('e2', 'e4')).toBe(true);

    h.replyNextDialog('w');
    playService.endGameAction();

    expect(h.messages.at(-1)?.name).toBe('end');
    expect(playService.log).toEqual(['e4', '1-0']);
    expect(playService.isComplete).toBe(true);
    expect(playService.whoWon()).toBe('White');
    expect(historyService.history.length).toBe(1);
  });

  test('config -> edit board -> editDoneAction transitions state reactively', () => {
    const configStates = h.record(() => configService.showConfig);
    const editStates = h.record(() => editService.showEdit);

    configService.openConfigAction();
    playService.editGameAction();
    editService.onSquareClick('e4');
    editService.editPiece('Q');
    editService.editDoneAction();

    expect(configStates).toEqual([true, false, true]);
    expect(editStates).toEqual([true, false]);
    expect(editService.editFen).toContain('4Q3');
  });

  test('toggleLogMarkAction replays and toggles marked move and revert accepts button name "y"', () => {
    expect(playService.pieceMoveAction('e2', 'e4')).toBe(true);
    expect(playService.pieceMoveAction('e7', 'e5')).toBe(true);
    dashboardService.clearUndoTimer();

    playService.toggleLogMarkAction(1);
    expect(dashboardService.markLog).toBe(1);
    expect(dashboardService.playButtonState).toBe('undo');

    // Clicking the same cell unmarks and returns to latest position
    playService.toggleLogMarkAction(1);
    expect(dashboardService.markLog).toBe(-1);

    // Marking move 1 and confirming revert via canonical button name 'y'
    playService.toggleLogMarkAction(1);
    playService.playButtonAction();
    expect(messageService.activeMessage?.name).toBe('revert');
    h.answerDialog('y');
    expect(playService.log).toEqual(['e4']);
    expect(dashboardService.markLog).toBe(-1);
  });
});

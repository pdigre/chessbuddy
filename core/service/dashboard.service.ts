import { action, computed, makeObservable, observable } from 'mobx';
import { editService, historyService, playService } from './index.service';

export type PanelPage = 'log' | 'hist' | 'edit';
export type PlayButtonState = 'undo' | 'play' | 'pause';
export type HistoryButtonState = 'load' | 'edit' | 'open' | 'history';

/**
 * Start and pause of game, starts the bots if in turn
 * this does not need to be persisted
 */

export class DashboardService {
  showHist = false;
  showUndo = false;
  markLog = -1;
  undoPos = 0;

  constructor() {
    makeObservable(this, {
      showHist: observable,
      showUndo: observable,
      markLog: observable,
      undoPos: observable,
      isGotoHist: computed,
      isHistUndo: computed,
      isPlayUndo: computed,
      activePage: computed,
      playButtonState: computed,
      historyButtonState: computed,
      shouldAutoScrollLog: computed,
      toggleHistoryAction: action,
      setMarkLogAction: action,
      clearUndoTimer: action,
    });
  }

  get isGotoHist(): boolean {
    return this.showHist && historyService.markHist >= 0;
  }

  get isHistUndo(): boolean {
    return !this.showHist && this.markLog >= 0;
  }

  get isPlayUndo(): boolean {
    return playService.isPlaying && this.showUndo;
  }

  get activePage(): PanelPage {
    return editService.showEdit ? 'edit' : this.showHist ? 'hist' : 'log';
  }

  get playButtonState(): PlayButtonState {
    if (this.isHistUndo || this.isPlayUndo) return 'undo';
    return playService.isPlaying ? 'play' : 'pause';
  }

  get historyButtonState(): HistoryButtonState {
    if (this.isGotoHist) return 'load';
    if (editService.showEdit) return 'edit';
    return this.showHist ? 'open' : 'history';
  }

  get shouldAutoScrollLog(): boolean {
    return this.markLog === -1;
  }

  getPanelState() {
    return {
      activePage: this.activePage,
      playButtonState: this.playButtonState,
      historyButtonState: this.historyButtonState,
      isGotoHist: this.isGotoHist,
      isHistUndo: this.isHistUndo,
      isPlayUndo: this.isPlayUndo,
    };
  }

  // ****************************
  // Actions
  // ****************************
  private undoTimer?: ReturnType<typeof setTimeout>;

  startUndoTimer(pos: number) {
    if (this.undoTimer) clearTimeout(this.undoTimer);
    this.showUndo = true;
    this.undoPos = pos;
    this.undoTimer = setTimeout(
      action(() => {
        if (this.showUndo) {
          this.undoPos = 0; // In the case you're already in a UNDO confirmation box.
        }
        this.showUndo = false;
        this.undoTimer = undefined;
      }),
      9000
    );
  }

  clearUndoTimer() {
    if (this.undoTimer) {
      clearTimeout(this.undoTimer);
      this.undoTimer = undefined;
    }
    this.showUndo = false;
    this.undoPos = 0;
  }

  setMarkLogAction = (n: number) => {
    this.markLog = n;
  };

  toggleHistoryAction = () => {
    this.showHist = !this.showHist;
    if (!this.showHist) {
      historyService.enterLogCheck();
    }
  };
}

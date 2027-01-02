import { spyOn } from 'bun:test';
import { autorun, reaction, runInAction, when, type IReactionDisposer } from 'mobx';
import {
  analyzerService,
  botService,
  clockService,
  configService,
  dashboardService,
  eboardService,
  editService,
  historyService,
  mediaService,
  messageService,
  playService,
  renderingService,
} from '../../core/service/index.service';
import { BT } from '../../core/model/bt';
import { BotRunner } from '../../core/service/bot.service';
import { ListMode } from '../../core/service/config.service';
import type { messageType } from '../../core/service/message.service';

export type MoveSpec = { from: string; to: string };

export function createCoreHarness() {
  const disposers: IReactionDisposer[] = [];
  const cleanups: VoidFunction[] = [];
  const messages: messageType[] = [];

  // Reset shared singleton state in core so each test starts cleanly
  runInAction(() => {
    configService.game.white = 'User';
    configService.game.black = 'User';
    configService.game.clock = '';
    configService.display.playWinner = false;
    configService.display.playCorrect = false;
    configService.display.playMistake = false;
    configService.showConfig = false;
    configService.showTab = 0;
    configService.cursorClock = -1;
    configService.cursorBot = -1;
    configService.cursorHuman = -1;
    configService.bt.driver = BT.DEFAULT_DRIVER;
    configService.bt.slideDelay = BT.DEFAULT_SLIDE_DELAY;
    configService.listMode = ListMode.None;

    playService.wplayer = undefined;
    playService.bplayer = undefined;
    playService.resetGameAction();
    playService.isPlaying = false;

    dashboardService.clearUndoTimer();
    dashboardService.showHist = false;
    dashboardService.markLog = -1;

    editService.showEdit = false;
    editService.editSquare = '';
    editService.editFen = '';

    historyService.history = [];
    historyService.markHist = -1;

    analyzerService.reset();
    analyzerService.cp = 0;
    analyzerService.prevcp = 0;
    analyzerService.helperBot.isRunning = false;
    analyzerService.helperBot.instance = undefined;

    clockService.reset();
    eboardService.reset();
    mediaService.onClose();
    messageService.show = false;
    messageService.title = undefined;

    renderingService.rotation = 0;
    renderingService.showBlank = false;
  });

  // Headless dialog host: captures messages and optionally replies like MessageDialog
  let nextReply: string | undefined;
  let pendingDialog: messageType | undefined;
  messageService.initialize(msg => {
    messages.push(msg);
    pendingDialog = msg;
    if (nextReply !== undefined && msg.callback) {
      const reply = nextReply;
      nextReply = undefined;
      pendingDialog = undefined;
      runInAction(() => {
        messageService.show = false;
        msg.callback!(reply);
      });
    }
  });

  return {
    messages,

    /** Auto-answer the next messageService callback synchronously with `reply`. */
    replyNextDialog(reply: string) {
      nextReply = reply;
    },

    /** Answer the currently open dialog (simulates a user clicking a dialog button). */
    answerDialog(reply: string) {
      const msg = pendingDialog;
      pendingDialog = undefined;
      runInAction(() => {
        messageService.show = false;
        msg?.callback?.(reply);
      });
    },

    /** Record every value transition of a MobX expression. */
    record<T>(expr: () => T): T[] {
      const seen: T[] = [];
      disposers.push(reaction(expr, val => seen.push(val)));
      return seen;
    },

    /** Observe a derived UI projection (runs immediately and on every tracked change). */
    observeView<T>(render: () => T): T[] {
      const renders: T[] = [];
      disposers.push(autorun(() => renders.push(render())));
      return renders;
    },

    /** Await a MobX observable condition without arbitrary sleeps. */
    waitFor(predicate: () => boolean, timeout = 2000): Promise<void> {
      return when(predicate, { timeout });
    },

    /** Stub botService.instantiate for a named bot with deterministic scripted moves. */
    mockBot(botName: string, scriptedMoves: MoveSpec[]) {
      const queue = [...scriptedMoves];
      const fakeRunner = Object.assign(Object.create(BotRunner.prototype), {
        name: botName,
        isRunning: false,
        processFen(_fen: string, callback: (move: MoveSpec) => void) {
          const next = queue.shift();
          if (!next) return;
          this.isRunning = true;
          queueMicrotask(() => {
            callback(next);
            this.isRunning = false;
          });
        },
      }) as BotRunner;

      const spy = spyOn(botService, 'instantiate').mockImplementation(player =>
        player?.getName() === botName ? fakeRunner : undefined
      );
      cleanups.push(() => spy.mockRestore());
      return fakeRunner;
    },

    /** Inject a deterministic fake Stockfish analyzer without a Web Worker. */
    mockAnalyzer(handler: (fen: string) => Promise<{ moves: string[]; cp: number | undefined }>) {
      analyzerService.helperBot.isRunning = false;
      analyzerService.helperBot.instance = handler;
      cleanups.push(() => {
        analyzerService.helperBot.isRunning = false;
        analyzerService.helperBot.instance = undefined;
      });
    },

    /** Dispose all MobX reactions, timers, and spies created by this harness. */
    dispose() {
      disposers.splice(0).forEach(d => d());
      cleanups.splice(0).forEach(fn => fn());
      dashboardService.clearUndoTimer();
      eboardService.reset();
    },
  };
}

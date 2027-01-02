import { Human } from '../model/human';
import { San } from './openings.service';
import { action, makeObservable, observable } from 'mobx';
import * as chezz from 'chess.js';
import { Clock } from '../model/clock';
import { BotRunner } from './bot.service';
import {
  analyzerService,
  botService,
  clockService,
  configService,
  dashboardService,
  editService,
  historyService,
  mediaService,
  messageService,
  openingsService,
  renderingService,
  rulesService,
  storageService,
  bluetoothService,
} from './index.service';
import { FEN } from '../model/fen';
import { toMMSS } from './clock.service.ts';
import { Play } from '../model/play.ts';

/*
 * Everything about the current game (can be restored when returning to browser later)
 */
export class PlayService extends Play {
  // runtime does not need persisting
  chess = new chezz.Chess(this.fen);
  isWhiteTurn = true;
  isComplete = false;
  bplayer?: BotRunner;
  wplayer?: BotRunner;
  clock?: Clock;
  allowed = 0;
  isPlaying = false;
  pgns: chezz.Square[] = [];

  constructor() {
    super();
    makeObservable(this, {
      wtime: observable,
      btime: observable,
      log: observable,
      fen: observable,
      isWhiteTurn: observable,
      isComplete: observable,
      allowed: observable,
      isPlaying: observable,
      pgns: observable,
      setPlaying: action,
      initGame: action,
      undoTo: action,
      toggleLogMarkAction: action,
      resetGameAction: action,
      startGameAction: action,
      editGameAction: action,
      endGameAction: action,
      pieceMoveAction: action,
    });
    storageService.load(this);
    this.calculate();
  }

  store() {
    storageService.save(this);
  }

  private calculate() {
    const san = this.log[this.log.length - 1];
    this.chess = new chezz.Chess(this.fen);
    this.isComplete = rulesService.isEndMove(san) || this.chess.isGameOver();
    if (this.isComplete) {
      if (this.isPlaying) {
        mediaService.playWinner();
      }
      this.isPlaying = false;
    }
    this.clock =
      configService.clocks.find(p => p.getName() == configService.game.clock) || new Clock('', []);
    this.allowed = this.clock.getAllowed(this.log.length / 2);
    this.isWhiteTurn = this.chess.turn() === chezz.WHITE;
    this.pgns = this.calculatePgns();
  }

  private calculatePgns(): chezz.Square[] {
    if (this.log.length == 0) {
      return this.getPGNS(openingsService.tree);
    }
    const pgn: San | undefined = openingsService.locate(this.log);
    return pgn ? this.getPGNS(pgn.children) : [];
  }

  private getPGNS(sans: San[]): chezz.Square[] {
    try {
      const sqs = sans
        .filter(san => san.san)
        .map(san => {
          return new chezz.Chess(this.fen).move(san.san);
        })
        .flatMap(move => (move ? [move.from, move.to] : []));
      return Array.from(new Set(sqs).values());
    } catch (error) {
      return [];
    }
  }

  readonly isMoveable = (from: chezz.Square): boolean =>
    this.chess.moves({ square: from }).length > 0;

  readonly resetGameAction: VoidFunction = () => {
    this.wtime = 0;
    this.btime = 0;
    this.log = [];
    this.fen = FEN.NEW_GAME;
    this.isWhiteTurn = true;
    this.isComplete = false;
    analyzerService.reset();
    this.run();
  };

  initBots() {
    const players = [...configService.humans, ...configService.bots];
    const w = players.find(p => p.getName() == configService.game.white);
    this.wplayer = botService.instantiate(w, this.wplayer);
    const b = players.find(p => p.getName() == configService.game.black);
    this.bplayer = botService.instantiate(b, this.bplayer);
  }

  addMove(san: string) {
    const prev = this.nextPlayer();
    if (prev instanceof Human) this.isPlaying = true;
    this.log.push(san);
    analyzerService.reset();
    this.fen = rulesService.newFen(this.fen, san);
    if (this.isWhiteTurn) {
      this.wtime += clockService.elapsed;
    } else {
      this.btime += clockService.elapsed;
    }
    clockService.reset();
    this.run();
  }

  run() {
    clockService.reset();
    if (!this.wplayer) {
      this.initBots();
    }
    this.calculate();
    const next = this.nextPlayer();
    if (!(next instanceof BotRunner)) {
      analyzerService.run(this.fen, this.isWhiteTurn);
    }
    this.store();
    if (this.isPlaying) {
      this.runBot();
    }
  }

  runBot() {
    const next = this.nextPlayer();
    if (next instanceof BotRunner) {
      next.processFen(
        this.fen,
        action(({ from, to }) => {
          const move = rulesService.move(this.fen, from, to);
          if (move) {
            this.playMove(move[1].san);
            bluetoothService
              .botMove(this.fen, chezz.SQUARES.indexOf(from), chezz.SQUARES.indexOf(to))
              .then(() => {});
          }
        })
      );
    }
  }

  readonly nextPlayer: () => BotRunner | Human | undefined = () =>
    this.isWhiteTurn ? this.wplayer : this.bplayer;

  playMove(san: string) {
    this.addMove(san);
    this.store();
    if (this.isComplete) {
      historyService.storeGame();
    }
    this.playContinue();
  }

  recordScore(whoWon: string) {
    switch (whoWon) {
      case 'w':
        this.playMove('1-0');
        break;
      case 'b':
        this.playMove('0-1');
        break;
      case 'draw':
        this.playMove('1/2-1/2');
        break;
    }
  }

  outOfTime() {
    this.isPlaying = false;
    this.isComplete = true;
    this.log.push(this.isWhiteTurn ? '1-0' : '0-1');
  }

  playContinue() {
    this.isPlaying = true;
    this.runBot();
  }

  readonly whoWon = () => rulesService.whoWon(this.log);

  // ****************************
  // Actions
  // ****************************

  setPlaying(play: boolean) {
    this.isPlaying = play;
    if (play) {
      this.runBot();
    }
  }

  initGame(useLog: string[]) {
    this.log = useLog;
    this.fen = rulesService.replay(this.log);
    this.clearAnalyzer();
  }

  undoTo(mark: number) {
    this.setPlaying(false);
    dashboardService.setMarkLogAction(mark);
    const pos = mark >= 0 ? mark : this.log.length;
    this.fen = rulesService.replay(this.log, pos);
    this.clearAnalyzer();
  }

  toggleLogMarkAction = (id: number) => {
    this.undoTo(id === dashboardService.markLog ? -1 : id);
  };
  private clearAnalyzer() {
    renderingService.startRefreshTimer();
    analyzerService.cp = 0;
    analyzerService.help = [];
  }

  loadGame() {
    const games = historyService.history;
    const moves = games[historyService.markHist].split(';')[5].split(' ');
    this.log = moves;
    const mark = moves.length - 1;
    dashboardService.setMarkLogAction(mark);
    this.fen = rulesService.replay(moves, mark);
  }

  // Game config actions
  startGameAction = action(() => {
    configService.store();
    configService.closeConfigAction();
    configService.showConfig = false;
    this.playContinue();
  });

  editGameAction = () => {
    configService.store();
    editService.editStart(this.fen);
  };

  endGameAction = () => {
    const winner = this.whoWon();
    if (winner) {
      messageService.display({
        name: 'ended',
        title: 'Game has ended',
        msg: winner != 'Draw' ? winner + ' won this game' : 'The game was a draw',
      });
    } else {
      messageService.standard('end', reply => this.recordScore(reply));
    }
  };

  // Board actions

  pieceStartAction = (from: chezz.Square): any => {
    const player = this.nextPlayer();
    if (player instanceof Human && !this.isComplete) {
      const movable = this.isMoveable(from);
      if (movable) {
        mediaService.soundClick();
      }
      return movable;
    }
    return false;
  };

  pieceMoveAction = (from: chezz.Square, to: chezz.Square, promotion?: 'b' | 'n' | 'r' | 'q') => {
    if (
      analyzerService.help.length > 1 &&
      analyzerService.help[0] == to &&
      analyzerService.help[1] == from
    ) {
      mediaService.playCorrect();
    }
    dashboardService.startUndoTimer(this.log.length);
    const state = this.log.length;
    this.move(from, to, true, promotion);
    const isOk = state != this.log.length;
    isOk ? mediaService.soundMove() : mediaService.soundError();
    return isOk;
  };

  move(from: chezz.Square, to: chezz.Square, isHuman: boolean, promotion?: 'b' | 'n' | 'r' | 'q') {
    const move = rulesService.move(this.fen, from, to, promotion);
    if (!move) {
      return;
    }
    if (this.isPlaying || isHuman) {
      const action = move[1];
      if (action.promotion && isHuman && !promotion) {
        messageService.standard('promotion', promo => {
          const move = rulesService.move(this.fen, from, to, promo as 'b' | 'q' | 'n' | 'r');
          if (move != null) {
            this.playMove(move[1].san);
          }
        });
      } else {
        this.playMove(action.san);
      }
    }
  }

  markEdit(func: VoidFunction) {
    if (editService.showEdit && editService.editSquare != '') func();
  }
  markFacts(func: (x: chezz.Square) => void) {
    if (configService.display.showFacts) {
      this.pgns.forEach(x => func(x));
    }
  }
  markHints(func: (x: chezz.Square, i: number) => void) {
    if (configService.display.showHints) {
      analyzerService.help.forEach((x, i) => func(x, i));
    }
  }
  markCastling(func: (x: chezz.Square) => void) {
    rulesService.getCastlingSquares(this.fen).forEach(x => func(x));
  }

  // Log / History Panel

  playButtonAction: VoidFunction = action(() => {
    const isHistUndo = dashboardService.isHistUndo;
    const isPlayUndo = dashboardService.isPlayUndo;
    if (this.isComplete) this.resetGameAction();
    if (isHistUndo || isPlayUndo) {
      messageService.standard(isPlayUndo ? 'undo' : 'revert', reply => {
        if (reply === 'y' || reply === 'Yes') {
          this.initGame(
            this.log.slice(0, isPlayUndo ? dashboardService.undoPos : dashboardService.markLog)
          );
        }
        dashboardService.setMarkLogAction(-1);
      });
      return;
    }
    this.setPlaying(!this.isPlaying);
  });

  // PlayerInfo
  getStartTime = () => Math.floor(this.isWhiteTurn ? this.wtime : this.btime);

  getPlayerInfo(isTop: boolean) {
    const isWhite = isTop == renderingService.rotation > 1;
    const otherTime = isWhite ? this.wtime : this.btime;
    return {
      other: toMMSS(this.allowed ? this.allowed - otherTime : otherTime),
      label: isWhite ? `White: ${configService.game.white}` : `Black: ${configService.game.black}`,
      showTicker: isWhite == this.isWhiteTurn,
      banner: isWhite != this.isWhiteTurn && this.isComplete ? ' ** Winner **' : '',
      isTextRight: isTop && renderingService.rotation % 2 == 1,
    };
  }
}

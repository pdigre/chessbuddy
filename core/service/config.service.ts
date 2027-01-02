import { action, makeObservable, observable } from 'mobx';
import { Bot, Engines } from '../model/bot';
import { Human } from '../model/human';
import { Clock } from '../model/clock';
import { FEN } from '../model/fen';
import {
  playService,
  storageService,
  messageService,
  rulesService as rules,
  editService,
  renderingService,
} from './index.service';
import * as model from '../model/model';
import * as rulez from './rules.service';
import { Config } from '../model/config';

export const enum ListMode {
  None = 1,
  Edit,
  Add,
}
export const enum ListType {
  None = 1,
  Human,
  Bot,
  Clock,
}

export type ConfigTabKey = 'game' | 'display' | 'human' | 'bot' | 'clock' | 'bluetooth';

export interface ConfigTab {
  id: number;
  key: ConfigTabKey;
  label: string;
  icon: string;
}

export const CONFIG_TABS: readonly ConfigTab[] = [
  { id: 0, key: 'game', label: 'Game', icon: 'chess' },
  { id: 1, key: 'display', label: 'Display', icon: 'monitor' },
  { id: 2, key: 'human', label: 'Humans', icon: 'people' },
  { id: 3, key: 'bot', label: 'Bots', icon: 'robot' },
  { id: 4, key: 'clock', label: 'Clocks', icon: 'av_timer' },
  { id: 5, key: 'bluetooth', label: 'Eboard', icon: 'bluetooth' },
];

export interface DisplayToggle {
  target: 'rendering' | 'display';
  item: object;
  id: string;
  label: string;
}

export type BoardMarkerKind = 'edit' | 'fact' | 'hint-primary' | 'hint-secondary' | 'castling';

export interface BoardMarker {
  square: rulez.Square;
  kind: BoardMarkerKind;
  color: string;
}

export const LIGHT_SQUARE_COLOR = 'rgb(240, 217, 181)';
export const DARK_SQUARE_COLOR = 'rgb(181, 136, 99)';

export function isLightSquare(square: string, r90: boolean): boolean {
  return ((r90 ? 1 : 0) + square.charCodeAt(0) + square.charCodeAt(1)) % 2 === 1;
}

export function xy2square(x: number, y: number, boardWidth: number, r180 = false): rulez.Square {
  const w = boardWidth > 0 ? boardWidth : 1;
  const col = Math.max(0, Math.min(7, Math.floor((x * 8) / w)));
  const row = Math.max(0, Math.min(7, Math.floor((y * 8) / w)));
  const files = r180 ? 'hgfedcba' : 'abcdefgh';
  const ranks = r180 ? '12345678' : '87654321';
  return (files.charAt(col) + ranks.charAt(row)) as rulez.Square;
}

export interface ListProps {
  tab: number;
  title: string;
  getItems: () => model.ListItem[];
  getCursor: () => number;
  setCursor: (i: number) => void;
  createItem: () => model.ListItem;
}

export class ConfigService extends Config {
  // Config runtime - no persist
  showConfig = false;
  showTab = 0;
  cursorClock = -1;
  cursorBot = -1;
  cursorHuman = -1;
  listMode = ListMode.None;

  constructor() {
    super();
    makeObservable(this, {
      showConfig: observable,
      showTab: observable,
      cursorClock: observable,
      cursorBot: observable,
      cursorHuman: observable,
      listMode: observable,
      humans: observable,
      bots: observable,
      clocks: observable,
      bt: observable,
      game: observable,
      display: observable,
      switchTabAction: action,
      closeConfigAction: action,
      openConfigAction: action,
      setListModeAction: action,
    });
  }

  store: VoidFunction = () => {
    storageService.save(this);
    storageService.save(renderingService);
  };

  get playerNames(): string[] {
    return [...this.humans, ...this.bots].map(x => x.getName());
  }

  get clockNames(): string[] {
    return this.clocks.map(x => x.name);
  }

  get engineNames(): string[] {
    return Engines.map(x => x.name);
  }

  getDisplayToggles(): DisplayToggle[] {
    return [
      { target: 'rendering', item: renderingService, id: 'darkTheme', label: 'Use dark theme' },
      {
        target: 'display',
        item: this.display,
        id: 'showFacts',
        label: 'Show openings information',
      },
      {
        target: 'display',
        item: this.display,
        id: 'showHints',
        label: 'Training mode / Stockfish suggestions',
      },
      {
        target: 'rendering',
        item: renderingService,
        id: 'showCP',
        label: 'Show CP - CentiPawns estimate',
      },
      {
        target: 'display',
        item: this.display,
        id: 'playCorrect',
        label: 'Play giphy for correct moves',
      },
      {
        target: 'display',
        item: this.display,
        id: 'playMistake',
        label: 'Play giphy for big mistake',
      },
      {
        target: 'display',
        item: this.display,
        id: 'playWinner',
        label: 'Play giphy when game ends',
      },
    ];
  }

  // ****************************
  // Actions
  // ****************************
  openConfigAction = () => {
    this.showConfig = true;
    playService.isPlaying = false;
    console.log('openConfigAction');
  };

  closeConfigAction = () => {
    this.showConfig = false;
    this.store();
  };

  switchTabAction = (n: number) => (this.showTab = n);

  setListModeAction = (mode: ListMode) => (this.listMode = mode);

  isEdit() {
    return this.listMode == ListMode.Edit;
  }

  ListTypes = new Map<ListType, ListProps>([
    [
      ListType.Human,
      {
        tab: CONFIG_TABS.find(t => t.key === 'human')!.id,
        title: 'Human',
        getItems: () => this.humans,
        getCursor: () => this.cursorHuman,
        setCursor: (i: number) => (this.cursorHuman = i),
        createItem: () => Human.create(),
      },
    ],
    [
      ListType.Bot,
      {
        tab: CONFIG_TABS.find(t => t.key === 'bot')!.id,
        title: 'Bot',
        getItems: () => this.bots,
        getCursor: () => this.cursorBot,
        setCursor: (i: number) => (this.cursorBot = i),
        createItem: () => Bot.create(),
      },
    ],
    [
      ListType.Clock,
      {
        tab: CONFIG_TABS.find(t => t.key === 'clock')!.id,
        title: 'Clock',
        getItems: () => this.clocks,
        getCursor: () => this.cursorClock,
        setCursor: (i: number) => (this.cursorClock = i),
        createItem: () => Clock.create(),
      },
    ],
  ]);

  getListLogic(type: ListType) {
    const listProps = this.ListTypes.get(type)!;
    const items = listProps.getItems();
    const cursor = listProps.getCursor();
    const isEdit = this.listMode == ListMode.Edit;
    const active = this.showTab == listProps.tab;
    const show = this.listMode !== ListMode.None && active;
    const item = isEdit || !show ? listProps.getItems()[cursor] : listProps.createItem();
    const unselect: () => void = () => {
      listProps.setCursor(-1);
      this.listMode = ListMode.None;
    };
    const typeName = listProps.title;
    return {
      type,
      typeName,
      items,
      item,
      cursor,
      isEdit,
      unselect,
      hasSelect: cursor >= 0,
      show,
      popupTitle: (isEdit ? 'Edit ' : 'Add ') + typeName,
      saveLabel: (isEdit ? 'Save ' : 'Add ') + typeName,
      saveIcon: isEdit ? ('save' as const) : ('add' as const),
      onClose: () => this.setListModeAction(ListMode.None),
      onSelect: action((i: string) => {
        const c = Number.parseInt(i);
        listProps.setCursor(c == cursor ? -1 : c);
      }),
      onSave: action(() => {
        if (item.validate()) {
          const name = isEdit ? 'Save' : 'Add';
          messageService.display({
            name,
            title: name + listProps.title,
            msg: item.validate(),
          });
        } else {
          isEdit ? (items[cursor] = item) : items.push(item);
        }
        unselect();
      }),
      onAdd: () => this.setListModeAction(ListMode.Add),
      onEdit: () => this.setListModeAction(ListMode.Edit),
      onDelete: action(() => {
        items.splice(cursor, 1);
        unselect();
      }),
    };
  }

  getBoardLogic() {
    const rotation = renderingService.rotation;
    const { r90, r180 } = rules.splitRotation(rotation);
    const b2sq = (board: rulez.Square) => rules.board2Square(board, rotation);
    const sq2b = (square: rulez.Square) => (r90 ? rules.rightSquare(square) : square);
    const fen2b = (fen: string) => (r90 ? rules.leftFen(fen) : fen);
    const fen = renderingService.showBlank
      ? FEN.CLEAR_GAME
      : editService.showEdit
        ? editService.editFen
        : playService.fen;
    const markers: BoardMarker[] = [];
    playService.markEdit(() => {
      markers.push({
        square: editService.editSquare as rulez.Square,
        kind: 'edit',
        color: '#ff0000',
      });
    });
    playService.markFacts(x => {
      markers.push({ square: sq2b(x), kind: 'fact', color: '#fffc00' });
    });
    playService.markHints((x, i) => {
      markers.push({
        square: sq2b(x),
        kind: i > 1 ? 'hint-secondary' : 'hint-primary',
        color: i > 1 ? '#80ff4c' : '#00ff4c',
      });
    });
    playService.markCastling(x => {
      markers.push({ square: sq2b(x), kind: 'castling', color: '#505050' });
    });
    const boardWidth = renderingService.boardWidth;
    return {
      rotation,
      r90,
      r180,
      fen,
      position: fen2b(fen),
      orientation: (!r180 ? 'white' : 'black') as 'white' | 'black',
      boardWidth,
      lightSquareColor: r90 ? DARK_SQUARE_COLOR : LIGHT_SQUARE_COLOR,
      darkSquareColor: r90 ? LIGHT_SQUARE_COLOR : DARK_SQUARE_COLOR,
      markers,
      b2sq,
      sq2b,
      fen2b,
      isLightSquare: (sq: string) => isLightSquare(sq, r90),
      xy2square: (x: number, y: number) => xy2square(x, y, boardWidth, r180),
      onPieceDragStart: (boardFrom: rulez.Square) =>
        editService.showEdit || playService.pieceStartAction(b2sq(boardFrom)),
      onSquareClick: (boardSquare: rulez.Square) => editService.onSquareClick(boardSquare),
      onPieceDrop: (boardFrom: rulez.Square, boardTo: rulez.Square) => {
        if (editService.showEdit) {
          editService.editMove(boardFrom, boardTo);
          return true;
        }
        return playService.pieceMoveAction(b2sq(boardFrom), b2sq(boardTo));
      },
    };
  }
}

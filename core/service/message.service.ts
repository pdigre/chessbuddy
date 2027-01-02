import { action, makeObservable, observable } from 'mobx';
import { configService, messageService } from './index.service.ts';
import packageInfo from '../package.json';

type SET_CALLBACK = (msg: messageType) => void;

export type messageType = {
  name: string;
  title: string;
  msg: string;
  callback?: CALLBACK;
};

export type CALLBACK = (txt: string) => void;

export type MessageIcon =
  | 'check'
  | 'cancel'
  | 'queen'
  | 'rook'
  | 'knight'
  | 'bishop'
  | 'king-white'
  | 'king-black'
  | 'draw';

export type MessageButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text';

export type MessageButton = {
  name: string;
  label: string;
  icon?: MessageIcon;
  variant?: MessageButtonVariant;
};

export type MessageLink = {
  label: string;
  href: string;
};

export type MessageContent =
  | { kind: 'about'; description: string; links: MessageLink[] }
  | { kind: 'end'; heading: string; imageSrc: string }
  | { kind: 'text'; text: string };

export type ActiveMessage = {
  name: string;
  title: string;
  msg: string;
  content: MessageContent;
  buttons: MessageButton[];
  callback?: CALLBACK;
};

export class MessageService {
  public resultHolder: SET_CALLBACK = (_msg: messageType) => {
    //    alert('undefined ' + msg);
  };

  show = false;
  title?: string;
  activeMessage: ActiveMessage | null = null;

  constructor() {
    makeObservable(this, {
      show: observable,
      title: observable,
      activeMessage: observable.ref,
      display: action,
      standard: action,
      aboutAction: action,
      error: action,
      respondAction: action,
      closeAction: action,
    });
  }

  public getVersion() {
    return packageInfo.version;
  }

  initialize(resultHolder: SET_CALLBACK) {
    this.resultHolder = resultHolder;
  }

  getButtons(name: string): MessageButton[] {
    switch (name) {
      case 'about':
      case 'load':
      case 'error':
      case 'ended':
      case 'ok':
      case 'Save':
      case 'Add':
        return [{ name: 'ok', label: 'Ok' }];
      case 'undo':
      case 'revert':
        return [
          { name: 'y', label: 'Yes', icon: 'check' },
          { name: 'n', label: 'No', icon: 'cancel', variant: 'tonal' },
        ];
      case 'promotion':
        return [
          { name: 'q', label: 'Queen', icon: 'queen' },
          { name: 'r', label: 'Rook', icon: 'rook' },
          { name: 'n', label: 'Knight', icon: 'knight' },
          { name: 'b', label: 'Bishop', icon: 'bishop' },
        ];
      case 'end': {
        const white = configService.game.white.split(' ')[0];
        const black = configService.game.black.split(' ')[0];
        return [
          { name: 'w', label: white, icon: 'king-white' },
          { name: 'draw', label: 'Draw', icon: 'draw' },
          { name: 'b', label: black, icon: 'king-black' },
        ];
      }
      default:
        return [];
    }
  }

  getContent(name: string, msg: string): MessageContent {
    if (name === 'about' || msg === 'about') {
      return {
        kind: 'about',
        description: 'This chess program is open source and available at github.',
        links: [
          {
            label: 'Github pdigre/chessbuddy',
            href: 'https://github.com/pdigre/chessbuddy',
          },
          {
            label: 'User Guide / instructions',
            href: 'https://github.com/pdigre/chessbuddy/wiki/User-guide',
          },
        ],
      };
    }
    if (name === 'end' || msg === 'end') {
      return {
        kind: 'end',
        heading: 'Who won?',
        imageSrc: '/png/win.png',
      };
    }
    return { kind: 'text', text: msg };
  }

  private setActive(msg: messageType) {
    this.show = true;
    this.title = msg.title;
    this.activeMessage = {
      name: msg.name,
      title: msg.title,
      msg: msg.msg,
      content: this.getContent(msg.name, msg.msg),
      buttons: this.getButtons(msg.name),
      callback: msg.callback,
    };
  }

  display(msg: messageType) {
    this.setActive(msg);
    this.resultHolder(msg);
  }

  standard(name: string, callback?: CALLBACK) {
    const msgType = messages.find(m => m.name == name);
    const title = msgType?.title ?? '';
    const msg = msgType?.msg ?? '';
    const payload: messageType = { name, title, msg, callback };
    this.setActive(payload);
    this.resultHolder(payload);
  }

  respondAction = (response?: string) => {
    const cb = this.activeMessage?.callback;
    this.show = false;
    this.activeMessage = null;
    if (cb && response !== undefined) {
      cb(response);
    }
  };

  closeAction = () => {
    this.respondAction();
  };

  aboutAction = () => messageService.standard('about');

  error(title: string, msg: string) {
    this.display({
      name: 'error',
      title,
      msg,
    });
  }
}

const messages = [
  {
    name: 'about',
    title: 'About',
    msg: 'about',
  },
  {
    name: 'promotion',
    title: 'Promotion',
    msg: 'Choose promotion piece',
  },
  {
    name: 'load',
    title: 'Load game',
    msg: 'You have to end current game to load previous games',
  },
  {
    name: 'undo',
    title: 'Undo',
    msg: 'Do you want to undo last move?',
  },
  {
    name: 'revert',
    title: 'Revert',
    msg: 'Do you want to revert the game to the marked position?',
  },
  {
    name: 'end',
    title: 'End game',
    msg: 'Who won',
  },
];

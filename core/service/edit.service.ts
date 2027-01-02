import * as chess from 'chess.js';
import { action, makeObservable, observable } from 'mobx';
import { FEN } from '../model/fen';
import { configService } from './index.service';

export interface EditFlagDescriptor {
  id: 'wcck' | 'wccq' | 'bcck' | 'bccq' | 'bFirst';
  label: string;
}

export const EDIT_FLAGS: readonly EditFlagDescriptor[] = [
  { id: 'wcck', label: 'White castle-king' },
  { id: 'wccq', label: 'White castle-queen' },
  { id: 'bcck', label: 'Black castle-king' },
  { id: 'bccq', label: 'Black castle-queen' },
  { id: 'bFirst', label: 'Black goes first' },
];

export class EditService {
  showEdit = false;
  editSquare = '';
  editFen = '';

  wcck = false;
  wccq = false;
  bcck = false;
  bccq = false;
  bFirst = false;

  constructor() {
    makeObservable(this, {
      showEdit: observable,
      editSquare: observable,
      editFen: observable,
      wcck: observable,
      wccq: observable,
      bcck: observable,
      bccq: observable,
      bFirst: observable,
      editStart: action,
      editDoneAction: action,
      editPiece: action,
      editMove: action,
      onSquareClick: action,
    });
  }

  editStart(fen: string) {
    this.showEdit = true;
    this.editFen = fen;
    configService.showConfig = false;
  }

  editDoneAction = action(() => {
    const fenArr = this.editFen.split(' ');
    fenArr[1] = this.bFirst ? chess.BLACK : chess.WHITE;
    fenArr[2] =
      (this.wcck ? 'K' : '') +
      (this.wccq ? 'Q' : '') +
      (this.bcck ? 'k' : '') +
      (this.bccq ? 'q' : '');
    this.editFen = fenArr.join(' ');
    this.showEdit = false;
    //    playService.fen = fen;
    configService.showConfig = true;
  });

  editPiece = (piece: string) => {
    const fenArr = this.editFen.split(' ');
    const brd = FEN.fen2brd(this.editFen).split('');
    const p = chess.SQUARES.indexOf(this.editSquare as chess.Square);
    brd[p] = piece;
    fenArr[0] = FEN.brd2fen(brd.join(''));
    this.editFen = fenArr.join(' ');
  };

  editMove(from: chess.Square, to: chess.Square) {
    const fenArr = this.editFen.split(' ');
    const brd = FEN.fen2brd(this.editFen).split('');
    const p1 = chess.SQUARES.indexOf(from);
    const p2 = chess.SQUARES.indexOf(to);
    const swap = brd[p1];
    brd[p1] = brd[p2];
    brd[p2] = swap;
    fenArr[0] = FEN.brd2fen(brd.join(''));
    this.editFen = fenArr.join(' ');
  }

  onSquareClick = (square: chess.Square) => {
    if (this.showEdit) {
      this.editSquare = square;
    }
  };
}

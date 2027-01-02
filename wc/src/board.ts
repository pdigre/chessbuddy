import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import {
  ConfigService,
  DARK_SQUARE_COLOR,
  LIGHT_SQUARE_COLOR,
} from '../../core/service/config.service';
import { EditService } from '../../core/service/edit.service';
import { RenderingService } from '../../core/service/rendering.service';
import { MobxLitElement } from '@adobe/lit-mobx';
import { property } from 'lit-element/decorators.js';
import { observable } from 'mobx';
import type { Square } from '../../core/service/rules.service';
import { css } from 'lit-element';

export interface ChessBoardEvent {
  source?: Square;
  target?: Square;
  setAction(a: string): void;
}

@customElement('cb-board')
export class Board extends MobxLitElement {
  edit!: EditService;
  @property({ attribute: false })
  @observable
  rendering!: RenderingService;
  @property({ attribute: false })
  @observable
  config!: ConfigService;

  render() {
    const {
      position,
      orientation,
      boardWidth,
      lightSquareColor,
      darkSquareColor,
      markers,
      isLightSquare,
      xy2square,
      onPieceDrop,
      onPieceDragStart,
      onSquareClick,
    } = this.config.getBoardLogic();

    const markerCss = markers
      .map(
        m => `
      ::part(${m.square}) {
        background: radial-gradient(${m.color}, transparent 90%);
        background-color: ${isLightSquare(m.square) ? LIGHT_SQUARE_COLOR : DARK_SQUARE_COLOR};
      }`
      )
      .join('');

    const onDrop = (e: CustomEvent<ChessBoardEvent>) => {
      if (!onPieceDrop(e.detail.source as Square, e.detail.target as Square)) {
        e.preventDefault();
        e.detail.setAction('snapback');
      }
    };

    const onStart = (e: MouseEvent) => {
      return onPieceDragStart(xy2square(e.offsetX, e.offsetY));
    };

    const onClick = (e: MouseEvent) => {
      return onSquareClick(xy2square(e.offsetX, e.offsetY));
    };

    const STYLE = css`
      width: ${boardWidth}px;
      height: ${boardWidth}px;
    `;

    return html`
      <style>
        chess-board {
          --dark-color: ${darkSquareColor};
          --light-color: ${lightSquareColor};
        }
        ${markerCss}
      </style>
      <chess-board
        position=${position}
        @drag-start=${onStart}
        @drop=${onDrop}
        @click=${onClick}
        orientation=${orientation}
        style=${STYLE}
        draggable-pieces></chess-board>
    `;
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  ElementRef,
  inject,
  OnDestroy,
} from '@angular/core';
import type { Square } from 'chess.js';
import { DARK_SQUARE_COLOR, LIGHT_SQUARE_COLOR } from '../../core/service/config.service';
import { configService } from '../../core/service/index.service';
import { mobxSignal } from './mobx-signal';

interface ChessBoardDropDetail {
  source?: Square;
  target?: Square;
  setAction(action: string): void;
}

@Component({
  selector: 'app-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  host: { class: 'block' },
  template: `
    <chess-board
      [attr.position]="vm().position"
      [attr.orientation]="vm().orientation"
      [style.width.px]="vm().boardWidth"
      [style.height.px]="vm().boardWidth"
      draggable-pieces
      (drag-start)="onDragStart($event)"
      (drop)="onDrop($event)"
      (click)="onClick($event)"></chess-board>
  `,
})
export class BoardComponent implements OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly styleEl: HTMLStyleElement;

  readonly vm = mobxSignal(() => configService.getBoardLogic());

  constructor() {
    this.styleEl = document.createElement('style');
    this.host.nativeElement.appendChild(this.styleEl);

    effect(() => {
      const board = this.vm();
      const markerCss = board.markers
        .map(
          m => `
          app-board chess-board::part(${m.square}) {
            background: radial-gradient(${m.color}, transparent 90%);
            background-color: ${board.isLightSquare(m.square) ? LIGHT_SQUARE_COLOR : DARK_SQUARE_COLOR};
          }`
        )
        .join('\n');

      this.styleEl.textContent = `
        app-board chess-board {
          display: block;
          --light-color: ${board.lightSquareColor};
          --dark-color: ${board.darkSquareColor};
        }
        ${markerCss}
      `;
    });
  }

  ngOnDestroy(): void {
    this.styleEl.remove();
  }

  onDrop(event: Event): void {
    const customEvent = event as CustomEvent<ChessBoardDropDetail>;
    const { source, target } = customEvent.detail;
    if (source && target && !this.vm().onPieceDrop(source, target)) {
      customEvent.preventDefault();
      customEvent.detail.setAction('snapback');
    }
  }

  onDragStart(event: Event): void {
    const mouseEvent = event as MouseEvent;
    const boardFrom = this.vm().xy2square(mouseEvent.offsetX, mouseEvent.offsetY);
    const allowed = this.vm().onPieceDragStart(boardFrom);
    if (!allowed) {
      mouseEvent.preventDefault();
    }
  }

  onClick(event: MouseEvent): void {
    const square = this.vm().xy2square(event.offsetX, event.offsetY);
    this.vm().onSquareClick(square);
  }
}

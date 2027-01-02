import { MobxLitElement } from '@adobe/lit-mobx';
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { type GameEntry, HistoryService } from '../../core/service/history.service';
import { TouchScrollController } from '../../core/service/rendering.service';
import { css } from 'lit-element';
import { TW_CSS } from './css.ts';

@customElement('cb-panel-hist')
export class PanelHist extends MobxLitElement {
  history!: HistoryService;

  private touchScroll = new TouchScrollController();

  onTouchStartAction = (event: TouchEvent) => {
    this.touchScroll.onTouchStart(event.touches[0].pageY);
    event.preventDefault();
  };
  onTouchMoveAction = (event: TouchEvent) => {
    const top = this.touchScroll.onTouchMove(event.touches[0].pageY);
    this.shadowRoot?.querySelector('.scroll-container')?.scroll({ top });
    event.preventDefault();
  };

  clickAction = (e: MouseEvent) => {
    e.preventDefault();
    const target = e.target as HTMLElement;
    if (target.nodeName == 'TD') {
      const id = +(target.parentNode as HTMLElement).id;
      if (!Number.isNaN(id)) {
        this.history.toggleMarkHistAction(id);
      }
    }
  };

  static styles = [
    css`
      md-outlined-select {
        min-width: 200px;
      }
      .mark {
        --tw-bg-opacity: 1;
        background-color: rgb(134 239 172 / var(--tw-bg-opacity));
      }
      td {
        padding: 3px;
      }
      .table {
        border: 2px solid #ccc;
        width: 100%;
        background-color: var(--background-color);
        color: var(--text-color);
      }
    `,
    TW_CSS,
  ];

  render() {
    const rows = this.history.getGames();
    const mark = this.history.markHist;
    return html`
      <div class="scroll-container m-0 p-0 w-full overflow-auto">
        <table
          class="table m-0 table-fixed w-full"
          @touchstart=${this.onTouchStartAction}
          @touchmove=${this.onTouchMoveAction}
          @click=${this.clickAction}>
          <tbody>
            ${this.renderRows(rows, mark)}
          </tbody>
        </table>
      </div>
    `;
  }
  renderRows(rows: GameEntry[], mark: number) {
    return rows.map((row, iRow) => {
      const { time, win, c1, c2 } = row;
      return html`<tr id=${iRow.toString()} class="${iRow == mark ? ' mark' : ''}">
        <td class="text-center text-lg">${time}</td>
        <td>${c1}</td>
        <td>${c2}</td>
        <td>${win}</td>
      </tr>`;
    });
  }
}

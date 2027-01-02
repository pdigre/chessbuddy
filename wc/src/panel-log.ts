import { MobxLitElement } from '@adobe/lit-mobx';
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { HistoryService, type LogRow } from '../../core/service/history.service';
import { PlayService } from '../../core/service/play.service';
import { TouchScrollController } from '../../core/service/rendering.service';
import { css } from 'lit-element';
import { TW_CSS } from './css.ts';

@customElement('cb-panel-log')
export class PanelLog extends MobxLitElement {
  play!: PlayService;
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
    const target = e.target as HTMLElement;
    if (target.nodeName == 'TD' && target.id !== '') {
      const id = Number.parseInt(target.id);
      if (!Number.isNaN(id)) {
        e.preventDefault();
        this.play.toggleLogMarkAction(id);
      }
    }
  };

  static styles = [
    css`
      table {
        background-color: var(--background-color);
        color: var(--text-color);
      }
      .mark {
        background-color: rgb(134 239 172);
      }
      .td1 {
        width: 1.25rem;
        padding: 2px;
        span {
          color: rgb(127 29 29);
        }
      }
    `,
    TW_CSS,
  ];

  render() {
    const rows = this.history.getLogViewRows();
    return html`
      <div class="scroll-container m-0 p-0 w-full overflow-auto">
        <table
          class="m-0 table-fixed w-full"
          @touchstart=${this.onTouchStartAction}
          @touchmove=${this.onTouchMoveAction}
          @click=${this.clickAction}>
          <tbody>
            ${this.renderRows(rows)}
          </tbody>
        </table>
      </div>
    `;
  }
  renderRows(rows: LogRow[]) {
    return rows.map(
      row => html`
        <tr>
          <td class="td1 text-lg text-left">
            <span class="text-sm">${row.moveNumber}</span>
          </td>
          ${row.cells.map(
            cell => html`
              <td
                id=${cell.index.toString()}
                class="td text-center text-lg ${cell.isMarked ? 'mark' : ''}">
                ${cell.san}
              </td>
            `
          )}
        </tr>
      `
    );
  }
}

import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { MobxLitElement } from '@adobe/lit-mobx';
import {
  editService,
  renderingService,
  playService,
  analyzerService,
  messageService,
  mediaService,
  dashboardService,
  historyService,
  configService,
} from '../../core/service/index.service.ts';
import { TW_CSS, MD_ICONS } from './css.ts';
import { css } from 'lit-element';
import { wcInit } from './wc-init.ts';

@customElement('cb-app')
export class App extends MobxLitElement {
  static {
    wcInit();
  }
  static styles = [
    css`
      :root {
        --md-outlined-button-container-shape: 0px;
        --md-outlined-button-label-text-font: system-ui;
        --md-sys-color-primary: #1d3f3f;
        --md-sys-color-outline: #502121;
      }
      .main {
        border-width: 0;
        background-color: var(--background-color);
        opacity: 1;
        overflow: hidden;
      }
      .header {
        height: 32px;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 0 8px;
        flex-shrink: 0;
      }
      .config {
        width: 900px;
        height: 600px;
      }
      .board-area {
        display: flex;
        flex-direction: row;
        flex-shrink: 0;
      }
      .down {
        display: flex;
        flex-direction: column;
        flex-shrink: 0;
      }
      .down.vertical {
        flex: 1;
        min-width: 0;
        align-items: center;
      }
      .panel {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        text-align: center;
      }
      .link {
        color: var(--link-color);
        white-space: nowrap;
      }
      cb\-cp {
        width: 24px;
        flex-shrink: 0;
      }
      cb\-board {
      }
      md\-text\-button {
        height: 32px;
        margin: 0;
        padding: 0;
      }
    `,
    TW_CSS,
  ];

  private cycleScreen = (event: MouseEvent) => {
    event.preventDefault();
    renderingService.cycleScreenAction();
  };

  render() {
    const size = renderingService.getSize();
    const isVertical = renderingService.isVertical;
    const isSimulatedFrame =
      renderingService.canCycleScreen && renderingService.screenMode !== 'full';
    const style = `width: ${size.width}px; height: ${size.height}px;${
      isSimulatedFrame ? ' outline: 2px solid rgba(100, 116, 139, 0.7);' : ''
    }`;
    const boardAreaStyle = `height: ${renderingService.cpHeight}px;`;

    const boardColumn = html`
      <div class="down ${isVertical ? 'vertical' : ''}">
        <cb-playerinfobar class="m-0 p-0" .isTop=${true} .play=${playService}></cb-playerinfobar>
        <cb-board
          class="m-0 p-0"
          .edit=${editService}
          .rendering=${renderingService}
          .config=${configService}></cb-board>
        <cb-playerinfobar class="m-0 p-0" .isTop=${false} .play=${playService}></cb-playerinfobar>
      </div>
    `;

    const sidePanel = html`
      <div class="panel">
        <h3 class="header text-lg flex flex-row m-0 p-0">
          <md-text-button @click=${messageService.aboutAction} class="text-xl">
            <span class="link">ChessBuddy ${messageService.getVersion()}</span>
          </md-text-button>
          <md-text-button @click=${mediaService.playAllAction}>
            <span class="link material-symbols-outlined">refresh</span>
          </md-text-button>
          <a class="link" href="index.html">wc</a>
          ${
            renderingService.canCycleScreen
              ? html`<a class="link" href="#screen" @click=${this.cycleScreen}
                  >${renderingService.screenMode}</a
                >`
              : ''
          }
        </h3>
        <cb-panel .edit=${editService} .dashboard=${dashboardService} .history=${historyService}>
          <cb-feninfo slot="top" .play=${playService}></cb-feninfo>
          <cb-panel-log slot="log" .play=${playService} .history=${historyService}> </cb-panel-log>
          <cb-panel-hist slot="hist" .history=${historyService}> </cb-panel-hist>
          <cb-panel-edit slot="edit" .edit=${editService}> </cb-panel-edit>
        </cb-panel>
      </div>
    `;

    return html`
      ${MD_ICONS}
      <div class="main flex m-0 p-0 ${isVertical ? 'flex-col' : 'flex-row'}" style=${style}>
        ${
          isVertical
            ? html`
                <div class="board-area" style=${boardAreaStyle}>
                  <cb-cp .analyzer=${analyzerService} .rendering=${renderingService}></cb-cp>
                  ${boardColumn}
                </div>
              `
            : html`
                <cb-cp .analyzer=${analyzerService} .rendering=${renderingService}></cb-cp>
                ${boardColumn}
              `
        }
        ${sidePanel}
        <cb-message-dialog .message=${messageService}></cb-message-dialog>
        <cb-dialog-mp4 .mp4=${mediaService}></cb-dialog-mp4>
      </div>
      <cb-config-dialog class="config" .config=${configService}>
        <cb-config-game slot="0" .config=${configService}></cb-config-game>
        <cb-config-display slot="1"></cb-config-display>
        <cb-config-human slot="2" .config=${configService}></cb-config-human>
        <cb-config-bot slot="3" .config=${configService}></cb-config-bot>
        <cb-config-clock slot="4" .config=${configService}></cb-config-clock>
        <cb-config-bluetooth slot="5" .config=${configService}></cb-config-bluetooth>
      </cb-config-dialog>
    `;
  }
}

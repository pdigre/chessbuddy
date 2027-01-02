import { MobxLitElement } from '@adobe/lit-mobx';
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import {
  DashboardService,
  type HistoryButtonState,
  type PlayButtonState,
} from '../../core/service/dashboard.service';
import { EditService } from '../../core/service/edit.service';
import { HistoryService } from '../../core/service/history.service';
import { configService, playService } from '../../core/service/index.service';
import { TW_CSS, MD_ICONS } from './css';
import { css } from 'lit-element';

const PLAY_ICONS: Record<PlayButtonState, string> = {
  undo: 'undo',
  play: 'play_arrow',
  pause: 'pause',
};

const HISTORY_ICONS: Record<HistoryButtonState, string> = {
  load: 'input',
  edit: 'edit',
  open: 'folder_open',
  history: 'history',
};

@customElement('cb-panel')
export class Panel extends MobxLitElement {
  edit!: EditService;
  dashboard!: DashboardService;
  history!: HistoryService;

  static styles = [
    css`
      :host {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }
      .hidden {
        display: none;
      }
      .panel-body {
        flex: 1;
        min-height: 0;
        overflow: auto;
      }
      md\-primary-tab {
        --menu-color: color-mix(in oklch, transparent, var(--menu-fg-color) 95%);
        --_container-color: color-mix(in oklch, transparent, var(--menu-bg-color) 80%);
        --_label-text-color: var(--menu-color);
        --_active-label-text-color: var(--menu-color);
        --_active-hover-label-text-color: var(--menu-color);
        --_hover-label-text-color: var(--menu-color);
      }
    `,
    TW_CSS,
  ];

  render() {
    const { activePage, playButtonState, historyButtonState } = this.dashboard.getPanelState();
    const button1 = PLAY_ICONS[playButtonState];
    const button2 = HISTORY_ICONS[historyButtonState];
    const show = (name: string) => (activePage === name ? '' : 'hidden');
    return html`
      ${MD_ICONS}
      <md-tabs color="primary" aria-label="outlined primary button group" class="w-full">
        <md-primary-tab @click=${playService.playButtonAction}>
          <span class="text-3xl material-symbols-outlined">${button1}</span>
        </md-primary-tab>
        <md-primary-tab @click=${this.dashboard.toggleHistoryAction}>
          <span class="text-3xl material-symbols-outlined">${button2}</span>
        </md-primary-tab>
        <md-primary-tab @click=${configService.openConfigAction}>
          <span class="text-3xl material-symbols-outlined">settings</span>
        </md-primary-tab>
      </md-tabs>
      <div><slot name="top"></slot></div>
      <div class="panel-body ${show('log')}"><slot name="log"></slot></div>
      <div class="panel-body ${show('hist')}"><slot name="hist"></slot></div>
      <div class="panel-body ${show('edit')}"><slot name="edit"></slot></div>
    `;
  }
}

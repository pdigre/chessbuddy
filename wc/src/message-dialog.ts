import { MobxLitElement } from '@adobe/lit-mobx';
import { html } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import {
  type MessageButton,
  type MessageContent,
  type MessageIcon,
  MessageService,
} from '../../core/service/message.service';
import { TW_CSS, MD_ICONS } from './css';
import { css, type TemplateResult } from 'lit-element';
import { SVG_DRAW, SVG_KING } from './svg';

function renderIcon(icon?: MessageIcon) {
  switch (icon) {
    case 'check':
      return html`<span class="material-symbols-outlined">check</span>`;
    case 'cancel':
      return html`<span class="material-symbols-outlined">cancel</span>`;
    case 'queen':
      return html`<span class="material-symbols-outlined">chess_queen</span>`;
    case 'rook':
      return html`<span class="material-symbols-outlined">chess_rook</span>`;
    case 'knight':
      return html`<span class="material-symbols-outlined">chess_knight</span>`;
    case 'bishop':
      return html`<span class="material-symbols-outlined">chess_bishop</span>`;
    case 'king-white':
    case 'king-black':
      return SVG_KING;
    case 'draw':
      return SVG_DRAW;
    default:
      return '';
  }
}

function renderContent(content: MessageContent) {
  switch (content.kind) {
    case 'about':
      return html`<div>
        ${content.description}
        <ul>
          ${content.links.map(
            link => html`
              <li>
                <a href=${link.href} target="_blank" rel="noopener">${link.label}</a>
              </li>
            `
          )}
        </ul>
      </div>`;
    case 'end':
      return html`<div class="text-3xl">
        ${content.heading}
        <img src=${content.imageSrc} alt=${content.heading} />
      </div>`;
    case 'text':
      return html`${content.text}`;
  }
}

@customElement('cb-message-dialog')
export class MessageDialog extends MobxLitElement {
  @property({ attribute: false })
  public message!: MessageService;

  static styles = [
    css`
      .w svg {
        color: white;
      }
      .b svg {
        color: black;
      }
    `,
    TW_CSS,
  ];

  public render(): TemplateResult {
    const active = this.message.activeMessage;
    return html`
      ${MD_ICONS}
      <md-dialog
        id="message-dialog"
        type="alert"
        aria-labelledby="message"
        .open=${this.message.show && active !== null}
        @cancel=${this.message.closeAction}
        class="text-center text-lg">
        <div slot="headline">${active?.title ?? ''}</div>
        <form slot="content" id="form-id" method="dialog">
          ${active ? renderContent(active.content) : ''}
        </form>
        <div slot="actions">${active?.buttons.map(btn => this.renderButton(btn))}</div>
      </md-dialog>
    `;
  }

  private renderButton(btn: MessageButton) {
    const onClick = () => this.message.respondAction(btn.name);
    const icon = renderIcon(btn.icon);
    switch (btn.variant ?? 'filled') {
      case 'text':
        return html`<md-text-button class=${btn.name} form="form-id" @click=${onClick}
          >${icon}${btn.label}</md-text-button
        >`;
      case 'tonal':
        return html`<md-filled-tonal-button class=${btn.name} form="form-id" @click=${onClick}
          >${icon}${btn.label}</md-filled-tonal-button
        >`;
      case 'outlined':
        return html`<md-outlined-button class=${btn.name} form="form-id" @click=${onClick}
          >${icon}${btn.label}</md-outlined-button
        >`;
      default:
        return html`<md-filled-button class=${btn.name} form="form-id" @click=${onClick}
          >${icon}${btn.label}</md-filled-button
        >`;
    }
  }
}

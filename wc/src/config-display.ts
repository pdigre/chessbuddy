import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { MobxLitElement } from '@adobe/lit-mobx';
import { TW_CSS } from './css.ts';
import { css } from 'lit-element';
import { configService, renderingService } from '../../core/service/index.service.ts';

@customElement('cb-config-display')
export class ConfigDisplay extends MobxLitElement {
  static styles = [
    css`
      form {
        width: 800px;
        height: 400px;
        text-align: left;
        display: flex;
        flex-direction: column;
      }
    `,
    TW_CSS,
  ];
  render() {
    return html`
      <form name="Display" method="dialog">
        ${configService
          .getDisplayToggles()
          .map(
            toggle => html`
              <cb-config-boolean
                .item=${toggle.item}
                id=${toggle.id}
                label=${toggle.label}></cb-config-boolean>
            `
          )}
        <cb-config-button
          .onClick=${renderingService.rotateAction}
          label="Rotate chessboard"
          icon="rotate_right"
          type="tonal"></cb-config-button>
      </form>
    `;
  }
}

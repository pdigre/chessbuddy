import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { MobxLitElement } from '@adobe/lit-mobx';
import { CONFIG_TABS, ConfigService } from '../../core/service/config.service';
import { TW_CSS, MD_ICONS } from './css';
import { css, type LitElement } from 'lit-element';

@customElement('cb-config-dialog')
export class ConfigDialog extends MobxLitElement {
  config!: ConfigService;

  static styles = [
    css`
      md\-dialog {
        width: min(800px, 95vw);
        min-width: 0;
        max-width: 95vw;
        min-height: min(600px, 85vh);
        --md-dialog-container-color: var(--background-color);
      }
      md\-tabs {
        min-height: 90px;
        max-width: 100%;
        overflow-x: auto;
      }

      md\-primary-tab {
        --menu-color: color-mix(in oklch, transparent, var(--menu-fg-color) 90%);
        --_container-color: color-mix(in oklch, transparent, var(--menu-bg-color) 80%);
        --_label-text-color: var(--menu-color);
        --_active-label-text-color: var(--menu-color);
        --_active-hover-label-text-color: var(--menu-color);
        --_hover-label-text-color: var(--menu-color);
        min-height: 90px;
      }
      .icon {
        font-size: 30px;
        color: color-mix(in oklch, transparent, var(--menu-fg-color) 90%);
      }
      .label {
        line-height: 20px;
        color: color-mix(in oklch, transparent, var(--menu-fg-color) 90%);
      }
      .hidden {
        display: none;
      }
    `,
    TW_CSS,
  ];

  render() {
    const showConfig = this.config.showConfig;

    const choose = (event: MouseEvent) => {
      event.preventDefault();
      const target = event?.currentTarget as HTMLElement | null;
      if (target) {
        const num = target.id;
        this.config.switchTabAction(+num);
        const slot = this.shadowRoot?.querySelector('slot') as HTMLSlotElement | null;
        slot?.assignedElements().forEach(tab => {
          (tab as Partial<LitElement>).requestUpdate?.();
        });
      }
    };

    return html`
      ${MD_ICONS}
      <md-dialog
        class="main"
        aria-labelledby="simple-dialog-title"
        .open=${showConfig}
        @close=${this.config.closeConfigAction}>
        <div slot="content">
          <md-tabs class="text-lg text-center" aria-label="Content to view">
            ${CONFIG_TABS.map(
              tab => html`
                <md-primary-tab
                  id=${tab.id}
                  @click=${choose}
                  .active=${tab.id === this.config.showTab}>
                  <md-icon slot="icon">
                    <span class="icon material-symbols-outlined">${tab.icon}</span>
                  </md-icon>
                  <span class="label">${tab.label}</span>
                </md-primary-tab>
              `
            )}
          </md-tabs>
          <slot name="${this.config.showTab}"></slot>
        </div>
      </md-dialog>
    `;
  }
}

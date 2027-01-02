import { MobxLitElement } from '@adobe/lit-mobx';
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { ConfigService, ListType } from '../../core/service/config.service';
import { connectService, historyService } from '../../core/service/index.service';
import { Human } from '../../core/model/human';
import { TW_CSS } from './css.ts';
import { LIST_CSS } from './config-lists.ts';

@customElement('cb-config-human')
export class ConfigHuman extends MobxLitElement {
  config!: ConfigService;

  static styles = [LIST_CSS, TW_CSS];

  render() {
    const {
      type,
      items,
      item,
      cursor,
      hasSelect,
      show,
      onSelect,
      onSave,
      onAdd,
      onEdit,
      onDelete,
    } = this.config.getListLogic(ListType.Human);

    const canSync = hasSelect && connectService.canConnect(item as Human);

    const downloadPlayerAction = (event: Event) => {
      event.preventDefault();
      historyService.exportPlayerFile(item.getName());
    };

    const uploadPlayerAction = (event: Event) => {
      event.preventDefault();
      const input = this.shadowRoot?.querySelector('#upload-input') as HTMLInputElement | null;
      input?.click();
    };
    const connectPlayerAction = (event: Event) => {
      event.preventDefault();
      connectService.connectAction(item as Human);
    };
    const onUpload = (e: Event) => {
      const input = e.currentTarget as HTMLInputElement | null;
      historyService.uploadFilesHistory(input?.files ?? null);
    };

    return html`
      <table class="w-full">
        <tr>
          <td>
            <cb-config-list
              .onSelect=${onSelect}
              .cursor=${cursor}
              .items=${items}></cb-config-list>
          </td>
        </tr>
        <tr>
          <td>
            <input
              id="upload-input"
              type="file"
              class="hidden"
              ?multiple=${false}
              accept=".txt,text/plain"
              @change=${onUpload} />
          </td>
        </tr>
        <tr>
          <td>
            <cb-config-button
              .onClick=${onAdd}
              label="Add"
              icon="add"
              type="filled"></cb-config-button>
            <cb-config-button
              .onClick=${onEdit}
              label="Edit"
              icon="edit"
              .disabled=${!hasSelect}
              type="tonal"></cb-config-button>
            <cb-config-button
              .onClick=${onDelete}
              label="Delete"
              icon="delete"
              .disabled=${!hasSelect}
              type="tonal"></cb-config-button>
          </td>
        </tr>
        <tr>
          <td>
            <cb-config-button
              .onClick=${downloadPlayerAction}
              label="Download"
              icon="download"
              .disabled=${!hasSelect}></cb-config-button>
            <cb-config-button
              .onClick=${uploadPlayerAction}
              label="Upload"
              icon="upload"
              .disabled=${!hasSelect}></cb-config-button>
            <cb-config-button
              .onClick=${connectPlayerAction}
              label=${connectService.connectLabel}
              icon="online_prediction"
              .disabled=${!canSync}></cb-config-button>
          </td>
        </tr>
      </table>
      <cb-config-popup .show=${show} .type=${type} .onSave=${onSave}>
        <form name="human" class="[&>button]:mx-2 [&>div]:mx-2 mt-3" method="dialog">
          <cb-config-text .item=${item} label="Name" id="name"></cb-config-text>
          <cb-config-text .item=${item} label="Email" id="email"></cb-config-text>
        </form>
      </cb-config-popup>
    `;
  }
}

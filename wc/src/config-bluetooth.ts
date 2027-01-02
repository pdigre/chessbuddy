import { MobxLitElement } from '@adobe/lit-mobx';
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { ConfigService } from '../../core/service/config.service';
import { TW_CSS } from './css.ts';
import { bluetoothService } from '../../core/service/index.service.ts';

@customElement('cb-config-bluetooth')
export class ConfigBluetooth extends MobxLitElement {
  config!: ConfigService;

  static styles = [TW_CSS];

  render() {
    const item = this.config.bt;
    const drivers = bluetoothService.getDrivers().map(d => d.name);

    return html`
      <table class="w-full">
        <tr>
          <td>
            <cb-config-select
              label="Ble Driver"
              id="driver"
              .choices=${drivers}
              .item=${item}></cb-config-select>
          </td>
        </tr>
        <tr>
          <td>
            <cb-config-text label="Slide Delay (ms)" id="slideDelay" .item=${item}></cb-config-text>
          </td>
        </tr>
        <tr>
          <td>
            <cb-config-button
              .onClick=${bluetoothService.connect}
              label="Connect"
              icon="bluetooth"
              type="filled"></cb-config-button>
            <cb-config-button
              .onClick=${bluetoothService.hardReset}
              label="Hard Reset"
              icon="bluetooth"
              type="tonal"></cb-config-button>
            <cb-config-button
              .onClick=${bluetoothService.copyBoard}
              label="Copy Board"
              icon="bluetooth"></cb-config-button>
          </td>
        </tr>
      </table>
    `;
  }
}

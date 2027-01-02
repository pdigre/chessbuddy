import { ChangeDetectionStrategy, Component } from '@angular/core';
import { bluetoothService, configService } from '../../core/service/index.service';
import {
  ConfigButtonComponent,
  ConfigSelectComponent,
  ConfigTextComponent,
} from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-bluetooth',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfigButtonComponent, ConfigSelectComponent, ConfigTextComponent],
  template: `
    <div class="w-[800px] max-w-full h-[400px] flex flex-col p-4 text-left">
      <div>
        <app-config-select
          label="Ble Driver"
          propId="driver"
          [choices]="vm().drivers"
          [item]="vm().item" />
      </div>
      <div class="mt-2">
        <app-config-text [item]="vm().item" label="Slide Delay (ms)" propId="slideDelay" />
      </div>
      <div class="mt-4 flex flex-wrap">
        <app-config-button label="Connect" icon="bluetooth_connected" (clicked)="onConnect()" />
        <app-config-button
          label="Hard Reset"
          icon="bluetooth_connected"
          [outline]="true"
          (clicked)="onHardReset()" />
        <app-config-button
          label="Copy Board"
          icon="bluetooth_connected"
          [outline]="true"
          (clicked)="onCopyBoard()" />
      </div>
    </div>
  `,
})
export class ConfigBluetoothComponent {
  readonly vm = mobxSignal(() => ({
    item: configService.bt,
    drivers: bluetoothService.getDriverNames(),
  }));

  onConnect(): void {
    bluetoothService.connect();
  }

  onHardReset(): void {
    bluetoothService.hardReset();
  }

  onCopyBoard(): void {
    bluetoothService.copyBoard();
  }
}

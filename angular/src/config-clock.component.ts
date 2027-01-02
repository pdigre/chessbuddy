import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ListType } from '../../core/service/config.service';
import { configService } from '../../core/service/index.service';
import {
  ConfigListButtonsComponent,
  ConfigListTableComponent,
  ConfigPopupComponent,
} from './config-lists.component';
import { ConfigTextComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-clock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ConfigListTableComponent,
    ConfigListButtonsComponent,
    ConfigPopupComponent,
    ConfigTextComponent,
  ],
  template: `
    <div class="w-[800px] max-w-full h-[400px] flex flex-col p-4 text-left">
      <app-config-list-table
        [items]="vm().items"
        [cursor]="vm().cursor"
        [onSelect]="vm().onSelect" />
      <app-config-list-buttons [type]="listType" />
      <app-config-popup [type]="listType" [show]="vm().show" [onSave]="vm().onSave">
        <p class="mb-2">(from move)+(plus minutes)/(seconds each move) comma separated</p>
        @if (vm().item) {
          <div class="mt-3 flex flex-wrap">
            <app-config-text [item]="vm().item" label="Clock name" propId="name" />
            <app-config-text [item]="vm().item" label="Timings" propId="time" />
          </div>
        }
      </app-config-popup>
    </div>
  `,
})
export class ConfigClockComponent {
  readonly listType = ListType.Clock;

  readonly vm = mobxSignal(() => configService.getListLogic(ListType.Clock));
}

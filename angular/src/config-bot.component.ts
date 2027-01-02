import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ListType } from '../../core/service/config.service';
import { configService } from '../../core/service/index.service';
import {
  ConfigListButtonsComponent,
  ConfigListTableComponent,
  ConfigPopupComponent,
} from './config-lists.component';
import { ConfigSelectComponent, ConfigTextComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-bot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ConfigListTableComponent,
    ConfigListButtonsComponent,
    ConfigPopupComponent,
    ConfigTextComponent,
    ConfigSelectComponent,
  ],
  template: `
    <div class="w-[800px] max-w-full h-[400px] flex flex-col p-4 text-left">
      <app-config-list-table
        [items]="vm().items"
        [cursor]="vm().cursor"
        [onSelect]="vm().onSelect" />
      <app-config-list-buttons [type]="listType" />
      <app-config-popup [type]="listType" [show]="vm().show" [onSave]="vm().onSave">
        @if (vm().item) {
          <div class="mt-3 flex flex-col">
            <div class="flex flex-wrap">
              <app-config-text [item]="vm().item" label="Name" propId="name" />
              <app-config-select
                [item]="vm().item"
                label="Chess Engine"
                [choices]="vm().engineNames"
                propId="engine" />
            </div>
            <app-config-text [item]="vm().item" label="Skill level" propId="skill" />
            <app-config-text [item]="vm().item" label="Time (sec)" propId="time" />
            <app-config-text [item]="vm().item" label="Depth (..not time)" propId="depth" />
          </div>
        }
      </app-config-popup>
    </div>
  `,
})
export class ConfigBotComponent {
  readonly listType = ListType.Bot;

  readonly vm = mobxSignal(() => ({
    ...configService.getListLogic(ListType.Bot),
    engineNames: configService.engineNames,
  }));
}

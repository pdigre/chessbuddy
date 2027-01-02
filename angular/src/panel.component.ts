import { ChangeDetectionStrategy, Component } from '@angular/core';
import { dashboardService } from '../../core/service/index.service';
import { mobxSignal } from './mobx-signal';
import { PanelEditComponent } from './panel-edit.component';
import { PanelHistComponent } from './panel-hist.component';
import { PanelLogComponent } from './panel-log.component';

@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PanelEditComponent, PanelHistComponent, PanelLogComponent],
  host: { class: 'block w-full h-full' },
  template: `
    @switch (activePage()) {
      @case ('edit') {
        <app-panel-edit />
      }
      @case ('hist') {
        <app-panel-hist />
      }
      @default {
        <app-panel-log />
      }
    }
  `,
})
export class PanelComponent {
  readonly activePage = mobxSignal(() => dashboardService.activePage);
}

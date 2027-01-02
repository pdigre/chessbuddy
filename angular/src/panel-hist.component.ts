import { ChangeDetectionStrategy, Component } from '@angular/core';
import { historyService } from '../../core/service/index.service';
import { GridWidgetComponent } from './grid-widget.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-panel-hist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GridWidgetComponent],
  host: { class: 'block w-full h-full' },
  template: `
    <app-grid-widget [scroll]="vm().shouldAutoScroll">
      @for (row of vm().games; track $index) {
        <tr
          class="cursor-pointer dark:text-white"
          [class.bg-green-300]="$index === vm().markHist"
          [class.dark:bg-green-700]="$index === vm().markHist"
          (click)="onRowClick($index)">
          <td class="p-[3px] text-center text-lg">{{ row.time }}</td>
          <td class="p-[3px] text-center text-lg">{{ row.c1 }}</td>
          <td class="p-[3px] text-center text-lg">{{ row.c2 }}</td>
          <td class="p-[3px] text-center text-lg">{{ row.win }}</td>
        </tr>
      }
    </app-grid-widget>
  `,
})
export class PanelHistComponent {
  readonly vm = mobxSignal(() => ({
    games: historyService.getGames(),
    markHist: historyService.markHist,
    shouldAutoScroll: historyService.shouldAutoScroll,
  }));

  onRowClick(index: number): void {
    historyService.toggleMarkHistAction(index);
  }
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { dashboardService, historyService, playService } from '../../core/service/index.service';
import { GridWidgetComponent } from './grid-widget.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-panel-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GridWidgetComponent],
  host: { class: 'block w-full h-full' },
  template: `
    <app-grid-widget [scroll]="vm().shouldAutoScroll">
      @for (row of vm().rows; track row.moveNumber) {
        <tr class="dark:text-white">
          <td class="w-5 p-[2px] text-left text-lg">
            <span class="text-red-900 text-sm dark:text-red-200">{{ row.moveNumber }}</span>
          </td>
          @for (cell of row.cells; track cell.index) {
            <td
              class="p-[2px] text-center text-lg cursor-pointer dark:text-white"
              [class.bg-green-300]="cell.isMarked"
              [class.dark:bg-green-700]="cell.isMarked"
              (click)="onCellClick(cell.index)">
              {{ cell.san }}
            </td>
          }
        </tr>
      }
    </app-grid-widget>
  `,
})
export class PanelLogComponent {
  readonly vm = mobxSignal(() => ({
    rows: historyService.getLogViewRows(),
    shouldAutoScroll: dashboardService.shouldAutoScrollLog,
  }));

  onCellClick(index: number): void {
    playService.toggleLogMarkAction(index);
  }
}

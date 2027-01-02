import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import type { HistoryButtonState, PlayButtonState } from '../../core/service/dashboard.service';
import { configService, dashboardService, playService } from '../../core/service/index.service';
import { mobxSignal } from './mobx-signal';

const PLAY_ICONS: Record<PlayButtonState, string> = {
  undo: 'undo',
  play: 'play_arrow',
  pause: 'pause',
};

const HISTORY_ICONS: Record<HistoryButtonState, string> = {
  load: 'input',
  edit: 'edit',
  open: 'folder_open',
  history: 'history',
};

@Component({
  selector: 'app-panel-buttonbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="flex w-full gap-0.5">
      <button
        mat-flat-button
        type="button"
        class="!h-14 flex-1 !rounded-none !bg-green-900 !text-white"
        (click)="onPlay()">
        <mat-icon class="!text-3xl !w-8 !h-8">{{ playIcon() }}</mat-icon>
      </button>
      <button
        mat-flat-button
        type="button"
        class="!h-14 flex-1 !rounded-none !bg-green-900 !text-white"
        (click)="onHistory()">
        <mat-icon class="!text-3xl !w-8 !h-8">{{ historyIcon() }}</mat-icon>
      </button>
      <button
        mat-flat-button
        type="button"
        class="!h-14 flex-1 !rounded-none !bg-green-900 !text-white"
        (click)="onSettings()">
        <mat-icon class="!text-3xl !w-8 !h-8">settings</mat-icon>
      </button>
    </div>
  `,
})
export class PanelButtonbarComponent {
  readonly panelState = mobxSignal(() => dashboardService.getPanelState());
  readonly playIcon = mobxSignal(() => PLAY_ICONS[dashboardService.playButtonState]);
  readonly historyIcon = mobxSignal(() => HISTORY_ICONS[dashboardService.historyButtonState]);

  onPlay(): void {
    playService.playButtonAction();
  }

  onHistory(): void {
    dashboardService.toggleHistoryAction();
  }

  onSettings(): void {
    configService.openConfigAction();
  }
}

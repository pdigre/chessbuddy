import { ChangeDetectionStrategy, Component, effect } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { mediaService, messageService, renderingService } from '../../core/service/index.service';
import { CpComponent, FenInfoComponent, PlayerInfoBarComponent } from './app-widgets.component';
import { BoardComponent } from './board.component';
import { ConfigDialogComponent } from './config-dialog.component';
import { MessageDialogComponent } from './message-dialog.component';
import { mobxSignal } from './mobx-signal';
import { Mp4DialogComponent } from './mp4-dialog.component';
import { PanelButtonbarComponent } from './panel-buttonbar.component';
import { PanelComponent } from './panel.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatIconModule,
    CpComponent,
    FenInfoComponent,
    PlayerInfoBarComponent,
    BoardComponent,
    PanelButtonbarComponent,
    PanelComponent,
    MessageDialogComponent,
    Mp4DialogComponent,
    ConfigDialogComponent,
  ],
  template: `
    <div [class.dark]="vm().darkTheme" [class.light]="!vm().darkTheme">
      <div
        class="bg-green-100 dark:bg-green-900 border-0 flex m-0 p-0 overflow-hidden"
        [class.flex-col]="vm().isVertical"
        [class.flex-row]="!vm().isVertical"
        [style.width.px]="vm().width"
        [style.height.px]="vm().height"
        [style.outline]="vm().isSimulatedFrame ? '2px solid rgba(100, 116, 139, 0.7)' : null">
        @if (vm().isVertical) {
          <div class="flex flex-row shrink-0" [style.height.px]="vm().cpHeight">
            <app-cp />
            <div class="flex flex-col flex-1 min-w-0 items-center">
              <app-player-info-bar [isTop]="true" />
              <app-board />
              <app-player-info-bar [isTop]="false" />
            </div>
          </div>
        } @else {
          <app-cp />
          <div class="flex flex-col shrink-0">
            <app-player-info-bar [isTop]="true" />
            <app-board />
            <app-player-info-bar [isTop]="false" />
          </div>
        }

        <div class="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden text-center">
          <h3
            class="h-8 text-lg dark:text-white flex flex-row items-center justify-center gap-3 px-2 shrink-0 m-0">
            <span class="cursor-pointer text-xl whitespace-nowrap" (click)="onAbout()">
              ChessBuddy {{ version }}
            </span>
            <mat-icon class="cursor-pointer !text-lg !w-5 !h-5 shrink-0" (click)="onPlayAll()">
              refresh
            </mat-icon>
            <a href="index.html" class="underline">angular</a>
            @if (vm().canCycleScreen) {
              <a href="#screen" class="cursor-pointer underline" (click)="onCycleScreen($event)">
                {{ vm().screenMode }}
              </a>
            }
          </h3>
          <div class="shrink-0">
            <app-panel-buttonbar />
          </div>
          <div class="shrink-0">
            <app-fen-info />
          </div>
          <div class="flex-1 min-h-0 overflow-auto">
            <app-panel />
          </div>
        </div>
      </div>

      <app-message-dialog />
      <app-mp4-dialog />
      <app-config-dialog />
    </div>
  `,
})
export class AppComponent {
  readonly version = messageService.getVersion();

  readonly vm = mobxSignal(() => {
    const { width, height } = renderingService.getSize();
    return {
      width,
      height,
      cpHeight: renderingService.cpHeight,
      darkTheme: renderingService.darkTheme,
      isVertical: renderingService.isVertical,
      canCycleScreen: renderingService.canCycleScreen,
      screenMode: renderingService.screenMode,
      isSimulatedFrame: renderingService.isSimulatedFrame,
    };
  });

  constructor() {
    effect(() => {
      document.documentElement.classList.toggle('dark', this.vm().darkTheme);
    });
  }

  onAbout(): void {
    messageService.aboutAction();
  }

  onPlayAll(): void {
    mediaService.playAllAction();
  }

  onCycleScreen(event: MouseEvent): void {
    event.preventDefault();
    renderingService.cycleScreenAction();
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { CONFIG_TABS, type ConfigTabKey } from '../../core/service/config.service';
import { configService } from '../../core/service/index.service';
import { ConfigBluetoothComponent } from './config-bluetooth.component';
import { ConfigBotComponent } from './config-bot.component';
import { ConfigClockComponent } from './config-clock.component';
import { ConfigDisplayComponent } from './config-display.component';
import { ConfigGameComponent } from './config-game.component';
import { ConfigHumanComponent } from './config-human.component';
import { mobxSignal } from './mobx-signal';

const TAB_ICONS: Record<ConfigTabKey, string> = {
  game: 'sports_esports',
  display: 'monitor',
  human: 'people',
  bot: 'smart_toy',
  clock: 'av_timer',
  bluetooth: 'bluetooth',
};

@Component({
  selector: 'app-config-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatDialogModule,
    MatTabsModule,
    MatIconModule,
    ConfigGameComponent,
    ConfigDisplayComponent,
    ConfigHumanComponent,
    ConfigBotComponent,
    ConfigClockComponent,
    ConfigBluetoothComponent,
  ],
  template: `
    <ng-template #configTpl>
      <div class="bg-green-100 dark:bg-green-900 dark:text-white text-center">
        <mat-tab-group [selectedIndex]="vm().showTab" (selectedIndexChange)="onTabChange($event)">
          @for (tab of tabs; track tab.key) {
            <mat-tab>
              <ng-template mat-tab-label>
                <mat-icon class="mr-2">{{ tabIcons[tab.key] }}</mat-icon>
                <span class="text-lg">{{ tab.label }}</span>
              </ng-template>
              @switch (tab.key) {
                @case ('game') {
                  <app-config-game />
                }
                @case ('display') {
                  <app-config-display />
                }
                @case ('human') {
                  <app-config-human />
                }
                @case ('bot') {
                  <app-config-bot />
                }
                @case ('clock') {
                  <app-config-clock />
                }
                @case ('bluetooth') {
                  <app-config-bluetooth />
                }
              }
            </mat-tab>
          }
        </mat-tab-group>
      </div>
    </ng-template>
  `,
})
export class ConfigDialogComponent {
  readonly tabs = CONFIG_TABS;
  readonly tabIcons = TAB_ICONS;

  private readonly dialog = inject(MatDialog);
  private readonly configTpl = viewChild.required<TemplateRef<unknown>>('configTpl');
  private dialogRef: MatDialogRef<unknown> | null = null;

  readonly vm = mobxSignal(() => ({
    showConfig: configService.showConfig,
    showTab: configService.showTab,
  }));

  constructor() {
    effect(() => {
      const open = this.vm().showConfig;
      if (open && !this.dialogRef) {
        const ref = this.dialog.open(this.configTpl(), {
          maxWidth: '95vw',
          panelClass: 'cb-dialog-panel',
          autoFocus: false,
        });
        this.dialogRef = ref;
        ref.afterClosed().subscribe(() => {
          if (this.dialogRef === ref) {
            this.dialogRef = null;
            configService.closeConfigAction();
          }
        });
      } else if (!open && this.dialogRef) {
        const ref = this.dialogRef;
        this.dialogRef = null;
        ref.close();
      }
    });
  }

  onTabChange(index: number): void {
    configService.switchTabAction(index);
  }
}

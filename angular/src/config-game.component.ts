import { ChangeDetectionStrategy, Component } from '@angular/core';
import { configService, playService } from '../../core/service/index.service';
import { ConfigButtonComponent, ConfigSelectComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-game',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfigButtonComponent, ConfigSelectComponent],
  template: `
    <div class="w-[800px] max-w-full h-[400px] flex flex-col p-4 text-left">
      <div class="flex flex-wrap gap-2">
        <app-config-select
          label="White"
          propId="white"
          [choices]="vm().playerNames"
          [item]="vm().item" />
        <app-config-select
          label="Black"
          propId="black"
          [choices]="vm().playerNames"
          [item]="vm().item" />
      </div>
      <div class="mt-2">
        <app-config-select
          label="Timer setting"
          propId="clock"
          [choices]="vm().clockNames"
          [item]="vm().item" />
      </div>
      <div class="mt-4 flex flex-wrap">
        <app-config-button label="Play" icon="play_circle" [outline]="true" (clicked)="onStart()" />
        <app-config-button
          label="End game"
          icon="exit_to_app"
          [disabled]="vm().isComplete"
          (clicked)="onEnd()" />
        <app-config-button label="Reset" icon="clear" (clicked)="onReset()" />
        <app-config-button label="Edit" icon="edit" (clicked)="onEdit()" />
      </div>
    </div>
  `,
})
export class ConfigGameComponent {
  readonly vm = mobxSignal(() => ({
    playerNames: configService.playerNames,
    clockNames: configService.clockNames,
    item: configService.game,
    isComplete: playService.isComplete,
  }));

  onStart(): void {
    playService.startGameAction();
  }

  onEnd(): void {
    playService.endGameAction();
  }

  onReset(): void {
    playService.resetGameAction();
  }

  onEdit(): void {
    playService.editGameAction();
  }
}

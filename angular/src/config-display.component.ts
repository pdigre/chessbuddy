import { ChangeDetectionStrategy, Component } from '@angular/core';
import { configService, renderingService } from '../../core/service/index.service';
import { ConfigBooleanComponent, ConfigButtonComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-display',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfigBooleanComponent, ConfigButtonComponent],
  template: `
    <div class="w-[800px] max-w-full h-[400px] flex flex-col p-4 text-left">
      @for (toggle of toggles(); track toggle.id) {
        <app-config-boolean [item]="toggle.item" [propId]="toggle.id" [label]="toggle.label" />
      }
      <div class="mt-2">
        <app-config-button label="Rotate chessboard" icon="rotate_right" (clicked)="onRotate()" />
      </div>
    </div>
  `,
})
export class ConfigDisplayComponent {
  readonly toggles = mobxSignal(() => configService.getDisplayToggles());

  onRotate(): void {
    renderingService.rotateAction();
  }
}

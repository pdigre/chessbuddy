import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  analyzerService,
  clockService,
  openingsService,
  playService,
  renderingService,
} from '../../core/service/index.service';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-cp',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-6 shrink-0 h-full' },
  template: `
    @if (vm().showCP) {
      <div class="w-6 shrink-0 h-full flex flex-col">
        <div
          class="text-center"
          style="writing-mode: vertical-lr"
          [class.bg-black]="!vm().blackTop"
          [class.text-white]="!vm().blackTop"
          [class.bg-white]="vm().blackTop"
          [class.text-black]="vm().blackTop"
          [style.height]="vm().h1">
          {{ vm().txt }}
        </div>
        <div
          class="text-center"
          style="writing-mode: vertical-lr"
          [class.bg-black]="vm().blackTop"
          [class.text-white]="vm().blackTop"
          [class.bg-white]="!vm().blackTop"
          [class.text-black]="!vm().blackTop"
          [style.height]="vm().h2">
          {{ vm().txt }}
        </div>
      </div>
    } @else {
      <div class="w-6 shrink-0 h-full flex flex-col"></div>
    }
  `,
})
export class CpComponent {
  readonly vm = mobxSignal(() => ({
    showCP: renderingService.showCP,
    ...analyzerService.getCpInfo(),
  }));
}

@Component({
  selector: 'app-fen-info',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="m-0 dark:text-white">{{ openingText() }}</p>`,
})
export class FenInfoComponent {
  readonly openingText = mobxSignal(() => openingsService.sanTextLocate(playService.log));
}

@Component({
  selector: 'app-ticker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span>{{ clockText() }}</span>`,
})
export class TickerComponent {
  readonly clockText = mobxSignal(() => clockService.clockText);
}

@Component({
  selector: 'app-player-info-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TickerComponent],
  host: { class: 'block w-full' },
  template: `
    <p
      class="w-full h-[31px] text-xl dark:text-white m-0 p-1 truncate"
      [class.text-right]="vm().isTextRight">
      {{ vm().label }} &lt;
      @if (vm().showTicker) {
        <app-ticker />
      } @else {
        {{ vm().other }}
      }
      &gt;{{ vm().banner }}
    </p>
  `,
})
export class PlayerInfoBarComponent {
  readonly isTop = input.required<boolean>();
  readonly vm = mobxSignal(() => playService.getPlayerInfo(this.isTop()));
}

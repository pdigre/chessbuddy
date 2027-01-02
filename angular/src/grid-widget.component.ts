import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  viewChild,
} from '@angular/core';
import { TouchScrollController } from '../../core/service/rendering.service';

@Component({
  selector: 'app-grid-widget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full h-full' },
  template: `
    <div #scrollContainer class="m-0 p-0 w-full h-full overflow-auto">
      <table
        class="m-0 table-fixed w-full"
        (touchstart)="onTouchStart($event)"
        (touchmove)="onTouchMove($event)">
        <tbody>
          <ng-content />
          <tr #endRow></tr>
        </tbody>
      </table>
    </div>
  `,
})
export class GridWidgetComponent {
  readonly scroll = input<boolean>(false);

  private readonly scrollContainer = viewChild<ElementRef<HTMLDivElement>>('scrollContainer');
  private readonly endRow = viewChild<ElementRef<HTMLTableRowElement>>('endRow');
  private readonly touchScroll = new TouchScrollController();

  constructor() {
    effect(() => {
      if (this.scroll()) {
        this.endRow()?.nativeElement.scrollIntoView();
      }
    });
  }

  onTouchStart(event: TouchEvent): void {
    if (event.touches.length > 0) {
      this.touchScroll.onTouchStart(event.touches[0].pageY);
      event.preventDefault();
    }
  }

  onTouchMove(event: TouchEvent): void {
    if (event.touches.length > 0) {
      const top = this.touchScroll.onTouchMove(event.touches[0].pageY);
      this.scrollContainer()?.nativeElement.scroll({ top });
      event.preventDefault();
    }
  }
}

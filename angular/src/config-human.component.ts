import { ChangeDetectionStrategy, Component, ElementRef, viewChild } from '@angular/core';
import { Human } from '../../core/model/human';
import { ListType } from '../../core/service/config.service';
import { configService, connectService, historyService } from '../../core/service/index.service';
import {
  ConfigListButtonsComponent,
  ConfigListTableComponent,
  ConfigPopupComponent,
} from './config-lists.component';
import { ConfigButtonComponent, ConfigTextComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-human',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ConfigListTableComponent,
    ConfigListButtonsComponent,
    ConfigPopupComponent,
    ConfigButtonComponent,
    ConfigTextComponent,
  ],
  template: `
    <div class="w-[800px] max-w-full h-[400px] flex flex-col p-4 text-left">
      <app-config-list-table
        [items]="vm().items"
        [cursor]="vm().cursor"
        [onSelect]="vm().onSelect" />
      <input
        #uploadInput
        type="file"
        class="hidden"
        accept=".txt,text/plain"
        (change)="onFileSelected($event)" />
      <app-config-list-buttons [type]="listType">
        <app-config-button
          label="Download"
          icon="download"
          [disabled]="!vm().hasSelect"
          (clicked)="onDownload($event)" />
        <app-config-button
          label="Upload"
          icon="upload"
          [disabled]="!vm().hasSelect"
          (clicked)="onUploadClick($event)" />
        <app-config-button
          [label]="vm().connectLabel"
          icon="online_prediction"
          [disabled]="!vm().canSync"
          (clicked)="onConnect($event)" />
      </app-config-list-buttons>
      <app-config-popup [type]="listType" [show]="vm().show" [onSave]="vm().onSave">
        @if (vm().item) {
          <div class="mt-3 flex flex-wrap">
            <app-config-text [item]="vm().item" label="Name" propId="name" />
            <app-config-text [item]="vm().item" label="Email" propId="email" />
          </div>
        }
      </app-config-popup>
    </div>
  `,
})
export class ConfigHumanComponent {
  readonly listType = ListType.Human;
  private readonly uploadInput = viewChild<ElementRef<HTMLInputElement>>('uploadInput');

  readonly vm = mobxSignal(() => {
    const list = configService.getListLogic(ListType.Human);
    return {
      ...list,
      connectLabel: connectService.connectLabel,
      canSync: list.hasSelect && connectService.canConnect(list.item as Human),
    };
  });

  onDownload(event: MouseEvent): void {
    event.preventDefault();
    historyService.exportPlayerFile(this.vm().item.getName());
  }

  onUploadClick(event: MouseEvent): void {
    event.preventDefault();
    this.uploadInput()?.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    historyService.uploadFilesHistory(input.files);
  }

  onConnect(event: MouseEvent): void {
    event.preventDefault();
    connectService.connectAction(this.vm().item as Human);
  }
}

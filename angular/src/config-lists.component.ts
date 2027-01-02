import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import type { ListItem } from '../../core/model/model';
import { ListType } from '../../core/service/config.service';
import { configService } from '../../core/service/index.service';
import { ConfigButtonComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-list-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="m-1 w-full text-left text-xl dark:bg-slate-800 border-2 border-separate p-2">
      <tbody>
        @for (item of items(); track $index) {
          <tr
            class="cursor-pointer"
            [class.bg-green-300]="$index === cursor()"
            [class.dark:bg-green-700]="$index === cursor()"
            (click)="onSelect()($index.toString())">
            <td class="p-1 dark:text-white">{{ item.getName() }}</td>
            <td class="p-1 dark:text-white">{{ item.getDescription() }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class ConfigListTableComponent {
  readonly items = input.required<ListItem[]>();
  readonly cursor = input.required<number>();
  readonly onSelect = input.required<(id: string) => void>();
}

@Component({
  selector: 'app-config-list-buttons',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfigButtonComponent],
  template: `
    <div class="flex flex-wrap items-center">
      <app-config-button label="Add" icon="add" [outline]="true" (clicked)="logic().onAdd()" />
      <app-config-button
        label="Edit"
        icon="edit"
        [disabled]="!logic().hasSelect"
        (clicked)="logic().onEdit()" />
      <app-config-button
        label="Delete"
        icon="delete"
        [disabled]="!logic().hasSelect"
        (clicked)="logic().onDelete()" />
      <ng-content />
    </div>
  `,
})
export class ConfigListButtonsComponent {
  readonly type = input.required<ListType>();
  readonly logic = mobxSignal(() => configService.getListLogic(this.type()));
}

@Component({
  selector: 'app-config-popup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, ConfigButtonComponent],
  template: `
    <ng-template #popupTpl>
      <h2 mat-dialog-title class="text-center">{{ logic().popupTitle }}</h2>
      <mat-dialog-content class="text-center text-lg">
        <ng-content />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <app-config-button
          [label]="logic().saveLabel"
          [icon]="logic().saveIcon"
          (clicked)="onSave()()" />
      </mat-dialog-actions>
    </ng-template>
  `,
})
export class ConfigPopupComponent {
  readonly type = input.required<ListType>();
  readonly show = input.required<boolean>();
  readonly onSave = input.required<() => void>();

  private readonly dialog = inject(MatDialog);
  private readonly popupTpl = viewChild.required<TemplateRef<unknown>>('popupTpl');
  private dialogRef: MatDialogRef<unknown> | null = null;

  readonly logic = mobxSignal(() => configService.getListLogic(this.type()));

  constructor() {
    effect(() => {
      const open = this.show();
      if (open && !this.dialogRef) {
        const ref = this.dialog.open(this.popupTpl(), {
          panelClass: 'cb-dialog-panel',
          autoFocus: false,
        });
        this.dialogRef = ref;
        ref.afterClosed().subscribe(() => {
          if (this.dialogRef === ref) {
            this.dialogRef = null;
            this.logic().onClose();
          }
        });
      } else if (!open && this.dialogRef) {
        const ref = this.dialogRef;
        this.dialogRef = null;
        ref.close();
      }
    });
  }
}

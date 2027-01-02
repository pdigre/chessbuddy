import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { mediaService } from '../../core/service/index.service';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-mp4-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule],
  template: `
    <ng-template #mp4Tpl>
      <div class="text-center text-lg cursor-pointer" (click)="onClose()">
        <h2 mat-dialog-title>{{ vm().title }} - {{ vm().src }}</h2>
        <mat-dialog-content>
          <video id="myVideo" autoplay [attr.width]="vm().width">
            <source [src]="vm().src" type="video/mp4" />
          </video>
        </mat-dialog-content>
      </div>
    </ng-template>
  `,
})
export class Mp4DialogComponent {
  private readonly dialog = inject(MatDialog);
  private readonly mp4Tpl = viewChild.required<TemplateRef<unknown>>('mp4Tpl');
  private dialogRef: MatDialogRef<unknown> | null = null;

  readonly vm = mobxSignal(() => mediaService.getDialogControls());

  constructor() {
    effect(() => {
      const open = this.vm().open;
      if (open && !this.dialogRef) {
        const ref = this.dialog.open(this.mp4Tpl(), {
          panelClass: 'cb-dialog-panel',
          autoFocus: false,
        });
        this.dialogRef = ref;
        ref.afterClosed().subscribe(() => {
          if (this.dialogRef === ref) {
            this.dialogRef = null;
            mediaService.onClose();
          }
        });
      } else if (!open && this.dialogRef) {
        const ref = this.dialogRef;
        this.dialogRef = null;
        ref.close();
      }
    });
  }

  onClose(): void {
    mediaService.onClose();
  }
}

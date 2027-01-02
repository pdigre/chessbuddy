import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { messageService } from '../../core/service/index.service';
import type { MessageIcon } from '../../core/service/message.service';
import { ConfigButtonComponent } from './config-widgets.component';
import { mobxSignal } from './mobx-signal';

const MATERIAL_ICONS: Record<MessageIcon, string> = {
  check: 'check',
  cancel: 'cancel',
  queen: 'chess_queen',
  rook: 'chess_rook',
  knight: 'chess_knight',
  bishop: 'chess_bishop',
  'king-white': 'emoji_events',
  'king-black': 'emoji_events',
  draw: 'handshake',
};

@Component({
  selector: 'app-message-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, ConfigButtonComponent],
  template: `
    <ng-template #messageTpl>
      @if (vm().active; as active) {
        <h2 mat-dialog-title class="text-center">{{ active.title }}</h2>
        <mat-dialog-content class="text-center text-lg">
          @switch (active.content.kind) {
            @case ('about') {
              <div>
                <p>{{ active.content.description }}</p>
                <ul class="mt-2 list-disc list-inside text-left">
                  @for (link of active.content.links; track link.href) {
                    <li>
                      <a
                        class="underline text-blue-600 dark:text-yellow-300"
                        [href]="link.href"
                        target="_blank"
                        rel="noreferrer">
                        {{ link.label }}
                      </a>
                    </li>
                  }
                </ul>
              </div>
            }
            @case ('end') {
              <div class="text-3xl flex flex-col items-center gap-2">
                <span>{{ active.content.heading }}</span>
                <img [src]="active.content.imageSrc" [alt]="active.content.heading" />
              </div>
            }
            @case ('text') {
              <span>{{ active.content.text }}</span>
            }
          }
        </mat-dialog-content>
        <mat-dialog-actions align="center">
          @for (btn of active.buttons; track btn.name) {
            <app-config-button
              [label]="btn.label"
              [icon]="btn.icon ? icons[btn.icon] : undefined"
              [outline]="btn.variant === 'tonal' || btn.variant === 'outlined'"
              (clicked)="onRespond(btn.name)" />
          }
        </mat-dialog-actions>
      }
    </ng-template>
  `,
})
export class MessageDialogComponent {
  readonly icons = MATERIAL_ICONS;

  private readonly dialog = inject(MatDialog);
  private readonly messageTpl = viewChild.required<TemplateRef<unknown>>('messageTpl');
  private dialogRef: MatDialogRef<unknown> | null = null;

  readonly vm = mobxSignal(() => ({
    show: messageService.show,
    active: messageService.activeMessage,
  }));

  constructor() {
    effect(() => {
      const open = this.vm().show && this.vm().active !== null;
      if (open && !this.dialogRef) {
        const ref = this.dialog.open(this.messageTpl(), {
          panelClass: 'cb-dialog-panel',
          autoFocus: false,
        });
        this.dialogRef = ref;
        ref.afterClosed().subscribe(() => {
          if (this.dialogRef === ref) {
            this.dialogRef = null;
            messageService.closeAction();
          }
        });
      } else if (!open && this.dialogRef) {
        const ref = this.dialogRef;
        this.dialogRef = null;
        ref.close();
      }
    });
  }

  onRespond(name: string): void {
    messageService.respondAction(name);
  }
}

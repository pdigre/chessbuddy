import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { EDIT_FLAGS } from '../../core/service/edit.service';
import { editService } from '../../core/service/index.service';
import { ConfigBooleanComponent, ConfigButtonComponent } from './config-widgets.component';

@Component({
  selector: 'app-panel-edit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ConfigBooleanComponent, ConfigButtonComponent],
  template: `
    <div class="p-2">
      <table class="m-0 table-fixed w-full border-spacing-2">
        <tbody>
          <tr>
            <td class="cursor-pointer text-6xl text-black select-none" (click)="setPiece('k')">
              &#9818;
            </td>
            <td class="cursor-pointer text-6xl text-black select-none" (click)="setPiece('q')">
              &#9819;
            </td>
            <td class="cursor-pointer text-6xl text-black select-none" (click)="setPiece('r')">
              &#9820;
            </td>
          </tr>
          <tr>
            <td class="cursor-pointer text-6xl text-black select-none" (click)="setPiece('b')">
              &#9821;
            </td>
            <td class="cursor-pointer text-6xl text-black select-none" (click)="setPiece('n')">
              &#9822;
            </td>
            <td class="cursor-pointer text-6xl text-black select-none" (click)="setPiece('p')">
              &#9823;
            </td>
          </tr>
          <tr>
            <td class="cursor-pointer text-red-500" (click)="setPiece(' ')">
              <mat-icon class="!text-6xl !w-16 !h-16">delete</mat-icon>
            </td>
            <td colspan="2" class="text-left">
              @for (flag of editFlags; track flag.id) {
                <app-config-boolean [item]="edit" [propId]="flag.id" [label]="flag.label" />
              }
            </td>
          </tr>
          <tr>
            <td
              class="cursor-pointer text-6xl text-white drop-shadow select-none"
              (click)="setPiece('K')">
              &#9812;
            </td>
            <td
              class="cursor-pointer text-6xl text-white drop-shadow select-none"
              (click)="setPiece('Q')">
              &#9813;
            </td>
            <td
              class="cursor-pointer text-6xl text-white drop-shadow select-none"
              (click)="setPiece('R')">
              &#9814;
            </td>
          </tr>
          <tr>
            <td
              class="cursor-pointer text-6xl text-white drop-shadow select-none"
              (click)="setPiece('B')">
              &#9815;
            </td>
            <td
              class="cursor-pointer text-6xl text-white drop-shadow select-none"
              (click)="setPiece('N')">
              &#9816;
            </td>
            <td
              class="cursor-pointer text-6xl text-white drop-shadow select-none"
              (click)="setPiece('P')">
              &#9817;
            </td>
          </tr>
        </tbody>
      </table>

      <app-config-button label="Done" icon="check" (clicked)="onDone()" />
    </div>
  `,
})
export class PanelEditComponent {
  readonly edit = editService;
  readonly editFlags = EDIT_FLAGS;

  setPiece(piece: string): void {
    editService.editPiece(piece);
  }

  onDone(): void {
    editService.editDoneAction();
  }
}

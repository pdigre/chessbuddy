import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxChange, MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { getProp, setProp } from '../../core/model/model';
import { renderingService } from '../../core/service/index.service';
import { mobxSignal } from './mobx-signal';

@Component({
  selector: 'app-config-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  template: `
    @if (outline()) {
      <button
        mat-stroked-button
        type="button"
        class="!h-14 !text-lg !m-2"
        [disabled]="disabled()"
        (click)="clicked.emit($event)">
        @if (icon()) {
          <mat-icon class="!text-2xl !w-6 !h-6">{{ icon() }}</mat-icon>
        }
        <span>{{ label() }}</span>
      </button>
    } @else {
      <button
        mat-flat-button
        type="button"
        class="!h-14 !text-lg !m-2"
        [style.backgroundColor]="darkTheme() ? '#15803d' : '#14532d'"
        [style.color]="'white'"
        [disabled]="disabled()"
        (click)="clicked.emit($event)">
        @if (icon()) {
          <mat-icon class="!text-2xl !w-6 !h-6">{{ icon() }}</mat-icon>
        }
        <span>{{ label() }}</span>
      </button>
    }
  `,
})
export class ConfigButtonComponent {
  readonly label = input.required<string>();
  readonly icon = input<string | undefined>(undefined);
  readonly disabled = input<boolean>(false);
  readonly outline = input<boolean>(false);
  readonly clicked = output<MouseEvent>();
  readonly darkTheme = mobxSignal(() => renderingService.darkTheme);
}

@Component({
  selector: 'app-config-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatFormFieldModule, MatInputModule],
  template: `
    <mat-form-field appearance="outline" class="mx-2 my-1">
      <mat-label>{{ label() }}</mat-label>
      <input matInput [id]="propId()" [value]="value()" (input)="onInput($event)" />
    </mat-form-field>
  `,
})
export class ConfigTextComponent {
  readonly item = input.required<object>();
  readonly label = input.required<string>();
  readonly propId = input.required<string>();

  readonly value = mobxSignal(() => {
    const obj = this.item();
    const id = this.propId();
    return obj ? String(getProp(obj, id) ?? '') : '';
  });

  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    setProp(this.item(), this.propId(), target.value);
  }
}

@Component({
  selector: 'app-config-boolean',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatCheckboxModule],
  template: `
    <div class="my-1">
      <mat-checkbox [checked]="checked()" (change)="onChange($event)">
        <span class="text-base dark:text-white">{{ label() }}</span>
      </mat-checkbox>
    </div>
  `,
})
export class ConfigBooleanComponent {
  readonly item = input.required<object>();
  readonly label = input.required<string>();
  readonly propId = input.required<string>();

  readonly checked = mobxSignal(() => {
    const obj = this.item();
    const id = this.propId();
    return Boolean(obj && getProp(obj, id));
  });

  onChange(event: MatCheckboxChange): void {
    setProp(this.item(), this.propId(), event.checked);
  }
}

@Component({
  selector: 'app-config-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatFormFieldModule, MatSelectModule],
  template: `
    @if (value() !== null) {
      <mat-form-field appearance="fill" class="min-w-[220px] mx-2 my-1">
        <mat-label>{{ label() }}</mat-label>
        <mat-select [value]="value()" (selectionChange)="onChange($event)">
          <mat-option value=""></mat-option>
          @for (choice of choices(); track choice) {
            <mat-option [value]="choice">{{ choice }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    }
  `,
})
export class ConfigSelectComponent {
  readonly item = input.required<object>();
  readonly label = input.required<string>();
  readonly propId = input.required<string>();
  readonly choices = input.required<string[]>();

  readonly value = mobxSignal(() => {
    const obj = this.item();
    const id = this.propId();
    if (!obj) return null;
    const v = getProp(obj, id);
    return v == null ? null : String(v);
  });

  onChange(event: MatSelectChange): void {
    setProp(this.item(), this.propId(), event.value);
  }
}

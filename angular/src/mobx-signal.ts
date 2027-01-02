import { computed, DestroyRef, inject, signal, type Signal } from '@angular/core';
import { Reaction } from 'mobx';

/**
 * Bridges MobX observables and Angular Signals (including `input()`) into a
 * single reactive Angular Signal. Evaluates lazily so `input.required()` is
 * safe, and disposes its MobX Reaction automatically when destroyed.
 */
export function mobxSignal<T>(expr: () => T): Signal<T> {
  const destroyRef = inject(DestroyRef);
  const version = signal(0);
  const reaction = new Reaction('mobxSignal', () => {
    version.update(v => v + 1);
  });
  destroyRef.onDestroy(() => reaction.dispose());

  return computed(() => {
    version();
    let result!: T;
    reaction.track(() => {
      result = expr();
    });
    return result;
  });
}

import { describe, expect, test } from 'bun:test';
import {
  createEnvironmentInjector,
  EnvironmentInjector,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { observable, runInAction } from 'mobx';
import { mobxSignal } from './mobx-signal';

describe('mobxSignal', () => {
  test('reacts to both MobX observables and Angular signals and disposes cleanly', () => {
    const store = observable({ count: 1, label: 'white' });
    const multiplier = signal(2);
    const parent = createEnvironmentInjector([], null as unknown as EnvironmentInjector);

    const derived = runInInjectionContext(parent, () =>
      mobxSignal(() => `${store.label}:${store.count * multiplier()}`)
    );

    expect(derived()).toBe('white:2');

    runInAction(() => {
      store.count = 5;
    });
    expect(derived()).toBe('white:10');

    multiplier.set(3);
    expect(derived()).toBe('white:15');

    runInAction(() => {
      store.label = 'black';
    });
    expect(derived()).toBe('black:15');

    // Disposing the injector tears down the MobX Reaction
    parent.destroy();
    runInAction(() => {
      store.count = 99;
    });
    expect(derived()).toBe('black:15');
  });
});

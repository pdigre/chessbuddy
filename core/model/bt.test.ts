import { describe, expect, it } from '@jest/globals';
import { BT } from './bt';

describe('BT config model', () => {
  it('defaults driver to Chessnut Air and slideDelay to 1000ms', () => {
    const bt = new BT();
    expect(bt.driver).toBe('Chessnut Air');
    expect(bt.slideDelay).toBe(1000);
    expect(bt.getSlideDelayMs()).toBe(1000);
  });

  it('parses numeric and string slideDelay values and falls back to default when invalid', () => {
    const bt = new BT('Chessnut Air', 500);
    expect(bt.getSlideDelayMs()).toBe(500);

    (bt as { slideDelay: unknown }).slideDelay = '250';
    expect(bt.getSlideDelayMs()).toBe(250);

    (bt as { slideDelay: unknown }).slideDelay = '0';
    expect(bt.getSlideDelayMs()).toBe(0);

    (bt as { slideDelay: unknown }).slideDelay = '';
    expect(bt.getSlideDelayMs()).toBe(1000);

    (bt as { slideDelay: unknown }).slideDelay = -50;
    expect(bt.getSlideDelayMs()).toBe(1000);

    (bt as { slideDelay: unknown }).slideDelay = 'not-a-number';
    expect(bt.getSlideDelayMs()).toBe(1000);
  });
});

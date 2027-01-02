import { describe, expect, test } from 'bun:test';
import { analyzerService, renderingService } from './index.service';
import {
  canCycleScreenForEnv,
  CP_WIDTH,
  detectDefaultScreenMode,
  nextScreenMode,
  PLAYER_BAR_HEIGHT,
  RenderingService,
  SCREEN_MODES,
  TouchScrollController,
  type ScreenEnvironment,
} from './rendering.service';

const MAC_DESKTOP: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  maxTouchPoints: 0,
  innerWidth: 1440,
  innerHeight: 900,
};

const WINDOWS_DESKTOP: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  maxTouchPoints: 0,
  innerWidth: 1920,
  innerHeight: 1080,
};

const SMALL_DESKTOP: ScreenEnvironment = {
  ...MAC_DESKTOP,
  innerWidth: 800,
  innerHeight: 600,
};

const IPAD_SAFARI_H: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  maxTouchPoints: 5,
  innerWidth: 1194,
  innerHeight: 834,
};

const IPAD_CHROME_H: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1',
  maxTouchPoints: 5,
  innerWidth: 1180,
  innerHeight: 740,
};

const IPADOS_AS_MAC_V: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  maxTouchPoints: 5,
  innerWidth: 820,
  innerHeight: 1110,
};

const IPHONE_16_PRO_MAX: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  maxTouchPoints: 5,
  innerWidth: 440,
  innerHeight: 956,
};

const ANDROID_TABLET: ScreenEnvironment = {
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  maxTouchPoints: 5,
  innerWidth: 1280,
  innerHeight: 800,
};

describe('RenderingService screen detection and cycling', () => {
  test('screen mode list order matches specification', () => {
    expect(SCREEN_MODES).toEqual(['ipad_h', 'ipad_v', 'iphone_v', 'full']);
    expect(nextScreenMode('ipad_h')).toBe('ipad_v');
    expect(nextScreenMode('ipad_v')).toBe('iphone_v');
    expect(nextScreenMode('iphone_v')).toBe('full');
    expect(nextScreenMode('full')).toBe('ipad_h');
  });

  test('detects desktop Mac/Windows with good size and enables cycling with ipad_h default', () => {
    expect(canCycleScreenForEnv(MAC_DESKTOP)).toBe(true);
    expect(detectDefaultScreenMode(MAC_DESKTOP)).toBe('ipad_h');

    expect(canCycleScreenForEnv(WINDOWS_DESKTOP)).toBe(true);
    expect(detectDefaultScreenMode(WINDOWS_DESKTOP)).toBe('ipad_h');
  });

  test('disables cycling and defaults to full on small desktop window or unrecognized device', () => {
    expect(canCycleScreenForEnv(SMALL_DESKTOP)).toBe(false);
    expect(detectDefaultScreenMode(SMALL_DESKTOP)).toBe('full');

    expect(canCycleScreenForEnv(ANDROID_TABLET)).toBe(false);
    expect(detectDefaultScreenMode(ANDROID_TABLET)).toBe('full');

    const unknown: ScreenEnvironment = {
      userAgent: 'CustomBrowser/1.0',
      maxTouchPoints: 0,
      innerWidth: 1200,
      innerHeight: 800,
    };
    expect(canCycleScreenForEnv(unknown)).toBe(false);
    expect(detectDefaultScreenMode(unknown)).toBe('full');
  });

  test('detects iPad (horizontal/vertical and iPadOS-as-Mac) and iPhone without cycling', () => {
    expect(canCycleScreenForEnv(IPAD_SAFARI_H)).toBe(false);
    expect(detectDefaultScreenMode(IPAD_SAFARI_H)).toBe('ipad_h');

    expect(canCycleScreenForEnv(IPADOS_AS_MAC_V)).toBe(false);
    expect(detectDefaultScreenMode(IPADOS_AS_MAC_V)).toBe('ipad_v');

    expect(canCycleScreenForEnv(IPHONE_16_PRO_MAX)).toBe(false);
    expect(detectDefaultScreenMode(IPHONE_16_PRO_MAX)).toBe('iphone_v');
  });

  test('cycles through ipad_h -> ipad_v -> iphone_v -> full -> ipad_h on desktop', () => {
    const service = new RenderingService(MAC_DESKTOP);

    expect(service.canCycleScreen).toBe(true);
    expect(service.screenMode).toBe('ipad_h');
    expect(service.getSize()).toEqual(RenderingService.IPAD_H_PWA);
    expect(service.isVertical).toBe(false);
    expect(service.boardWidth).toBe(694);
    expect(service.cpHeight).toBe(762);

    // 1 -> 2: ipad_v
    service.cycleScreenAction();
    expect(service.screenMode).toBe('ipad_v');
    expect(service.getSize()).toEqual(RenderingService.IPAD_V);
    expect(service.isVertical).toBe(true);
    expect(service.boardWidth).toBe(RenderingService.IPAD_V.width - CP_WIDTH);
    expect(service.cpHeight).toBe(service.boardWidth + PLAYER_BAR_HEIGHT * 2);

    // 2 -> 3: iphone_v (iPhone 16 Pro Max)
    service.cycleScreenAction();
    expect(service.screenMode).toBe('iphone_v');
    expect(service.getSize()).toEqual({ width: 440, height: 956 });
    expect(service.isVertical).toBe(true);
    expect(service.boardWidth).toBe(440 - CP_WIDTH);
    expect(service.cpHeight).toBe(service.boardWidth + PLAYER_BAR_HEIGHT * 2);

    // 3 -> 4: full
    service.cycleScreenAction();
    expect(service.screenMode).toBe('full');
    expect(service.getSize()).toEqual({ width: 1440, height: 900 });
    expect(service.isVertical).toBe(false);
    expect(service.boardWidth).toBe(900 - 68);
    expect(service.cpHeight).toBe(900);

    // 4 -> 1: back to ipad_h
    service.cycleScreenAction();
    expect(service.screenMode).toBe('ipad_h');
    expect(service.getSize()).toEqual(RenderingService.IPAD_H_PWA);
    expect(service.isVertical).toBe(false);
  });

  test('preserves iPad Chrome vs PWA dimensions in horizontal mode and adapts to portrait', () => {
    const chromeIpad = new RenderingService(IPAD_CHROME_H);
    expect(chromeIpad.iPad).toBe(true);
    expect(chromeIpad.screenMode).toBe('ipad_h');
    expect(chromeIpad.getSize()).toEqual(RenderingService.IPAD_H_CHROME);

    // Rotate iPad to portrait
    chromeIpad.updateEnvironmentAction({
      ...IPAD_CHROME_H,
      innerWidth: 740,
      innerHeight: 1180,
    });
    expect(chromeIpad.screenMode).toBe('ipad_v');
    expect(chromeIpad.isVertical).toBe(true);
    expect(chromeIpad.getSize()).toEqual({ width: 740, height: 1180 });
  });

  test('full mode adapts layout orientation and board size on window resize', () => {
    const service = new RenderingService(ANDROID_TABLET);
    expect(service.screenMode).toBe('full');
    expect(service.isVertical).toBe(false);
    expect(service.getSize()).toEqual({ width: 1280, height: 800 });

    // Rotate Android tablet to portrait
    service.updateEnvironmentAction({
      ...ANDROID_TABLET,
      innerWidth: 800,
      innerHeight: 1280,
    });
    expect(service.screenMode).toBe('full');
    expect(service.isVertical).toBe(true);
    expect(service.getSize()).toEqual({ width: 800, height: 1280 });
    expect(service.boardWidth).toBe(800 - CP_WIDTH);
  });

  test('AnalyzerService CP bar heights match renderingService.cpHeight in portrait mode', () => {
    const prevMode = renderingService.screenMode;
    renderingService.setScreenModeAction('iphone_v');
    analyzerService.cp = 100;
    const info = analyzerService.getCpInfo();
    const h1 = Number.parseFloat(info.h1);
    const h2 = Number.parseFloat(info.h2);
    expect(h1 + h2).toBe(renderingService.cpHeight);
    expect(h1).toBeGreaterThan(0);
    expect(h2).toBeGreaterThan(0);
    renderingService.setScreenModeAction(prevMode);
  });

  test('exposes isSimulatedFrame and isCompact computed flags', () => {
    const desktop = new RenderingService(MAC_DESKTOP);
    expect(desktop.isSimulatedFrame).toBe(true);
    expect(desktop.isCompact).toBe(false);

    desktop.setScreenModeAction('iphone_v');
    expect(desktop.isSimulatedFrame).toBe(true);
    expect(desktop.isCompact).toBe(true);

    desktop.setScreenModeAction('full');
    expect(desktop.isSimulatedFrame).toBe(false);
    expect(desktop.isCompact).toBe(false);
  });

  test('TouchScrollController tracks cumulative vertical scroll deltas', () => {
    const controller = new TouchScrollController();
    controller.onTouchStart(200);
    expect(controller.onTouchMove(150)).toBe(50);
    expect(controller.onTouchMove(120)).toBe(80);

    controller.onTouchStart(300);
    expect(controller.onTouchMove(330)).toBe(50);
  });
});

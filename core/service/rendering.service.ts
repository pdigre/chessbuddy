import {
  action,
  autorun,
  computed,
  type IReactionDisposer,
  makeObservable,
  observable,
} from 'mobx';
import { isBrowser, storageService } from './index.service.ts';
import { Render } from '../model/render.ts';
import { Device } from '../model/device.ts';

export type ScreenMode = 'ipad_h' | 'ipad_v' | 'iphone_v' | 'full';

export const SCREEN_MODES: readonly ScreenMode[] = ['ipad_h', 'ipad_v', 'iphone_v', 'full'];

export interface ScreenSize {
  width: number;
  height: number;
}

export interface ScreenEnvironment {
  userAgent: string;
  maxTouchPoints: number;
  innerWidth: number;
  innerHeight: number;
}

export const GOOD_BROWSER_MIN_WIDTH = 1000;
export const GOOD_BROWSER_MIN_HEIGHT = 600;
export const COMPACT_WIDTH_BREAKPOINT = 600;
export const CP_WIDTH = 24;
export const PLAYER_BAR_HEIGHT = 31;
export const BOARD_VERTICAL_MARGIN = 68;
export const MIN_SIDE_PANEL_WIDTH = 320;
export const MIN_BOTTOM_PANEL_HEIGHT = 220;
export const MIN_BOARD_WIDTH = 200;

export function isIPadEnvironment(env: ScreenEnvironment): boolean {
  return /iPad/.test(env.userAgent) || (/Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1);
}

export function isIPhoneEnvironment(env: ScreenEnvironment): boolean {
  return /iPhone/.test(env.userAgent);
}

export function isDesktopEnvironment(env: ScreenEnvironment): boolean {
  if (isIPadEnvironment(env) || isIPhoneEnvironment(env)) {
    return false;
  }
  return (
    /(Macintosh|Mac OS X|Windows|Win32|Win64|X11|Linux)/.test(env.userAgent) &&
    !/Android|Mobile|iPod/.test(env.userAgent)
  );
}

export function hasGoodBrowserSize(env: ScreenEnvironment): boolean {
  return env.innerWidth >= GOOD_BROWSER_MIN_WIDTH && env.innerHeight >= GOOD_BROWSER_MIN_HEIGHT;
}

export function canCycleScreenForEnv(env: ScreenEnvironment): boolean {
  return isDesktopEnvironment(env) && hasGoodBrowserSize(env);
}

export function detectDefaultScreenMode(env: ScreenEnvironment): ScreenMode {
  if (isIPadEnvironment(env)) {
    return env.innerHeight > env.innerWidth ? 'ipad_v' : 'ipad_h';
  }
  if (isIPhoneEnvironment(env)) {
    return env.innerHeight >= env.innerWidth ? 'iphone_v' : 'full';
  }
  if (canCycleScreenForEnv(env)) {
    return 'ipad_h';
  }
  return 'full';
}

export function nextScreenMode(current: ScreenMode): ScreenMode {
  const index = SCREEN_MODES.indexOf(current);
  return SCREEN_MODES[(index + 1) % SCREEN_MODES.length];
}

export function readBrowserEnvironment(): ScreenEnvironment {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const maxTouchPoints = typeof navigator !== 'undefined' ? (navigator.maxTouchPoints ?? 0) : 0;
  if (isBrowser) {
    return {
      userAgent: ua,
      maxTouchPoints,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
    };
  }
  return {
    userAgent: ua,
    maxTouchPoints,
    innerWidth: RenderingService.IPAD_H_PWA.width,
    innerHeight: RenderingService.IPAD_H_PWA.height,
  };
}

export function registerServiceWorker(url = '/service-worker.js', scope = '/'): void {
  if (!isBrowser || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(url, { scope })
      .then(reg => {
        console.log('Service worker registered:', reg.scope);
      })
      .catch(err => {
        console.error('Service worker registration failed:', err);
      });
  });
}

export class TouchScrollController {
  private fingerStart = 0;
  private scrollStart = 0;
  private scrollMove = 0;

  onTouchStart(pageY: number): void {
    this.fingerStart = pageY;
    this.scrollStart = this.scrollMove;
  }

  onTouchMove(pageY: number): number {
    const fingerMove = this.fingerStart - pageY;
    this.scrollMove = this.scrollStart + fingerMove;
    return this.scrollMove;
  }
}

export class RenderingService extends Render {
  static readonly IPAD_H_PWA: ScreenSize = { width: 1190, height: 762 };
  static readonly IPAD_H_CHROME: ScreenSize = { width: 1180, height: 740 };
  static readonly IPAD_V: ScreenSize = { width: 762, height: 1190 };
  static readonly IPHONE_V: ScreenSize = { width: 440, height: 956 };
  static readonly PWA = RenderingService.IPAD_H_PWA;
  static readonly CHROME = RenderingService.IPAD_H_CHROME;
  static readonly DEFAULT = RenderingService.IPAD_H_PWA;

  private env: ScreenEnvironment;

  iPad = false;
  screenMode: ScreenMode = 'full';
  canCycleScreen = false;
  width = RenderingService.IPAD_H_PWA.width;
  height = RenderingService.IPAD_H_PWA.height;
  boardWidth = 694;
  cpHeight = RenderingService.IPAD_H_PWA.height;
  isVertical = false;
  showBlank = false;

  constructor(env: ScreenEnvironment = readBrowserEnvironment()) {
    super();
    this.env = { ...env };
    makeObservable(this, {
      showBlank: observable,
      darkTheme: observable,
      rotation: observable,
      showCP: observable,
      screenMode: observable,
      canCycleScreen: observable,
      width: observable,
      height: observable,
      boardWidth: observable,
      cpHeight: observable,
      isVertical: observable,
      isSimulatedFrame: computed,
      isCompact: computed,
    });
    storageService.load(this);
    this.storeDeviceInfo();
    this.updateEnvironmentAction(this.env, true);
    if (isBrowser) {
      window.addEventListener('resize', this.handleWindowResize);
      window.addEventListener('orientationchange', this.handleWindowResize);
    }
  }

  private handleWindowResize = () => {
    this.updateEnvironmentAction(readBrowserEnvironment());
  };

  private applyEnvironment(env: ScreenEnvironment, resetMode: boolean) {
    this.env = { ...env };
    this.iPad = isIPadEnvironment(this.env);
    this.canCycleScreen = canCycleScreenForEnv(this.env);

    if (resetMode || !this.canCycleScreen) {
      // On initial load, or on mobile/unrecognized devices or small windows, follow detected mode
      this.screenMode = detectDefaultScreenMode(this.env);
    }

    this.recomputeLayout();
  }

  private computeSizeForMode(mode: ScreenMode): ScreenSize {
    switch (mode) {
      case 'ipad_h':
        if (this.iPad && /(Chrome|CriOS)/.test(this.env.userAgent)) {
          return { ...RenderingService.IPAD_H_CHROME };
        }
        return { ...RenderingService.IPAD_H_PWA };
      case 'ipad_v':
        if (this.iPad && this.env.innerWidth > 0 && this.env.innerHeight > 0) {
          return { width: this.env.innerWidth, height: this.env.innerHeight };
        }
        return { ...RenderingService.IPAD_V };
      case 'iphone_v':
        if (isIPhoneEnvironment(this.env) && this.env.innerWidth > 0 && this.env.innerHeight > 0) {
          return { width: this.env.innerWidth, height: this.env.innerHeight };
        }
        return { ...RenderingService.IPHONE_V };
      case 'full':
        if (this.env.innerWidth > 0 && this.env.innerHeight > 0) {
          return { width: this.env.innerWidth, height: this.env.innerHeight };
        }
        return { ...RenderingService.IPAD_H_PWA };
    }
  }

  private recomputeLayout() {
    const size = this.computeSizeForMode(this.screenMode);
    this.width = size.width;
    this.height = size.height;

    const isVertical =
      this.screenMode === 'ipad_v' ||
      this.screenMode === 'iphone_v' ||
      (this.screenMode === 'full' && size.height > size.width);
    this.isVertical = isVertical;

    if (isVertical) {
      const maxByWidth = size.width - CP_WIDTH;
      const maxByHeight = size.height - BOARD_VERTICAL_MARGIN - MIN_BOTTOM_PANEL_HEIGHT;
      const preferred = Math.min(maxByWidth, maxByHeight);
      const hardMax = Math.max(
        120,
        Math.min(size.width - CP_WIDTH, size.height - PLAYER_BAR_HEIGHT * 2)
      );
      this.boardWidth = Math.min(hardMax, Math.max(MIN_BOARD_WIDTH, preferred));
      this.cpHeight = this.boardWidth + PLAYER_BAR_HEIGHT * 2;
    } else {
      const maxByHeight = size.height - BOARD_VERTICAL_MARGIN;
      const maxByWidth = size.width - CP_WIDTH - MIN_SIDE_PANEL_WIDTH;
      const preferred = Math.min(maxByHeight, maxByWidth);
      const hardMax = Math.max(
        120,
        Math.min(size.height - PLAYER_BAR_HEIGHT * 2, size.width - CP_WIDTH)
      );
      this.boardWidth = Math.min(hardMax, Math.max(MIN_BOARD_WIDTH, preferred));
      this.cpHeight = size.height;
    }
  }

  cycleScreenAction = action(() => {
    this.screenMode = nextScreenMode(this.screenMode);
    this.recomputeLayout();
  });

  setScreenModeAction = action((mode: ScreenMode) => {
    this.screenMode = mode;
    this.recomputeLayout();
  });

  updateEnvironmentAction = action((env: ScreenEnvironment, resetMode = false) => {
    this.applyEnvironment(env, resetMode);
  });

  rotateAction = action(() => {
    const num = this.rotation;
    this.rotation = (Number.isInteger(num) ? num + 1 : 0) % 4;
  });

  private refreshTimer = action(() => {
    this.showBlank = false;
  });

  startRefreshTimer() {
    this.showBlank = true;
    setTimeout(this.refreshTimer, 100);
  }

  storeDeviceInfo() {
    storageService.save(new Device());
  }

  private themeSyncDisposer?: IReactionDisposer;

  get isSimulatedFrame(): boolean {
    return this.canCycleScreen && this.screenMode !== 'full';
  }

  get isCompact(): boolean {
    return this.width < COMPACT_WIDTH_BREAKPOINT;
  }

  enableBodyThemeClass = (className = 'dark-mode'): void => {
    if (!isBrowser || typeof document === 'undefined') return;
    this.themeSyncDisposer?.();
    this.themeSyncDisposer = autorun(() => {
      document.body.classList.toggle(className, this.darkTheme);
    });
  };

  getSize(): ScreenSize {
    return { width: this.width, height: this.height };
  }
}

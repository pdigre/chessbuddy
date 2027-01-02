export const isBrowser = typeof window !== 'undefined';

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

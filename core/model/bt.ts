export class BT {
  public static readonly DEFAULT_DRIVER = 'Chessnut Air';
  public static readonly DEFAULT_SLIDE_DELAY = 1000;

  constructor(
    public driver = BT.DEFAULT_DRIVER,
    public slideDelay = BT.DEFAULT_SLIDE_DELAY
  ) {}

  getSlideDelayMs(): number {
    const raw: unknown = this.slideDelay;
    const parsed = typeof raw === 'number' ? raw : Number.parseInt(String(raw), 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : BT.DEFAULT_SLIDE_DELAY;
  }

  public static initial = new BT();
}

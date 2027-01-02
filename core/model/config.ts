import { Human } from './human.ts';
import { Bot } from './bot.ts';
import { Clock } from './clock.ts';
import { BT } from './bt.ts';
import { Display } from './display.ts';
import { Game } from './game.ts';
import { storageService } from '../service/index.service.ts';
import * as model from './model';

export class Config implements model.Persist {
  persist = () => ({
    name: 'config',
    init: {
      humans: Human.initial,
      bots: Bot.initial,
      clocks: Clock.initial,
      bt: BT.initial,
      display: Display.initial,
      game: Game.initial,
    },
  });

  constructor(
    public humans = Human.initial,
    public bots = Bot.initial,
    public clocks = Clock.initial,
    public bt = BT.initial,
    public display = Display.initial,
    public game = Game.initial
  ) {
    storageService.load(this);
    this.humans = this.humans.map(h => new Human(h.name, h.email));
    this.bots = this.bots.map(b => new Bot(b.name, b.engine, b.skill, b.time, b.depth));
    this.clocks = this.clocks.map(c => new Clock(c.name, c.time));
    this.bt = this.initialize(new BT(), this.bt);
    this.bt.slideDelay = this.bt.getSlideDelayMs();
    this.display = this.initialize(new Display(), this.display);
    this.game = this.initialize(new Game(), this.game);
  }

  private initialize<T extends object>(obj: T, props: object) {
    Object.assign(obj, props);
    return obj;
  }
}

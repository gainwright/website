type Raf = { ask: (f: (now: number) => void) => number; drop: (id: number) => void; now: () => number };
const browser: Raf = { ask: (f) => requestAnimationFrame(f), drop: (id) => cancelAnimationFrame(id), now: () => performance.now() };

/**
 * Asks for a frame only when one is wanted, and only ever one at a time. Things that move wake it from inside a frame,
 * and two requests from one frame become four from the next: that once froze phones solid.
 */
export class Ticker {
  private raf = 0;
  private left = 0;
  private last = 0;

  constructor(
    /** Draws a frame. True while there is more to come. */
    private frame: (seconds: number) => boolean,
    private allowed: () => boolean,
    private clock: Raf = browser,
  ) {}

  /** A few frames more, even when nothing says it is moving. */
  wake() {
    this.left = 3;
    if (!this.raf && this.allowed()) {
      this.last = this.clock.now();
      this.raf = this.clock.ask(this.tick);
    }
  }
  private tick = (now: number) => {
    // `raf` still holds this frame, so a wake from inside it asks for nothing.
    const seconds = Math.max(0, now - this.last) / 1000;
    this.last = now;
    if (this.frame(seconds)) this.left = 3;
    this.raf = this.left-- > 0 && this.allowed() ? this.clock.ask(this.tick) : 0;
  };
  stop() {
    this.clock.drop(this.raf);
    this.raf = 0;
    this.left = 0;
  }
}

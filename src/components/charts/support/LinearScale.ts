/** Maps a numeric domain onto pixels, with round tick values. */
export class LinearScale {
  private constructor(
    readonly min: number,
    readonly max: number,
    private readonly start: number,
    private readonly end: number,
    readonly ticks: number[],
  ) {}

  /**
   * A scale from pixel `start` (domain minimum) to `end`, its domain widened to round ticks that
   * cover [min, max]. An empty or single-value domain is widened through zero so it still draws.
   */
  static nice(min: number, max: number, start: number, end: number, tickTarget = 4): LinearScale {
    if (!(max > min)) {
      const value = Number.isFinite(min) ? min : 0;
      min = Math.min(0, value);
      max = value === 0 ? 1 : Math.max(0, value);
    }
    const step = LinearScale.roundStep((max - min) / tickTarget);
    const low = Math.floor(min / step) * step;
    const count = Math.round((Math.ceil(max / step) * step - low) / step);
    // toPrecision removes binary noise such as 0.30000000000000004.
    const ticks = Array.from({ length: count + 1 }, (_, index) =>
      Number((low + index * step).toPrecision(12)),
    );
    return new LinearScale(ticks[0], ticks[count], start, end, ticks);
  }

  position(value: number): number {
    return this.start + ((value - this.min) / (this.max - this.min)) * (this.end - this.start);
  }

  /** The nearest 1, 2 or 5 times a power of ten. */
  private static roundStep(raw: number): number {
    const power = 10 ** Math.floor(Math.log10(raw));
    const unit = raw / power;
    return (unit < 1.5 ? 1 : unit < 3 ? 2 : unit < 7 ? 5 : 10) * power;
  }
}

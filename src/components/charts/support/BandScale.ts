/** Splits a pixel range into equal slots, one per category. */
export class BandScale {
  readonly step: number;

  constructor(
    private readonly start: number,
    end: number,
    readonly count: number,
  ) {
    this.step = (end - start) / Math.max(count, 1);
  }

  center(index: number): number {
    return this.start + this.step * (index + 0.5);
  }
}

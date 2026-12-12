const UNITS: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

/** Number to text for ticks, value labels and legends. No `Intl`: the widget sandbox may lack it. */
export class NumberFormat {
  private constructor(private readonly compact: boolean) {}

  /** One style per chart: full numbers (1,250) until values reach 10,000, compact (12.5K) from there. */
  static forMagnitude(largest: number): NumberFormat {
    return new NumberFormat(Math.abs(largest) >= 10000);
  }

  format(value: number): string {
    const size = Math.abs(value);
    if (this.compact) {
      for (const [unit, suffix] of UNITS) {
        if (size >= unit) return `${NumberFormat.round(value / unit, 1)}${suffix}`;
      }
    }
    const [whole, fraction] = NumberFormat.round(value, size < 1 ? 3 : 2).split(".");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return fraction ? `${grouped}.${fraction}` : grouped;
  }

  /** A share of a total as a whole percentage. */
  static percent(part: number, total: number): string {
    return total > 0 ? `${Math.round((part / total) * 100)}%` : "0%";
  }

  /** At most `decimals` decimals, without trailing zeros. */
  private static round(value: number, decimals: number): string {
    return String(Number(value.toFixed(decimals)));
  }
}

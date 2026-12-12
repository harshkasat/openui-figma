import { chartTheme, seriesColor } from "../support/chartTheme";
import { TextFit } from "../support/TextFit";
import type { Plot, SeriesMarks } from "./CartesianChartBuilder";

const MAX_BAR = 24;
/** Surface-coloured space between touching bars and stacked segments. */
const GAP = 2;

/** Vertical bars: side by side per category ("grouped") or on top of each other ("stacked"). */
export class BarMarks implements SeriesMarks {
  readonly stacked: boolean;

  constructor(variant?: string) {
    this.stacked = variant === "stacked";
  }

  draw(plot: Plot): void {
    plot.table.labels.forEach((_, index) => {
      if (this.stacked) this.drawStack(plot, index);
      else this.drawGroup(plot, index);
    });
  }

  private drawGroup({ canvas, table, band, y, format }: Plot, index: number): void {
    const count = table.series.length;
    const bar = Math.max(1, Math.min(MAX_BAR, (band.step * 0.72 - GAP * (count - 1)) / count));
    const start = band.center(index) - (bar * count + GAP * (count - 1)) / 2;
    table.series.forEach((series, position) => {
      const value = series.values[index];
      if (value == null || value === 0) return;
      const x = start + position * (bar + GAP);
      canvas.bar("y", y.position(0), y.position(value), x, bar, seriesColor(position));
      // With one series there is room to print each value on its bar's cap.
      const text = format.format(value);
      if (count === 1 && TextFit.width(text, chartTheme.fontSize) <= band.step - 2) {
        const labelY = value > 0 ? y.position(value) - chartTheme.lineHeight - 2 : y.position(value) + 2;
        canvas.label(text, band.center(index) - band.step / 2, labelY, band.step, "center", true);
      }
    });
  }

  /** Positive values stack up from zero, negative ones down; only the outer end is rounded. */
  private drawStack({ canvas, table, band, y }: Plot, index: number): void {
    const bar = Math.min(MAX_BAR, band.step * 0.72);
    const x = band.center(index) - bar / 2;
    const totals = { up: 0, down: 0 };
    const last = { up: -1, down: -1 };
    table.series.forEach((series, position) => {
      const value = series.values[index] ?? 0;
      if (value !== 0) last[value > 0 ? "up" : "down"] = position;
    });
    table.series.forEach((series, position) => {
      const value = series.values[index] ?? 0;
      if (value === 0) return;
      const side = value > 0 ? "up" : "down";
      const from = y.position(totals[side]);
      totals[side] += value;
      const to = y.position(totals[side]);
      const length = Math.abs(to - from);
      const gap = length > GAP + 1 ? GAP : 0;
      if (last[side] === position) {
        canvas.bar("y", from, to, x, bar, seriesColor(position));
      } else {
        canvas.rect(x, Math.min(from, to) + (side === "up" ? gap : 0), bar, length - gap, seriesColor(position));
      }
    });
  }
}

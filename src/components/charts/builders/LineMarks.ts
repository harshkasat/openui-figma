import { px } from "../support/ChartCanvas";
import { seriesColor } from "../support/chartTheme";
import type { Plot, SeriesMarks } from "./CartesianChartBuilder";
import { CurvePath, type CurveVariant, type Point } from "./CurvePath";

/** Dots are drawn on every point up to this many per series; past it only the line is shown. */
const MAX_DOTS = 12;

/** One line per series, broken at missing values. With `filled`, a light wash down to zero (area chart). */
export class LineMarks implements SeriesMarks {
  readonly stacked = false;
  private readonly variant: CurveVariant;

  constructor(
    variant: string | undefined,
    private readonly filled: boolean,
  ) {
    this.variant = variant === "natural" || variant === "step" ? variant : "linear";
  }

  draw({ canvas, table, band, y }: Plot): void {
    const baseline = y.position(0);
    table.series.forEach((series, position) => {
      const color = seriesColor(position);
      for (const run of this.runs(series.values, band, y)) {
        const line = CurvePath.through(run, this.variant);
        if (this.filled && run.length > 1) {
          const close = `L${px(run[run.length - 1][0])} ${px(baseline)}L${px(run[0][0])} ${px(baseline)}Z`;
          canvas.path(line + close, { fill: color, fillOpacity: 0.12 });
        }
        if (run.length > 1) canvas.path(line, { stroke: { color, width: 2 } });
        // A lone point has no line to show it, so it always gets a dot.
        if (run.length === 1 || table.labels.length <= MAX_DOTS) {
          for (const [x, at] of run) canvas.dot(x, at, 3.5, color);
        }
      }
    });
  }

  /** Consecutive points between gaps. */
  private runs(values: (number | null)[], band: Plot["band"], y: Plot["y"]): Point[][] {
    const runs: Point[][] = [[]];
    values.forEach((value, index) => {
      if (value == null) runs.push([]);
      else runs[runs.length - 1].push([band.center(index), y.position(value)]);
    });
    return runs.filter((run) => run.length > 0);
  }
}

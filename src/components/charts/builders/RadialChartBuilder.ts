import { ChartCanvas, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { Slice } from "../support/ChartData";
import { chartTheme, seriesColor } from "../support/chartTheme";
import { ArcPath } from "./ArcPath";

const RADIUS = 66;
const PADDING = 2;
const HOLE = 14;
/** The largest value sweeps this much of the circle, so every bar keeps a visible end. */
const FULL_SWEEP = 0.75;

/** One ring per category: the longer the arc, the larger the value. */
export class RadialChartBuilder implements ChartBuilder {
  constructor(private readonly slices: Slice[]) {}

  build(): ChartDrawing {
    const size = (RADIUS + PADDING) * 2;
    const canvas = new ChartCanvas(size, size);
    const arcs = new ArcPath(size / 2, size / 2);
    const count = Math.max(this.slices.length, 1);
    const lane = (RADIUS - HOLE) / count;
    const thickness = Math.max(2, Math.min(12, lane - 2));
    const largest = Math.max(0, ...this.slices.map((slice) => slice.value));

    this.slices.forEach((slice, index) => {
      const radius = RADIUS - lane * index - thickness / 2;
      canvas.path(arcs.arc(radius, 0, 1), { stroke: { color: chartTheme.track, width: thickness } });
      if (slice.value <= 0) return;
      const sweep = (slice.value / largest) * FULL_SWEEP;
      canvas.path(arcs.arc(radius, 0, sweep), { stroke: { color: seriesColor(index), width: thickness } });
    });
    return canvas.drawing();
  }
}

import { ChartCanvas, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { Slice } from "../support/ChartData";
import { chartTheme, seriesColor } from "../support/chartTheme";
import { ArcPath } from "./ArcPath";

const RADIUS = 66;
const PADDING = 2;

/** Slices of a circle ("pie"), a ring ("donut"), or the top half of either ("semiCircular"). */
export class PieChartBuilder implements ChartBuilder {
  constructor(
    private readonly slices: Slice[],
    private readonly variant?: string,
    private readonly appearance?: string,
  ) {}

  build(): ChartDrawing {
    const half = this.appearance === "semiCircular";
    const size = (RADIUS + PADDING) * 2;
    const canvas = new ChartCanvas(size, half ? RADIUS + PADDING * 2 : size);
    const arcs = new ArcPath(size / 2, RADIUS + PADDING);
    const inner = this.variant === "donut" ? RADIUS * 0.6 : 0;
    // In turns from the top: a full circle, or left to right over the top.
    const [start, span] = half ? [-0.25, 0.5] : [0, 1];
    const total = this.slices.reduce((sum, slice) => sum + slice.value, 0);

    if (total <= 0) {
      // Nothing to divide yet (still streaming, or all zero): show the empty shape.
      canvas.path(arcs.wedge(RADIUS, inner, start, start + span), { fill: chartTheme.track });
      return canvas.drawing();
    }
    let from = start;
    this.slices.forEach((slice, index) => {
      const to = from + (slice.value / total) * span;
      if (slice.value > 0) {
        // The surface-coloured outline is the gap between neighbouring slices.
        canvas.path(arcs.wedge(RADIUS, inner, from, to), {
          fill: seriesColor(index),
          stroke: { color: chartTheme.surface, width: 2 },
        });
      }
      from = to;
    });
    return canvas.drawing();
  }
}

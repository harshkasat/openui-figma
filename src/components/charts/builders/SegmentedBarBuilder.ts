import { ChartCanvas, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { Slice } from "../support/ChartData";
import { chartTheme, seriesColor } from "../support/chartTheme";

const HEIGHT = 20;
const GAP = 2;

/** One horizontal bar split into parts whose widths follow their share of the total. */
export class SegmentedBarBuilder implements ChartBuilder {
  constructor(private readonly slices: Slice[]) {}

  build(): ChartDrawing {
    const { width } = chartTheme;
    const canvas = new ChartCanvas(width, HEIGHT);
    const parts = this.slices.map((slice, index) => ({ ...slice, index })).filter((part) => part.value > 0);
    const total = parts.reduce((sum, part) => sum + part.value, 0);
    if (total <= 0) {
      canvas.rect(0, 0, width, HEIGHT, chartTheme.track, 4);
      return canvas.drawing();
    }
    const room = width - GAP * (parts.length - 1);
    let x = 0;
    for (const part of parts) {
      const length = (part.value / total) * room;
      canvas.rect(x, 0, length, HEIGHT, seriesColor(part.index), Math.min(4, length / 2));
      x += length + GAP;
    }
    return canvas.drawing();
  }
}

import { ChartCanvas, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { ScatterSet } from "../support/ChartData";
import { chartTheme, seriesColor } from "../support/chartTheme";
import { LinearScale } from "../support/LinearScale";
import { NumberFormat } from "../support/NumberFormat";
import { TextFit } from "../support/TextFit";

const HEIGHT = 220;
const LABEL_ROW = 16;
const DOT = 4;
const LARGEST_DOT = 10;

/** Points on two numeric axes. A point's optional `z` sets the size of its dot. */
export class ScatterChartBuilder implements ChartBuilder {
  constructor(
    private readonly sets: ScatterSet[],
    private readonly options: { xLabel?: string; yLabel?: string } = {},
  ) {}

  build(): ChartDrawing {
    const { options } = this;
    const { width, fontSize, lineHeight } = chartTheme;
    const canvas = new ChartCanvas(width, HEIGHT);
    const points = this.sets.flatMap((set) => set.points);
    const range = (pick: (point: (typeof points)[number]) => number): [number, number] =>
      points.length ? [Math.min(...points.map(pick)), Math.max(...points.map(pick))] : [0, 1];
    const [minX, maxX] = range((point) => point.x);
    const [minY, maxY] = range((point) => point.y);
    const largestZ = Math.max(0, ...points.map((point) => point.z ?? 0));

    const top = (options.yLabel ? LABEL_ROW : 0) + LARGEST_DOT;
    const bottom = HEIGHT - LABEL_ROW - (options.xLabel ? LABEL_ROW : 0);
    const y = LinearScale.nice(minY, maxY, bottom, top);
    const formatY = NumberFormat.forMagnitude(Math.max(-y.min, y.max));
    const yTexts = y.ticks.map((tick) => formatY.format(tick));
    const left = Math.max(...yTexts.map((text) => TextFit.width(text, fontSize))) + 8;
    const right = width - LARGEST_DOT - 4;
    const x = LinearScale.nice(minX, maxX, left, right);
    const formatX = NumberFormat.forMagnitude(Math.max(-x.min, x.max));

    y.ticks.forEach((tick, index) => {
      const at = y.position(tick);
      canvas.line(left, at, right, at, { color: index === 0 ? chartTheme.axis : chartTheme.grid });
      canvas.label(yTexts[index], 0, at - lineHeight / 2, left - 6, "right");
    });
    x.ticks.forEach((tick, index) => {
      const at = x.position(tick);
      canvas.line(at, top, at, bottom, { color: index === 0 ? chartTheme.axis : chartTheme.grid });
      canvas.label(formatX.format(tick), Math.max(0, Math.min(at - 24, width - 48)), bottom + 4, 48, "center");
    });
    this.sets.forEach((set, position) => {
      for (const point of set.points) {
        const radius =
          largestZ > 0 ? DOT + (Math.max(0, point.z ?? 0) / largestZ) * (LARGEST_DOT - DOT) : DOT;
        canvas.dot(x.position(point.x), y.position(point.y), radius, seriesColor(position), 0.85);
      }
    });

    if (options.yLabel) canvas.label(options.yLabel, 0, 0, width, "left", true);
    if (options.xLabel) canvas.label(options.xLabel, left, HEIGHT - lineHeight, right - left, "center", true);
    return canvas.drawing();
  }
}

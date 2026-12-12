import { ChartCanvas, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { SeriesTable } from "../support/ChartData";
import { chartTheme, seriesColor } from "../support/chartTheme";
import { LinearScale } from "../support/LinearScale";
import { NumberFormat } from "../support/NumberFormat";
import { TextFit } from "../support/TextFit";

const BAR = 12;
const GAP = 2;
const ROW_PADDING = 10;
const LABEL_ROW = 16;
/** Category names get at most this much of the width; longer ones are cut. */
const MAX_NAME_WIDTH = 110;

/** Categories down the left, values to the right. Height follows the number of rows. */
export class HorizontalBarChartBuilder implements ChartBuilder {
  private readonly stacked: boolean;

  constructor(
    private readonly table: SeriesTable,
    variant?: string,
    private readonly options: { xLabel?: string; yLabel?: string } = {},
  ) {
    this.stacked = variant === "stacked";
  }

  build(): ChartDrawing {
    const { table, options, stacked } = this;
    const { width, fontSize, lineHeight } = chartTheme;
    const perRow = stacked ? 1 : Math.max(table.series.length, 1);
    const row = perRow * BAR + (perRow - 1) * GAP + ROW_PADDING;
    const top = options.yLabel ? LABEL_ROW : 0;
    const bottom = top + Math.max(table.labels.length, 1) * row;
    const height = bottom + LABEL_ROW + (options.xLabel ? LABEL_ROW : 0);
    const canvas = new ChartCanvas(width, height);

    const [min, max] = table.extent(stacked);
    const format = NumberFormat.forMagnitude(Math.max(-min, max));
    // With one series each value is printed past its bar's end, so that room is kept free.
    const valueLabels = !stacked && table.series.length === 1;
    const valueRoom = valueLabels
      ? Math.max(0, ...table.series[0].values.map((v) => TextFit.width(format.format(v ?? 0), fontSize))) + 6
      : 0;
    const names = Math.min(Math.max(0, ...table.labels.map((l) => TextFit.width(l, fontSize))), MAX_NAME_WIDTH);
    const left = names + 8 + (min < 0 ? valueRoom : 0);
    const right = width - 10 - valueRoom;
    const x = LinearScale.nice(min, max, left, right, 3);

    x.ticks.forEach((tick) => {
      const at = x.position(tick);
      canvas.line(at, top, at, bottom, { color: tick === 0 ? chartTheme.axis : chartTheme.grid });
      canvas.label(format.format(tick), Math.max(0, Math.min(at - 24, width - 48)), bottom + 4, 48, "center");
    });

    table.labels.forEach((label, index) => {
      const rowTop = top + index * row;
      canvas.label(label, 0, rowTop + (row - lineHeight) / 2, names, "right");
      const totals = { up: 0, down: 0 };
      table.series.forEach((series, position) => {
        const value = series.values[index];
        if (value == null || value === 0) return;
        const barTop = rowTop + ROW_PADDING / 2 + (stacked ? 0 : position * (BAR + GAP));
        const side = value > 0 ? "up" : "down";
        const from = x.position(stacked ? totals[side] : 0);
        totals[side] += value;
        const to = x.position(stacked ? totals[side] : value);
        // Stacked segments are separated by a surface-coloured gap at their start.
        const inset = stacked && Math.abs(to - from) > GAP + 1 && from !== x.position(0) ? GAP : 0;
        canvas.bar("x", from + Math.sign(to - from) * inset, to, barTop, BAR, seriesColor(position));
        if (!valueLabels) return;
        const text = format.format(value);
        if (value > 0) canvas.label(text, to + 4, barTop, valueRoom, "left", true);
        else canvas.label(text, to - 4 - valueRoom, barTop, valueRoom, "right", true);
      });
    });

    if (options.yLabel) canvas.label(options.yLabel, 0, 0, width, "left", true);
    if (options.xLabel) canvas.label(options.xLabel, left, height - lineHeight, right - left, "center", true);
    return canvas.drawing();
  }
}

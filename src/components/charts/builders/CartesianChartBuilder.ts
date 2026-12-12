import { BandScale } from "../support/BandScale";
import { ChartCanvas, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { SeriesTable } from "../support/ChartData";
import { chartTheme } from "../support/chartTheme";
import { LinearScale } from "../support/LinearScale";
import { NumberFormat } from "../support/NumberFormat";
import { TextFit } from "../support/TextFit";

/** Where and how a series layer draws: handed to `SeriesMarks.draw`. */
export interface Plot {
  canvas: ChartCanvas;
  table: SeriesTable;
  /** Category positions along x. */
  band: BandScale;
  /** Value positions along y. */
  y: LinearScale;
  format: NumberFormat;
}

/** The marks of one chart type (bars, lines, areas) on the shared category/value axes. */
export interface SeriesMarks {
  /** True when series add up per category, which changes the value range. */
  readonly stacked: boolean;
  draw(plot: Plot): void;
}

export interface CartesianOptions {
  xLabel?: string;
  yLabel?: string;
  height?: number;
}

const DEFAULT_HEIGHT = 200;
const LABEL_ROW = 16;
/** A category label gets at least this much room before neighbours are skipped. */
const MIN_CATEGORY_WIDTH = 44;

/** Categories along x, values up y: axes, grid and labels, with the marks supplied by a strategy. */
export class CartesianChartBuilder implements ChartBuilder {
  constructor(
    private readonly table: SeriesTable,
    private readonly marks: SeriesMarks,
    private readonly options: CartesianOptions = {},
  ) {}

  build(): ChartDrawing {
    const { table, options } = this;
    const { width, fontSize, lineHeight } = chartTheme;
    const height = Math.min(Math.max(Number(options.height) || DEFAULT_HEIGHT, 120), 480);
    const canvas = new ChartCanvas(width, height);

    // Room above the plot for the y title and for a value label on the tallest bar.
    const top = (options.yLabel ? LABEL_ROW : 0) + 16;
    const bottom = height - LABEL_ROW - (options.xLabel ? LABEL_ROW : 0);
    const [min, max] = table.extent(this.marks.stacked);
    const format = NumberFormat.forMagnitude(Math.max(-min, max));
    const y = LinearScale.nice(min, max, bottom, top, height < 160 ? 3 : 4);
    const tickTexts = y.ticks.map((tick) => format.format(tick));
    const left = Math.max(...tickTexts.map((text) => TextFit.width(text, fontSize))) + 8;
    const right = width - 8;

    y.ticks.forEach((tick, index) => {
      const at = y.position(tick);
      canvas.line(left, at, right, at, { color: tick === 0 ? chartTheme.axis : chartTheme.grid });
      canvas.label(tickTexts[index], 0, at - lineHeight / 2, left - 6, "right");
    });

    const band = new BandScale(left, right, table.labels.length);
    this.categoryLabels(canvas, band, left, bottom + 4);
    this.marks.draw({ canvas, table, band, y, format });

    if (options.yLabel) canvas.label(options.yLabel, 0, 0, width, "left", true);
    if (options.xLabel) canvas.label(options.xLabel, left, height - lineHeight, right - left, "center", true);
    return canvas.drawing();
  }

  /** Category names under the axis. When slots are narrow, only every n-th name is shown. */
  private categoryLabels(canvas: ChartCanvas, band: BandScale, left: number, y: number): void {
    const { labels } = this.table;
    const widest = Math.max(0, ...labels.map((label) => TextFit.width(label, chartTheme.fontSize)));
    const needed = Math.min(widest, MIN_CATEGORY_WIDTH) + 6;
    const every = Math.max(1, Math.ceil(needed / band.step));
    const room = band.step * every - 4;
    labels.forEach((label, index) => {
      if (index % every !== 0) return;
      // Centred on its own slot, unless that would cross the value axis or the right edge.
      const x = band.center(index) - room / 2;
      if (x < left) canvas.label(label, left, y, room, "left");
      else if (x + room > canvas.width) canvas.label(label, canvas.width - room, y, room, "right");
      else canvas.label(label, x, y, room, "center");
    });
  }
}

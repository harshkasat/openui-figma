import { ChartCanvas, px, type ChartBuilder, type ChartDrawing } from "../support/ChartCanvas";
import type { SeriesTable } from "../support/ChartData";
import { chartTheme, seriesColor } from "../support/chartTheme";
import { LinearScale } from "../support/LinearScale";
import { NumberFormat } from "../support/NumberFormat";

const HEIGHT = 220;
const RADIUS = 76;

/** One spoke per label; each series is a closed shape across the spokes. Values start at 0 in the centre. */
export class RadarChartBuilder implements ChartBuilder {
  constructor(private readonly table: SeriesTable) {}

  build(): ChartDrawing {
    const { table } = this;
    const { width, lineHeight } = chartTheme;
    const canvas = new ChartCanvas(width, HEIGHT);
    const cx = width / 2;
    const cy = HEIGHT / 2;
    const spokes = table.labels.length;
    const [, max] = table.extent(false);
    const scale = LinearScale.nice(0, max, 0, RADIUS, 3);
    const format = NumberFormat.forMagnitude(scale.max);
    const at = (spoke: number, distance: number): [number, number] => {
      const angle = (spoke / Math.max(spokes, 1)) * Math.PI * 2 - Math.PI / 2;
      return [cx + distance * Math.cos(angle), cy + distance * Math.sin(angle)];
    };
    const outline = (distances: number[]) =>
      distances.map((distance, spoke) => `${spoke ? "L" : "M"}${at(spoke, distance).map(px).join(" ")}`).join("") + "Z";

    for (const tick of scale.ticks.slice(1)) {
      const ring = scale.position(tick);
      canvas.path(outline(table.labels.map(() => ring)), { stroke: { color: chartTheme.grid } });
      canvas.label(format.format(tick), cx + 4, cy - ring - lineHeight / 2, 40, "left");
    }
    table.labels.forEach((label, spoke) => {
      const [x, y] = at(spoke, RADIUS);
      canvas.line(cx, cy, x, y, { color: chartTheme.grid });
      // The name sits outside its spoke: centred above or below, otherwise growing away from the chart.
      const [nameX, nameY] = at(spoke, RADIUS + 8);
      const side = Math.abs(nameX - cx) < 1 ? 0 : Math.sign(nameX - cx);
      const top = nameY - lineHeight / 2 + (side === 0 ? Math.sign(nameY - cy) * 6 : 0);
      if (side === 0) canvas.label(label, cx - 60, top, 120, "center");
      else if (side > 0) canvas.label(label, nameX, top, width - nameX, "left");
      else canvas.label(label, 0, top, nameX, "right");
    });
    table.series.forEach((series, position) => {
      const color = seriesColor(position);
      // A missing or negative value sits in the centre: the shape has to stay closed.
      const distances = series.values.map((value) => scale.position(Math.max(0, value ?? 0)));
      if (distances.length === 0) return;
      canvas.path(outline(distances), { fill: color, fillOpacity: 0.12, stroke: { color, width: 2 } });
      distances.forEach((distance, spoke) => canvas.dot(...at(spoke, distance), 3, color));
    });
    return canvas.drawing();
  }
}

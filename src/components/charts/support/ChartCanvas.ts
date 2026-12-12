import { chartTheme } from "./chartTheme";
import { TextFit } from "./TextFit";

/** A line of text placed on a chart. Drawn as a widget Text, never inside the SVG. */
export interface ChartLabel {
  text: string;
  x: number;
  y: number;
  width: number;
  align: "left" | "center" | "right";
  /** Values and titles use the main text colour; ticks and category names the muted one. */
  strong?: boolean;
}

/** What a chart builder produces: marks as one SVG string plus the text around them. */
export interface ChartDrawing {
  width: number;
  height: number;
  svg: string;
  labels: ChartLabel[];
}

export interface LegendEntry {
  label: string;
  color: string;
  value?: string;
}

/** Every chart family builds its drawing behind this. */
export interface ChartBuilder {
  build(): ChartDrawing;
}

interface Stroke {
  color: string;
  width?: number;
  dash?: number;
}

/**
 * Collects a chart's marks and labels. Only numbers and theme colours reach the SVG markup, so
 * nothing the model wrote can break or inject into it; model text goes out as labels.
 */
export class ChartCanvas {
  private readonly marks: string[] = [];
  private readonly labels: ChartLabel[] = [];

  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  line(x1: number, y1: number, x2: number, y2: number, stroke: Stroke): void {
    this.marks.push(
      `<line x1="${px(x1)}" y1="${px(y1)}" x2="${px(x2)}" y2="${px(y2)}"${strokeAttributes(stroke)}/>`,
    );
  }

  rect(x: number, y: number, width: number, height: number, fill: string, radius = 0): void {
    this.marks.push(
      `<rect x="${px(x)}" y="${px(y)}" width="${px(width)}" height="${px(height)}" rx="${radius}" fill="${fill}"/>`,
    );
  }

  /** A bar from `from` to `to` along one axis, rounded at the `to` (data) end and square at `from`. */
  bar(axis: "x" | "y", from: number, to: number, cross: number, thickness: number, fill: string): void {
    const length = Math.abs(to - from);
    const r = Math.min(4, thickness / 2, length);
    const s = Math.sign(to - from);
    const far = cross + thickness;
    const d =
      axis === "y"
        ? `M${px(cross)} ${px(from)}V${px(to - s * r)}Q${px(cross)} ${px(to)} ${px(cross + r)} ${px(to)}` +
          `H${px(far - r)}Q${px(far)} ${px(to)} ${px(far)} ${px(to - s * r)}V${px(from)}Z`
        : `M${px(from)} ${px(cross)}H${px(to - s * r)}Q${px(to)} ${px(cross)} ${px(to)} ${px(cross + r)}` +
          `V${px(far - r)}Q${px(to)} ${px(far)} ${px(to - s * r)} ${px(far)}H${px(from)}Z`;
    this.marks.push(`<path d="${d}" fill="${fill}"/>`);
  }

  /** A path whose `d` was built from numbers. `fillOpacity` below 1 gives an area wash. */
  path(d: string, style: { fill?: string; fillOpacity?: number; stroke?: Stroke }): void {
    const fill = style.fill
      ? ` fill="${style.fill}"${style.fillOpacity == null ? "" : ` fill-opacity="${style.fillOpacity}"`}`
      : ' fill="none"';
    const stroke = style.stroke ? strokeAttributes(style.stroke) + ROUND : "";
    this.marks.push(`<path d="${d}"${fill}${stroke}/>`);
  }

  /** A dot with a ring in the surface colour, so it stays readable over lines and other dots. */
  dot(cx: number, cy: number, radius: number, fill: string, opacity = 1): void {
    this.marks.push(
      `<circle cx="${px(cx)}" cy="${px(cy)}" r="${px(radius)}" fill="${fill}" fill-opacity="${opacity}" stroke="${chartTheme.surface}" stroke-width="1.5"/>`,
    );
  }

  /** Text whose box starts at (x, y); it is cut to `width` so neighbours never overlap. */
  label(text: string, x: number, y: number, width: number, align: ChartLabel["align"], strong = false): void {
    if (!text || width <= 0) return;
    this.labels.push({
      text: TextFit.truncate(text, width, chartTheme.fontSize),
      x,
      y,
      width,
      align,
      strong,
    });
  }

  drawing(): ChartDrawing {
    const { width, height } = this;
    return {
      width,
      height,
      svg: `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" xmlns="http://www.w3.org/2000/svg">${this.marks.join("")}</svg>`,
      labels: this.labels,
    };
  }
}

const ROUND = ' stroke-linecap="round" stroke-linejoin="round"';

/** A coordinate as short markup. Anything not finite draws at 0 instead of breaking the SVG. */
export function px(value: number): number {
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0;
}

function strokeAttributes({ color, width = 1, dash }: Stroke): string {
  return ` stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}`;
}

import { chartTheme } from "./chartTheme";

/** Reads loosely typed props: while a program streams, or after a Query, values can be anything. */
export class ChartValue {
  /** A finite number, or null when missing (null, "", NaN, text). Same rule as the standard library. */
  static number(value: unknown): number | null {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value === "boolean") return value ? 1 : 0;
    if (typeof value === "string" && value.trim() !== "") {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  static list(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    return value == null ? [] : [value];
  }

  /** The props of a component reference such as `Series(...)`, or a plain object as it is. */
  static props(value: unknown): Record<string, unknown> | null {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const node = value as { type?: unknown; props?: unknown };
    if (node.type === "element") return (node.props ?? {}) as Record<string, unknown>;
    return value as Record<string, unknown>;
  }

  static text(value: unknown): string {
    return value == null ? "" : String(value);
  }
}

export interface ChartSeries {
  name: string;
  /** One entry per label; null is a gap. */
  values: (number | null)[];
}

/** Labels along one axis and the series measured at each label. */
export class SeriesTable {
  constructor(
    readonly labels: string[],
    readonly series: ChartSeries[],
  ) {}

  /**
   * From a chart's `labels` and `series` props. Accepts `Series(...)` references, the tabular form
   * (labels = column names, series = rows whose first cell is the category) and, leniently, a
   * bare array of numbers as one unnamed series. Missing values become gaps.
   */
  static read(labels: unknown, series: unknown): SeriesTable {
    const names = ChartValue.list(labels).map(ChartValue.text);
    const rows = ChartValue.list(series);
    if (Array.isArray(rows[0])) {
      const cells = rows.filter(Array.isArray) as unknown[][];
      return new SeriesTable(
        cells.map((row) => ChartValue.text(row[0])),
        names.slice(1).map((name, index) => ({
          name,
          values: cells.map((row) => ChartValue.number(row[index + 1])),
        })),
      );
    }
    const align = (values: unknown) => {
      const list = ChartValue.list(values);
      return names.map((_, index) => ChartValue.number(list[index]));
    };
    if (rows.length > 0 && rows.every((row) => typeof row === "number")) {
      return new SeriesTable(names, [{ name: "", values: align(rows) }]);
    }
    const found: ChartSeries[] = [];
    for (const row of rows) {
      const props = ChartValue.props(row);
      if (props) found.push({ name: ChartValue.text(props.category), values: align(props.values) });
    }
    return new SeriesTable(names, found);
  }

  /** Smallest and largest drawn value, always through zero. Stacked sums each sign per label. */
  extent(stacked: boolean): [number, number] {
    let min = 0;
    let max = 0;
    this.labels.forEach((_, index) => {
      let up = 0;
      let down = 0;
      for (const { values } of this.series) {
        const value = values[index] ?? 0;
        if (value >= 0) up = stacked ? up + value : Math.max(up, value);
        else down = stacked ? down + value : Math.min(down, value);
      }
      max = Math.max(max, up);
      min = Math.min(min, down);
    });
    return [min, max];
  }

  /** Legend names; empty when a single unnamed series needs no key. */
  get legendNames(): string[] {
    if (this.series.length === 1 && !this.series[0].name) return [];
    return this.series.map((series, index) => series.name || `Series ${index + 1}`);
  }
}

export interface Slice {
  label: string;
  value: number;
}

/** The parts of one whole, for pie, radial and single stacked bar charts. */
export class SliceList {
  /**
   * From `labels` + `values`, or legacy `Slice(...)` references in `labels`. Negative and missing
   * values count as 0. Parts past the palette are summed into "Other" so no hue is reused.
   */
  static read(labels: unknown, values: unknown): Slice[] {
    const numbers = ChartValue.list(values);
    const slices = ChartValue.list(labels).map((entry, index): Slice => {
      const legacy = ChartValue.props(entry);
      const value = ChartValue.number(legacy ? legacy.value : numbers[index]) ?? 0;
      return {
        label: ChartValue.text(legacy ? legacy.category : entry),
        value: Math.max(0, value),
      };
    });
    const limit = chartTheme.palette.length;
    if (slices.length <= limit) return slices;
    const rest = slices.slice(limit - 1).reduce((sum, slice) => sum + slice.value, 0);
    return [...slices.slice(0, limit - 1), { label: "Other", value: rest }];
  }
}

export interface ScatterPoint {
  x: number;
  y: number;
  z?: number;
}

export interface ScatterSet {
  name: string;
  points: ScatterPoint[];
}

/** Named point sets for a scatter chart. */
export class ScatterSets {
  /** From `ScatterSeries(name, [Point(x, y, z?)])` references. A point without x and y is skipped. */
  static read(datasets: unknown): ScatterSet[] {
    return ChartValue.list(datasets).flatMap((dataset) => {
      const props = ChartValue.props(dataset);
      if (!props) return [];
      const points = ChartValue.list(props.points).flatMap((point): ScatterPoint[] => {
        const coordinates = ChartValue.props(point);
        const x = ChartValue.number(coordinates?.x);
        const y = ChartValue.number(coordinates?.y);
        if (x === null || y === null) return [];
        const z = ChartValue.number(coordinates?.z);
        return [z === null ? { x, y } : { x, y, z }];
      });
      return [{ name: ChartValue.text(props.name), points }];
    });
  }
}

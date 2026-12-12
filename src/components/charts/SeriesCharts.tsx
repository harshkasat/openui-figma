import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { BarMarks } from "./builders/BarMarks";
import { CartesianChartBuilder, type SeriesMarks } from "./builders/CartesianChartBuilder";
import { HorizontalBarChartBuilder } from "./builders/HorizontalBarChartBuilder";
import { LineMarks } from "./builders/LineMarks";
import { RadarChartBuilder } from "./builders/RadarChartBuilder";
import type { ChartBuilder, LegendEntry } from "./support/ChartCanvas";
import { SeriesTable } from "./support/ChartData";
import { seriesColor } from "./support/chartTheme";
import { renderChart } from "./support/ChartView";
import { Series } from "./Series";

/** Draws a labels + series chart, or nothing until its labels have arrived. */
function renderSeriesChart(table: SeriesTable, builder: ChartBuilder): FigmaDeclarativeNode {
  if (table.labels.length === 0) return null;
  const legend: LegendEntry[] = table.legendNames.map((label, index) => ({
    label,
    color: seriesColor(index),
  }));
  return renderChart(builder.build(), legend);
}

function cartesian(props: Record<string, any>, marks: SeriesMarks): FigmaDeclarativeNode {
  const table = SeriesTable.read(props.labels, props.series);
  return renderSeriesChart(table, new CartesianChartBuilder(table, marks, props));
}

export const BarChart = defineComponent({
  name: "BarChart",
  description: "Vertical bars; use for comparing values across categories with one or more series",
  props: z.object({
    labels: z.array(z.string()),
    series: z.array(Series.ref),
    variant: z.enum(["grouped", "stacked"]).optional(),
    xLabel: z.string().optional(),
    yLabel: z.string().optional(),
    height: z.number().optional(),
  }),
  component: ({ props }) => cartesian(props, new BarMarks(props.variant)),
});

export const LineChart = defineComponent({
  name: "LineChart",
  description: "Lines over categories; use for trends and continuous data over time",
  props: z.object({
    labels: z.array(z.string()),
    series: z.array(Series.ref),
    variant: z.enum(["linear", "natural", "step"]).optional(),
    xLabel: z.string().optional(),
    yLabel: z.string().optional(),
    height: z.number().optional(),
  }),
  component: ({ props }) => cartesian(props, new LineMarks(props.variant, false)),
});

export const AreaChart = defineComponent({
  name: "AreaChart",
  description: "Filled area under lines; use for cumulative totals or volume trends over time",
  props: z.object({
    labels: z.array(z.string()),
    series: z.array(Series.ref),
    variant: z.enum(["linear", "natural", "step"]).optional(),
    xLabel: z.string().optional(),
    yLabel: z.string().optional(),
    height: z.number().optional(),
  }),
  component: ({ props }) => cartesian(props, new LineMarks(props.variant, true)),
});

export const HorizontalBarChart = defineComponent({
  name: "HorizontalBarChart",
  description: "Horizontal bars; prefer when category labels are long or for ranked lists",
  props: z.object({
    labels: z.array(z.string()),
    series: z.array(Series.ref),
    variant: z.enum(["grouped", "stacked"]).optional(),
    xLabel: z.string().optional(),
    yLabel: z.string().optional(),
  }),
  component: ({ props }) => {
    const table = SeriesTable.read(props.labels, props.series);
    return renderSeriesChart(table, new HorizontalBarChartBuilder(table, props.variant, props));
  },
});

export const RadarChart = defineComponent({
  name: "RadarChart",
  description: "Spider/web chart; use for comparing multiple variables across one or more entities",
  props: z.object({
    labels: z.array(z.string()),
    series: z.array(Series.ref),
  }),
  component: ({ props }) => {
    const table = SeriesTable.read(props.labels, props.series);
    return renderSeriesChart(table, new RadarChartBuilder(table));
  },
});

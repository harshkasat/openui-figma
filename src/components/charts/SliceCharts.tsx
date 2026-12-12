import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { PieChartBuilder } from "./builders/PieChartBuilder";
import { RadialChartBuilder } from "./builders/RadialChartBuilder";
import { SegmentedBarBuilder } from "./builders/SegmentedBarBuilder";
import type { ChartBuilder, LegendEntry } from "./support/ChartCanvas";
import { SliceList, type Slice } from "./support/ChartData";
import { seriesColor } from "./support/chartTheme";
import { renderChart } from "./support/ChartView";
import { NumberFormat } from "./support/NumberFormat";

/**
 * Draws a parts-of-a-whole chart. There is no hover in a widget, so the legend carries each
 * part's value and share.
 */
function renderSliceChart(
  slices: Slice[],
  builder: ChartBuilder,
  legendSide: "bottom" | "right",
): FigmaDeclarativeNode {
  if (slices.length === 0) return null;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const format = NumberFormat.forMagnitude(Math.max(...slices.map((slice) => slice.value)));
  const legend: LegendEntry[] = slices.map((slice, index) => ({
    label: slice.label,
    color: seriesColor(index),
    value: `${format.format(slice.value)} (${NumberFormat.percent(slice.value, total)})`,
  }));
  return renderChart(builder.build(), legend, legendSide);
}

export const PieChart = defineComponent({
  name: "PieChart",
  description: "Circular slices; use plucked arrays: PieChart(data.categories, data.values)",
  props: z.object({
    labels: z.array(z.string()),
    values: z.array(z.number()),
    variant: z.enum(["pie", "donut"]).optional(),
    appearance: z.enum(["circular", "semiCircular"]).optional(),
  }),
  component: ({ props }) => {
    const slices = SliceList.read(props.labels, props.values);
    return renderSliceChart(slices, new PieChartBuilder(slices, props.variant, props.appearance), "right");
  },
});

export const RadialChart = defineComponent({
  name: "RadialChart",
  description: "Radial bars; use plucked arrays: RadialChart(data.categories, data.values)",
  props: z.object({
    labels: z.array(z.string()),
    values: z.array(z.number()),
  }),
  component: ({ props }) => {
    const slices = SliceList.read(props.labels, props.values);
    return renderSliceChart(slices, new RadialChartBuilder(slices), "right");
  },
});

export const SingleStackedBarChart = defineComponent({
  name: "SingleStackedBarChart",
  description:
    "Single horizontal stacked bar; use plucked arrays: SingleStackedBarChart(data.categories, data.values)",
  props: z.object({
    labels: z.array(z.string()),
    values: z.array(z.number()),
  }),
  component: ({ props }) => {
    const slices = SliceList.read(props.labels, props.values);
    return renderSliceChart(slices, new SegmentedBarBuilder(slices), "bottom");
  },
});

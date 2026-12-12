import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";

const { AutoLayout, SVG, Text } = figma.widget;

const WIDTH = 320;
const BAR_GAP = 12;
const COLORS = [theme.accent, "#E5884F", "#3FA796", "#C2569B"];

export const Series = defineComponent({
  name: "Series",
  description: "One data series; use null for a missing value",
  props: z.object({ category: z.string(), values: z.array(z.number().nullable()) }),
  component: () => null,
});

/** Grouped bars as one SVG (numbers only, so nothing from the model reaches the markup). */
function barsSvg(groups: number[][], height: number): string {
  const slot = WIDTH / groups.length;
  const max = Math.max(...groups.flat(), 1);
  const bars = groups.flatMap((values, group) => {
    const width = (slot - BAR_GAP) / Math.max(values.length, 1);
    return values.map((value, index) => {
      const bar = Math.max((Math.max(value, 0) / max) * height, 2);
      const x = group * slot + BAR_GAP / 2 + index * width;
      return `<rect x="${x}" y="${height - bar}" width="${Math.max(width - 2, 1)}" height="${bar}" rx="3" fill="${COLORS[index % COLORS.length]}"/>`;
    });
  });
  return `<svg width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" xmlns="http://www.w3.org/2000/svg">${bars.join("")}</svg>`;
}

/** A plain fallback chart; the charts folder's BarChart replaces it when it is registered. */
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
  component: ({ props }) => {
    const labels = Array.isArray(props.labels) ? props.labels : [];
    const series = (Array.isArray(props.series) ? props.series : []).filter((s) => s?.props);
    if (labels.length === 0 || series.length === 0) return null;
    // Values can lag behind labels while the line that defines them is still streaming.
    const groups = labels.map((_, index) => series.map((s) => Number(s.props.values?.[index]) || 0));
    const slot = WIDTH / labels.length;
    return (
      <AutoLayout direction="vertical" spacing={4}>
        <SVG src={barsSvg(groups, Math.min(Math.max(props.height ?? 120, 60), 240))} />
        <AutoLayout>
          {labels.map((label, index) => (
            <Text key={index} width={slot} horizontalAlignText="center" fontSize={11} fill={theme.muted}>
              {`${label} (${groups[index].join(", ")})`}
            </Text>
          ))}
        </AutoLayout>
      </AutoLayout>
    );
  },
});

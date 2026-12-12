import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { theme } from "../theme";
import { ChartValue } from "./support/ChartData";

const { AutoLayout, Text } = figma.widget;

const TrendSchema = z.object({
  direction: z.enum(["up", "down"]),
  value: z.number(),
});

interface Metric {
  value?: unknown;
  subtext?: unknown;
  previousValue?: unknown;
  trend?: unknown;
}

/** The headline row both indicators share; `inline` keeps the subtext on the same line. */
function renderMetric(metric: Metric, inline: boolean): FigmaDeclarativeNode {
  const trend = ChartValue.props(metric.trend);
  const change = ChartValue.number(trend?.value);
  const up = trend?.direction === "up";
  const subtext = metric.subtext ? (
    <Text fontSize={12} fill={theme.muted}>
      {ChartValue.text(metric.subtext)}
    </Text>
  ) : null;
  return (
    <AutoLayout direction="vertical" spacing={2}>
      <AutoLayout spacing={6} verticalAlignItems="baseline">
        <Text fontSize={20} fontWeight={700} fill={theme.text}>
          {ChartValue.text(metric.value)}
        </Text>
        {!inline && metric.previousValue ? (
          <Text fontSize={13} fill={theme.muted} textDecoration="strikethrough">
            {ChartValue.text(metric.previousValue)}
          </Text>
        ) : null}
        {change === null ? null : (
          // The sign carries the direction too, so it does not rest on colour alone.
          <Text fontSize={12} fontWeight={600} fill={up ? "#006C10" : "#C0392B"}>
            {`${up ? "+" : "-"}${change}%`}
          </Text>
        )}
        {inline ? subtext : null}
      </AutoLayout>
      {inline ? null : subtext}
    </AutoLayout>
  );
}

export const MetricIndicatorInline = defineComponent({
  name: "MetricIndicatorInline",
  description: "Headline metric value with an optional +/- percentage trend and subtext, all on one line.",
  props: z.object({
    value: z.string(),
    subtext: z.string().optional(),
    trend: TrendSchema.optional(),
  }),
  component: ({ props }) => renderMetric(props, true),
});

export const MetricIndicatorWithStrikethrough = defineComponent({
  name: "MetricIndicatorWithStrikethrough",
  description:
    "Headline metric value with an optional struck-through previousValue, a +/- percentage trend, and subtext below.",
  props: z.object({
    value: z.string(),
    subtext: z.string().optional(),
    previousValue: z.string().optional(),
    trend: TrendSchema.optional(),
  }),
  component: ({ props }) => renderMetric(props, false),
});

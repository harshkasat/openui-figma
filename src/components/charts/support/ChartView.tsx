import type { ChartDrawing, LegendEntry } from "./ChartCanvas";
import { chartTheme } from "./chartTheme";
import { TextFit } from "./TextFit";

const { AutoLayout, Frame, Rectangle, SVG, Text } = figma.widget;

function legendRow(entry: LegendEntry, index: number, labelWidth: number | "fill-parent") {
  const { fontSize, lineHeight } = chartTheme;
  return (
    <AutoLayout
      key={index}
      spacing={5}
      verticalAlignItems="center"
      width={labelWidth === "fill-parent" ? "fill-parent" : "hug-contents"}
    >
      <Rectangle width={8} height={8} cornerRadius={2} fill={entry.color} />
      <Text
        fontSize={fontSize}
        lineHeight={lineHeight}
        fill={chartTheme.label}
        width={labelWidth === "fill-parent" ? "fill-parent" : "hug-contents"}
        truncate={1}
      >
        {labelWidth === "fill-parent" ? entry.label : TextFit.truncate(entry.label, labelWidth, fontSize)}
      </Text>
      {entry.value ? (
        <Text fontSize={fontSize} lineHeight={lineHeight} fontWeight={600} fill={chartTheme.text}>
          {entry.value}
        </Text>
      ) : null}
    </AutoLayout>
  );
}

/**
 * A finished drawing as widget nodes: the SVG marks, its labels as Text on top, and a legend
 * below (wrapping) or to the right (one entry per line, for round charts).
 */
export function renderChart(
  drawing: ChartDrawing,
  legend: LegendEntry[] = [],
  legendSide: "bottom" | "right" = "bottom",
): FigmaDeclarativeNode {
  const plot = (
    <Frame width={drawing.width} height={drawing.height}>
      <SVG src={drawing.svg} />
      {drawing.labels.map((label, index) => (
        <Text
          key={index}
          x={label.x}
          y={label.y}
          width={label.width}
          horizontalAlignText={label.align}
          fontSize={chartTheme.fontSize}
          lineHeight={chartTheme.lineHeight}
          fontWeight={label.strong ? 600 : 400}
          fill={label.strong ? chartTheme.text : chartTheme.label}
          truncate={1}
        >
          {label.text}
        </Text>
      ))}
    </Frame>
  );
  if (legend.length === 0) return plot;
  if (legendSide === "right") {
    return (
      <AutoLayout spacing={12} verticalAlignItems="center" width={chartTheme.width}>
        {plot}
        <AutoLayout direction="vertical" spacing={6} width="fill-parent">
          {legend.map((entry, index) => legendRow(entry, index, "fill-parent"))}
        </AutoLayout>
      </AutoLayout>
    );
  }
  return (
    <AutoLayout direction="vertical" spacing={8} width={drawing.width}>
      {plot}
      <AutoLayout wrap spacing={12} width="fill-parent">
        {legend.map((entry, index) => legendRow(entry, index, 120))}
      </AutoLayout>
    </AutoLayout>
  );
}

import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { rulesSchema } from "./rules";
import { theme } from "./theme";

const { AutoLayout, Frame, Rectangle, Ellipse, Text } = figma.widget;

const TRACK_WIDTH = 300;
const THUMB = 16;

/** The value for a click `offsetX` pixels into the track, snapped to `step`. */
export function valueAtOffset(offsetX: number, min: number, max: number, step: number): number {
  const ratio = Math.min(Math.max(offsetX / TRACK_WIDTH, 0), 1);
  const snapped = min + Math.round((ratio * (max - min)) / step) * step;
  return Number(Math.min(Math.max(snapped, min), max).toFixed(6));
}

export const Slider = defineComponent({
  name: "Slider",
  description: "Numeric slider input; supports continuous and discrete (stepped) variants",
  props: z.object({
    name: z.string(),
    variant: z.enum(["continuous", "discrete"]),
    min: z.number(),
    max: z.number(),
    step: z.number().optional(),
    defaultValue: z.array(z.number()).optional(),
    label: z.string().optional(),
    rules: rulesSchema,
    value: reactive(z.array(z.number()).optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.field(props.name, props.value, props.rules);
    const min = Number(props.min) || 0;
    const max = Number(props.max) > min ? Number(props.max) : min + 100;
    const step = props.step ?? (props.variant === "discrete" ? 1 : (max - min) / 100);
    const current = Number((field.value ?? props.defaultValue)?.[0] ?? min);
    const filled = ((Math.min(Math.max(current, min), max) - min) / (max - min)) * TRACK_WIDTH;
    return (
      <AutoLayout direction="vertical" spacing={6} width="fill-parent">
        <AutoLayout width={TRACK_WIDTH} spacing="auto">
          <Text fontSize={12} fill={theme.muted}>
            {props.label || props.name}
          </Text>
          <Text fontSize={12} fontWeight={600} fill={theme.text}>
            {String(current)}
          </Text>
        </AutoLayout>
        {/* Widgets have no drag: a click sets the value from where it landed on the track. */}
        <Frame
          width={TRACK_WIDTH}
          height={THUMB}
          onClick={(event) => {
            const value = valueAtOffset(event.offsetX, min, max, step);
            field.setValue([value], value);
          }}
        >
          <Rectangle y={6} width={TRACK_WIDTH} height={4} cornerRadius={2} fill={theme.border} />
          <Rectangle y={6} width={Math.max(filled, 1)} height={4} cornerRadius={2} fill={theme.accent} />
          <Ellipse
            x={Math.min(Math.max(filled - THUMB / 2, 0), TRACK_WIDTH - THUMB)}
            width={THUMB}
            height={THUMB}
            fill={theme.surface}
            stroke={theme.accent}
            strokeWidth={2}
          />
        </Frame>
      </AutoLayout>
    );
  },
});

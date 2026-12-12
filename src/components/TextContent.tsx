import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";

const { Text } = figma.widget;

const sizes = {
  small: { fontSize: 12, fontWeight: 400 },
  default: { fontSize: 14, fontWeight: 400 },
  large: { fontSize: 18, fontWeight: 400 },
  "small-heavy": { fontSize: 12, fontWeight: 700 },
  "large-heavy": { fontSize: 22, fontWeight: 700 },
} as const;

export const TextContent = defineComponent({
  name: "TextContent",
  description: 'Text block. size: "small" | "default" | "large" | "small-heavy" | "large-heavy".',
  props: z.object({
    text: z.string(),
    size: z.enum(["small", "default", "large", "small-heavy", "large-heavy"]).optional(),
  }),
  component: ({ props }) => (
    <Text {...(sizes[props.size ?? "default"] ?? sizes.default)} fill={theme.text} width="fill-parent">
      {String(props.text ?? "")}
    </Text>
  ),
});

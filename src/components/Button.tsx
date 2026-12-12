import { action } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { space, theme } from "./theme";

const { AutoLayout, Text } = figma.widget;

const paddings = {
  "extra-small": { horizontal: 8, vertical: 4 },
  small: { horizontal: 10, vertical: 6 },
  medium: { horizontal: 14, vertical: 8 },
  large: { horizontal: 18, vertical: 10 },
} as const;

function colors(
  variant: string,
  destructive: boolean,
): { fill: string; hover: string; text: string; stroke?: string } {
  if (variant === "secondary") {
    return {
      fill: theme.surface,
      hover: theme.subtle,
      text: destructive ? theme.danger : theme.text,
      stroke: theme.borderStrong,
    };
  }
  if (variant === "tertiary") {
    return { fill: "#FFFFFF00", hover: theme.subtle, text: destructive ? theme.danger : theme.accentText };
  }
  return destructive
    ? { fill: theme.danger, hover: theme.dangerHover, text: "#FFFFFF" }
    : { fill: theme.accent, hover: theme.accentHover, text: theme.onAccent };
}

export const Button = defineComponent({
  name: "Button",
  description: "Clickable button",
  props: z.object({
    label: z.string(),
    action: action().optional(),
    variant: z.enum(["primary", "secondary", "tertiary"]).optional(),
    type: z.enum(["normal", "destructive"]).optional(),
    size: z.enum(["extra-small", "small", "medium", "large"]).optional(),
  }),
  component: ({ props, ui }) => {
    const variant = props.variant ?? "primary";
    const color = colors(variant, props.type === "destructive");
    const padding = paddings[props.size ?? "medium"] ?? paddings.medium;
    return (
      <AutoLayout
        padding={{ horizontal: padding.horizontal, vertical: space(padding.vertical) }}
        cornerRadius={theme.radius}
        fill={color.fill}
        stroke={color.stroke}
        hoverStyle={{ fill: color.hover }}
        // The returned promise keeps the widget alive until the action (e.g. a stream) is done.
        // Like the standard library, only a primary button validates its form first.
        onClick={() =>
          ui.triggerAction(props.label, props.action, { validate: variant === "primary" })
        }
      >
        <Text fontSize={13} fontWeight={600} fill={color.text}>
          {String(props.label ?? "")}
        </Text>
      </AutoLayout>
    );
  },
});

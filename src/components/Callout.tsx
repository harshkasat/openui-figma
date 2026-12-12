import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";

const { AutoLayout, Text } = figma.widget;

const tints = {
  info: "#E8EEFF",
  warning: "#FFF3D6",
  error: "#FDE7E7",
  success: "#E3F6EA",
} as const;

export const Callout = defineComponent({
  name: "Callout",
  description:
    "Callout banner. Optional visible is a reactive $boolean; click the callout to dismiss it (widgets cannot auto-dismiss on a timer).",
  props: z.object({
    variant: z.enum(["info", "warning", "error", "success", "neutral"]),
    title: z.string(),
    description: z.string(),
    visible: reactive(z.boolean().optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.stateField("visible", props.visible);
    if (field.isReactive && field.value !== true) return null;
    return (
      <AutoLayout
        direction="vertical"
        spacing={2}
        padding={12}
        cornerRadius={theme.radius}
        fill={props.variant === "neutral" ? theme.sunk : (tints[props.variant] ?? tints.info)}
        width="fill-parent"
        onClick={field.isReactive ? () => field.setValue(false) : undefined}
      >
        <Text fontSize={13} fontWeight={700} fill={theme.text} width="fill-parent">
          {String(props.title ?? "")}
        </Text>
        <Text fontSize={13} fill={theme.text} width="fill-parent">
          {String(props.description ?? "")}
        </Text>
      </AutoLayout>
    );
  },
});

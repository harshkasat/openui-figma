import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";
import { ContentChildUnion } from "./unions";

const { AutoLayout, Text } = figma.widget;

export const Modal = defineComponent({
  name: "Modal",
  description:
    "Modal dialog. open is a reactive $boolean binding — set to true to open, the X closes it. Put Form with buttons inside children.",
  props: z.object({
    title: z.string(),
    open: reactive(z.boolean().optional()),
    children: z.array(ContentChildUnion),
    size: z.enum(["sm", "md", "lg"]).optional(),
  }),
  component: ({ props, renderNode, ui }) => {
    const field = ui.stateField("open", props.open);
    if (field.value !== true) return null;
    // A widget cannot float above the canvas, so the dialog is an emphasized panel in the flow.
    return (
      <AutoLayout
        direction="vertical"
        spacing={theme.gap}
        padding={16}
        cornerRadius={12}
        fill={theme.surface}
        stroke={theme.accent}
        strokeWidth={2}
        width="fill-parent"
      >
        <AutoLayout width="fill-parent" verticalAlignItems="center">
          <Text fontSize={16} fontWeight={700} fill={theme.text} width="fill-parent">
            {String(props.title ?? "")}
          </Text>
          <AutoLayout padding={4} cornerRadius={6} hoverStyle={{ fill: theme.subtle }} onClick={() => field.setValue(false)}>
            <Text fontSize={14} fill={theme.muted}>
              ✕
            </Text>
          </AutoLayout>
        </AutoLayout>
        {renderNode(props.children)}
      </AutoLayout>
    );
  },
});

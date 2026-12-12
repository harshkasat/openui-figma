import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";

const { AutoLayout, Text } = figma.widget;

export const CardHeader = defineComponent({
  name: "CardHeader",
  description: "Header with optional title and subtitle",
  props: z.object({ title: z.string().optional(), subtitle: z.string().optional() }),
  component: ({ props }) => (
    <AutoLayout direction="vertical" spacing={2} width="fill-parent">
      {props.title ? (
        <Text fontSize={16} fontWeight={700} fill={theme.text} width="fill-parent">
          {String(props.title)}
        </Text>
      ) : null}
      {props.subtitle ? (
        <Text fontSize={12} fill={theme.muted} width="fill-parent">
          {String(props.subtitle)}
        </Text>
      ) : null}
    </AutoLayout>
  ),
});

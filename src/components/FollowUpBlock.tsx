import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { space, theme } from "./theme";

const { AutoLayout, Text } = figma.widget;

export const FollowUpItem = defineComponent({
  name: "FollowUpItem",
  description: "Clickable follow-up suggestion — when clicked, sends text as user message",
  props: z.object({ text: z.string() }),
  component: () => null,
});

export const FollowUpBlock = defineComponent({
  name: "FollowUpBlock",
  description: "List of clickable follow-up suggestions placed at the end of a response",
  props: z.object({ items: z.array(FollowUpItem.ref) }),
  component: ({ props, ui }) => (
    <AutoLayout direction="vertical" spacing={6} width="fill-parent">
      {(props.items ?? []).map((item, index) => {
        const text = String(item?.props?.text ?? "");
        return (
          <AutoLayout
            key={index}
            padding={{ horizontal: 12, vertical: space(8) }}
            cornerRadius={theme.radius}
            stroke={theme.border}
            fill={theme.surface}
            hoverStyle={{ fill: theme.subtle }}
            width="fill-parent"
            // No action: the label itself is sent to the assistant.
            onClick={() => ui.triggerAction(text)}
          >
            <Text fontSize={13} fontWeight={500} fill={theme.accentText} width="fill-parent">
              {text}
            </Text>
          </AutoLayout>
        );
      })}
    </AutoLayout>
  ),
});

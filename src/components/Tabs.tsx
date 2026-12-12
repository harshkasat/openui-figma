import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { space, theme } from "./theme";
import { ContentChildUnion } from "./unions";

const { AutoLayout, Text } = figma.widget;

export const TabItem = defineComponent({
  name: "TabItem",
  description: "value is unique id, trigger is tab label, content is array of components",
  props: z.object({ value: z.string(), trigger: z.string(), content: z.array(ContentChildUnion) }),
  component: () => null,
});

export const Tabs = defineComponent({
  name: "Tabs",
  description: "Tabbed container",
  props: z.object({ items: z.array(TabItem.ref) }),
  component: ({ props, renderNode, ui }) => {
    const items = (props.items ?? []).filter((item) => item?.props?.value != null);
    // The open tab is synced view state: everyone in the file sees the same tab.
    const [stored, setActive] = ui.viewState("tab", "");
    const active = items.find((item) => item.props.value === stored) ?? items[0];
    if (!active) return null;
    return (
      <AutoLayout direction="vertical" spacing={theme.gap} width="fill-parent">
        <AutoLayout spacing={2} padding={3} cornerRadius={theme.radius} fill={theme.subtle} wrap={true} width="fill-parent">
          {items.map((item) => (
            <AutoLayout
              key={item.props.value}
              padding={{ horizontal: 12, vertical: space(6) }}
              cornerRadius={Math.max(theme.radius - 2, 0)}
              fill={item === active ? theme.surface : theme.subtle}
              effect={item === active ? theme.shadow : undefined}
              hoverStyle={item === active ? undefined : { fill: theme.subtleHover }}
              onClick={() => setActive(item.props.value)}
            >
              <Text fontSize={12} fontWeight={item === active ? 600 : 500} fill={item === active ? theme.text : theme.muted}>
                {String(item.props.trigger ?? item.props.value)}
              </Text>
            </AutoLayout>
          ))}
        </AutoLayout>
        <AutoLayout direction="vertical" spacing={theme.gap} width="fill-parent">
          {renderNode(active.props.content)}
        </AutoLayout>
      </AutoLayout>
    );
  },
});

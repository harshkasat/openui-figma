import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";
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
      <AutoLayout direction="vertical" spacing={12} width="fill-parent">
        <AutoLayout spacing={4} padding={4} cornerRadius={theme.radius} fill={theme.sunk} wrap={true} width="fill-parent">
          {items.map((item) => (
            <AutoLayout
              key={item.props.value}
              padding={{ horizontal: 12, vertical: 6 }}
              cornerRadius={6}
              fill={item === active ? theme.surface : theme.sunk}
              onClick={() => setActive(item.props.value)}
            >
              <Text fontSize={13} fontWeight={item === active ? 600 : 400} fill={theme.text}>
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

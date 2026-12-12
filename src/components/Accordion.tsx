import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { space, theme } from "./theme";
import { ContentChildUnion } from "./unions";

const { AutoLayout, Rectangle, Text } = figma.widget;

export const AccordionItem = defineComponent({
  name: "AccordionItem",
  description: "value is unique id, trigger is section title",
  props: z.object({ value: z.string(), trigger: z.string(), content: z.array(ContentChildUnion) }),
  component: () => null,
});

export const Accordion = defineComponent({
  name: "Accordion",
  description: "Collapsible sections",
  props: z.object({ items: z.array(AccordionItem.ref) }),
  component: ({ props, renderNode, ui }) => {
    const items = (props.items ?? []).filter((item) => item?.props);
    if (items.length === 0) return null;
    // One section open at a time, the first by default; "" means all closed.
    const [open, setOpen] = ui.viewState("open", items[0].props.value);
    return (
      <AutoLayout direction="vertical" cornerRadius={theme.radius} stroke={theme.border} width="fill-parent">
        {items.map((item) => {
          const isOpen = item.props.value === open;
          return (
            <AutoLayout key={item.props.value} direction="vertical" width="fill-parent">
              {item === items[0] ? null : <Rectangle width="fill-parent" height={1} fill={theme.border} />}
              <AutoLayout
                padding={{ horizontal: theme.pad - 4, vertical: space(11) }}
                width="fill-parent"
                verticalAlignItems="center"
                fill={theme.surface}
                hoverStyle={{ fill: theme.subtle }}
                onClick={() => setOpen(isOpen ? "" : item.props.value)}
              >
                <Text fontSize={13} fontWeight={600} fill={theme.text} width="fill-parent">
                  {String(item.props.trigger ?? "")}
                </Text>
                <Text fontSize={11} fill={theme.muted}>
                  {isOpen ? "▴" : "▾"}
                </Text>
              </AutoLayout>
              {isOpen ? (
                <AutoLayout
                  direction="vertical"
                  spacing={theme.gap}
                  padding={{ horizontal: theme.pad - 4, bottom: theme.pad - 4, top: 2 }}
                  fill={theme.surface}
                  width="fill-parent"
                >
                  {renderNode(item.props.content)}
                </AutoLayout>
              ) : null}
            </AutoLayout>
          );
        })}
      </AutoLayout>
    );
  },
});

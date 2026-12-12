import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { inputFrame } from "./controls";
import { rulesSchema } from "./rules";
import { space, theme } from "./theme";

const { AutoLayout, Text } = figma.widget;

export const SelectItem = defineComponent({
  name: "SelectItem",
  description: "Option for Select",
  props: z.object({ value: z.string(), label: z.string() }),
  component: () => null,
});

export const Select = defineComponent({
  name: "Select",
  description: "Dropdown that picks one option. Bind `value` to a $variable to read it.",
  props: z.object({
    name: z.string(),
    items: z.array(SelectItem.ref),
    placeholder: z.string().optional(),
    rules: rulesSchema,
    value: reactive(z.string().optional()),
    size: z.enum(["small", "medium", "large"]).optional(),
  }),
  component: ({ props, ui }) => {
    const field = ui.field(props.name, props.value, props.rules);
    // Widgets have no overlays: the option list opens inline, and "open" is synced view state.
    const [open, setOpen] = ui.viewState("open", false);
    const items = (props.items ?? []).filter((item) => item?.props?.value);
    const selected = items.find((item) => item.props.value === field.value);
    return (
      <AutoLayout direction="vertical" spacing={4} width="fill-parent">
        <AutoLayout {...inputFrame(field.error ? "error" : open ? "active" : undefined)} width="fill-parent" verticalAlignItems="center" onClick={() => setOpen(!open)}>
          <Text fontSize={13} fill={selected ? theme.text : theme.muted} width="fill-parent">
            {selected ? selected.props.label || selected.props.value : props.placeholder || "Select..."}
          </Text>
          <Text fontSize={11} fill={theme.muted}>
            {open ? "▴" : "▾"}
          </Text>
        </AutoLayout>
        {open ? (
          <AutoLayout
            direction="vertical"
            padding={4}
            cornerRadius={theme.radius}
            fill={theme.surface}
            stroke={theme.border}
            effect={theme.shadow}
            width="fill-parent"
          >
            {items.map((item, index) => (
              <AutoLayout
                key={index}
                padding={{ horizontal: 8, vertical: space(6) }}
                cornerRadius={theme.radiusSmall}
                width="fill-parent"
                fill={item === selected ? theme.accentSoft : theme.surface}
                hoverStyle={{ fill: theme.subtle }}
                onClick={() => {
                  field.setValue(item.props.value);
                  setOpen(false);
                }}
              >
                <Text fontSize={13} fill={item === selected ? theme.accentText : theme.text} width="fill-parent">
                  {item.props.label || item.props.value}
                </Text>
              </AutoLayout>
            ))}
          </AutoLayout>
        ) : null}
      </AutoLayout>
    );
  },
});

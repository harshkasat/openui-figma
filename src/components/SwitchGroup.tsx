import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { checkedByName } from "./CheckBoxGroup";
import { OptionRow, SwitchMark } from "./controls";

const { AutoLayout } = figma.widget;

export const SwitchItem = defineComponent({
  name: "SwitchItem",
  description: "Individual switch toggle",
  props: z.object({
    label: z.string().optional(),
    description: z.string().optional(),
    name: z.string(),
    defaultChecked: z.boolean().optional(),
  }),
  component: () => null,
});

export const SwitchGroup = defineComponent({
  name: "SwitchGroup",
  description: "Group of switch toggles",
  props: z.object({
    name: z.string(),
    items: z.array(SwitchItem.ref),
    variant: z.enum(["clear", "card", "sunk"]).optional(),
    value: reactive(z.record(z.string(), z.boolean()).optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.stateField(props.name, props.value);
    const items = props.items ?? [];
    if (items.length === 0) return null;
    const checked = checkedByName(items, field.value);
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {items.map((item, index) => (
          <OptionRow
            key={index}
            mark={<SwitchMark checked={checked[item.props.name]} />}
            label={item.props.label}
            description={item.props.description}
            onClick={() =>
              field.setValue({ ...checked, [item.props.name]: !checked[item.props.name] })
            }
          />
        ))}
      </AutoLayout>
    );
  },
});

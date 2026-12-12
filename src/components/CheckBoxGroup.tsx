import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { CheckMark, OptionRow } from "./controls";
import { rulesSchema } from "./rules";

const { AutoLayout } = figma.widget;

type ToggleItem = { props: { name: string; defaultChecked?: boolean } };

/** Each item's checked state: what is stored, else the item's default. */
export function checkedByName(items: ToggleItem[], stored: unknown): Record<string, boolean> {
  const saved = (stored && typeof stored === "object" ? stored : {}) as Record<string, boolean>;
  return Object.fromEntries(
    items.map((item) => [item.props.name, saved[item.props.name] ?? item.props.defaultChecked ?? false]),
  );
}

export const CheckBoxItem = defineComponent({
  name: "CheckBoxItem",
  description: "Option for CheckBoxGroup",
  props: z.object({
    label: z.string(),
    description: z.string(),
    name: z.string(),
    defaultChecked: z.boolean().optional(),
  }),
  component: () => null,
});

export const CheckBoxGroup = defineComponent({
  name: "CheckBoxGroup",
  description: "Checkboxes; the value is a map of item name to checked.",
  props: z.object({
    name: z.string(),
    items: z.array(CheckBoxItem.ref),
    rules: rulesSchema,
    value: reactive(z.record(z.string(), z.boolean()).optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.field(props.name, props.value, props.rules);
    const items = props.items ?? [];
    if (items.length === 0) return null;
    const checked = checkedByName(items, field.value);
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {items.map((item, index) => (
          <OptionRow
            key={index}
            mark={<CheckMark checked={checked[item.props.name]} />}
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

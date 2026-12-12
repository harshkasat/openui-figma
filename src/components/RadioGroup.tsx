import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { OptionRow, RadioMark } from "./controls";
import { rulesSchema } from "./rules";

const { AutoLayout } = figma.widget;

export const RadioItem = defineComponent({
  name: "RadioItem",
  description: "Option for RadioGroup",
  props: z.object({ label: z.string(), description: z.string(), value: z.string() }),
  component: () => null,
});

export const RadioGroup = defineComponent({
  name: "RadioGroup",
  description: "Picks exactly one of several options.",
  props: z.object({
    name: z.string(),
    items: z.array(RadioItem.ref),
    defaultValue: z.string().optional(),
    rules: rulesSchema,
    value: reactive(z.string().optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.field(props.name, props.value, props.rules);
    const value = field.value ?? props.defaultValue;
    const items = props.items ?? [];
    if (items.length === 0) return null;
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {items.map((item, index) => (
          <OptionRow
            key={index}
            mark={<RadioMark checked={item.props.value === value} />}
            label={item.props.label}
            description={item.props.description}
            onClick={() => field.setValue(item.props.value)}
          />
        ))}
      </AutoLayout>
    );
  },
});

import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { inputFrame } from "./controls";
import { rulesSchema } from "./rules";
import { theme } from "./theme";

const { Input } = figma.widget;

export const TextArea = defineComponent({
  name: "TextArea",
  description: "Multi-line text field.",
  props: z.object({
    name: z.string(),
    placeholder: z.string().optional(),
    rows: z.number().optional(),
    rules: rulesSchema,
    value: reactive(z.string().optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.field(props.name, props.value, props.rules);
    return (
      <Input
        value={field.value == null ? "" : String(field.value)}
        placeholder={props.placeholder ?? ""}
        onTextEditEnd={(event) => field.setValue(event.characters)}
        fontSize={13}
        fill={theme.text}
        width="fill-parent"
        inputBehavior="multiline"
        inputFrameProps={{ ...inputFrame(field.error ? "error" : undefined), minHeight: (props.rows ?? 3) * 20 + 16 }}
      />
    );
  },
});

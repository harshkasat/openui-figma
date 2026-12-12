import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { inputFrame } from "./controls";
import { rulesSchema } from "./rules";
import { theme } from "./theme";

const { Input: WidgetInput } = figma.widget;

export const Input = defineComponent({
  name: "Input",
  description: "Single-line text field. Bind `value` to a $variable to read what was typed.",
  props: z.object({
    name: z.string(),
    placeholder: z.string().optional(),
    type: z.enum(["text", "email", "password", "number", "url"]).optional(),
    rules: rulesSchema,
    value: reactive(z.string().optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.field(props.name, props.value, props.rules);
    const text = field.value == null ? "" : String(field.value);
    return (
      <WidgetInput
        // Widgets cannot mask typing; a stored password is at least not drawn.
        value={props.type === "password" ? "•".repeat(text.length) : text}
        placeholder={props.placeholder ?? ""}
        onTextEditEnd={(event) => field.setValue(event.characters)}
        fontSize={13}
        fill={theme.text}
        width="fill-parent"
        inputBehavior="truncate"
        inputFrameProps={inputFrame(field.error ? "error" : undefined)}
      />
    );
  },
});

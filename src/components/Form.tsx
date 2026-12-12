import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { Buttons } from "./Buttons";
import { CheckBoxGroup } from "./CheckBoxGroup";
import { Chips, OptionCards } from "./extra/Chips";
import { DatePicker } from "./extra/DatePicker";
import { Input } from "./Input";
import { RadioGroup } from "./RadioGroup";
import { Select } from "./Select";
import { Slider } from "./Slider";
import { TextArea } from "./TextArea";
import { theme } from "./theme";

const { AutoLayout, Text } = figma.widget;

export const Label = defineComponent({
  name: "Label",
  description: "Text label",
  props: z.object({ text: z.string() }),
  component: ({ props }) => (
    <Text fontSize={12} fontWeight={600} fill={theme.text} width="fill-parent">
      {String(props.text ?? "")}
    </Text>
  ),
});

export const FormControl = defineComponent({
  name: "FormControl",
  description: "Field with label, input component, and optional hint text",
  props: z.object({
    label: z.string(),
    input: z.union([
      Input.ref,
      TextArea.ref,
      Select.ref,
      DatePicker.ref,
      Slider.ref,
      CheckBoxGroup.ref,
      RadioGroup.ref,
      Chips.ref,
      OptionCards.ref,
    ]),
    hint: z.string().optional(),
  }),
  component: ({ props, renderNode, ui }) => {
    const input = props.input?.props as { name?: string; rules?: { required?: boolean } } | undefined;
    const error = input?.name ? ui.fieldError(input.name) : undefined;
    return (
      <AutoLayout direction="vertical" spacing={6} width="fill-parent">
        <Text fontSize={12} fontWeight={600} fill={theme.text} width="fill-parent">
          {String(props.label ?? "") + (input?.rules?.required ? " *" : "")}
        </Text>
        {renderNode(props.input)}
        {error ? (
          <Text fontSize={11} fontWeight={500} fill={theme.danger} width="fill-parent">
            {error}
          </Text>
        ) : props.hint ? (
          <Text fontSize={11} fill={theme.muted} width="fill-parent">
            {String(props.hint)}
          </Text>
        ) : null}
      </AutoLayout>
    );
  },
});

export const Form = defineComponent({
  name: "Form",
  description: "Form container with fields and explicit action buttons",
  props: z.object({
    name: z.string(),
    buttons: Buttons.ref,
    fields: z.array(FormControl.ref).default([]),
  }),
  component: ({ props, renderNode }) => (
    // Fields render first, so they are registered for validation before a button can be clicked.
    <AutoLayout direction="vertical" spacing={theme.gaps.l} width="fill-parent">
      {renderNode(props.fields, { form: props.name })}
      {renderNode(props.buttons, { form: props.name })}
    </AutoLayout>
  ),
});

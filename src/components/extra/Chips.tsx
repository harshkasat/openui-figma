import { isElementNode } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { Icon } from "../content/Icon";
import { Image } from "../content/Media";
import { PropReader } from "../content/PropReader";
import { rulesSchema } from "../rules";
import { theme } from "../theme";
import { SelectionField } from "./SelectionField";

const { AutoLayout, Text } = figma.widget;

function errorText(message: string | undefined) {
  return message ? (
    <Text fontSize={12} fill={theme.danger} width="fill-parent">
      {message}
    </Text>
  ) : null;
}

/** The options of a selection field that have a value (an option still streaming in has none). */
function optionsOf(items: unknown): PropReader[] {
  return (Array.isArray(items) ? items : [])
    .filter(isElementNode)
    .map(PropReader.ofElement)
    .filter((item) => item.text("value") !== "");
}

export const ChipItem = defineComponent({
  name: "ChipItem",
  description: "A single selectable chip inside a Chips group, with a value, label and optional icon.",
  props: z.object({
    value: z.string(),
    label: z.string(),
    icon: z.optional(Icon.ref),
    disabled: z.boolean().optional(),
  }),
  component: () => null,
});

export const Chips = defineComponent({
  name: "Chips",
  description:
    "A form field of compact selectable chips for choosing one or many short options; the selection is stored under `name`.",
  props: z.object({
    name: z.string(),
    type: z.enum(["single", "multiple"]).default("multiple"),
    items: z.array(ChipItem.ref).default([]),
    rules: rulesSchema,
    defaultValue: z.union([z.string(), z.array(z.string())]).optional(),
  }),
  component: ({ props, renderNode, ui }) => {
    const selection = new SelectionField(ui, "Chips", props, "multiple");
    return (
      <AutoLayout direction="vertical" spacing={4} width="fill-parent">
        <AutoLayout spacing={6} wrap={true} width="fill-parent">
          {optionsOf(props.items).map((item, index) => {
            const value = item.text("value");
            const on = selection.has(value);
            const disabled = item.value("disabled") === true;
            return (
              <AutoLayout
                key={index}
                spacing={4}
                padding={{ horizontal: 10, vertical: 5 }}
                cornerRadius={Math.min(theme.pill, 14)}
                verticalAlignItems="center"
                fill={on ? theme.accent : theme.surface}
                stroke={on ? theme.accent : theme.border}
                opacity={disabled ? 0.5 : 1}
                onClick={disabled ? undefined : () => selection.toggle(value)}
              >
                {renderNode(item.value("icon"))}
                <Text fontSize={12} fontWeight={500} fill={on ? theme.onAccent : theme.text}>
                  {item.text("label") || value}
                </Text>
              </AutoLayout>
            );
          })}
        </AutoLayout>
        {errorText(selection.error)}
      </AutoLayout>
    );
  },
});

export const OptionCard = defineComponent({
  name: "OptionCard",
  description:
    "A single selectable card inside an OptionCards group, with a value, title, optional subtitle and an optional Icon or Image on top.",
  props: z.object({
    value: z.string(),
    title: z.string(),
    subtitle: z.string().optional(),
    topContent: z.union([Icon.ref, Image.ref]).optional(),
    disabled: z.boolean().optional(),
  }),
  component: () => null,
});

export const OptionCards = defineComponent({
  name: "OptionCards",
  description:
    "A form field of selectable cards (title, optional subtitle, optional icon or image) laid out in a responsive grid for choosing one or many options; the selection is stored under `name`.",
  props: z.object({
    name: z.string(),
    type: z.enum(["single", "multiple"]).default("single"),
    items: z.array(OptionCard.ref).default([]),
    rules: rulesSchema,
    defaultValue: z.union([z.string(), z.array(z.string())]).optional(),
  }),
  component: ({ props, renderNode, ui }) => {
    const selection = new SelectionField(ui, "OptionCards", props, "single");
    const options = optionsOf(props.items);
    const rows: PropReader[][] = [];
    options.forEach((option, index) => {
      if (index % 2 === 0) rows.push([]);
      rows[rows.length - 1].push(option);
    });
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {rows.map((row, rowIndex) => (
          <AutoLayout key={rowIndex} spacing={8} width="fill-parent">
            {row.map((item, index) => {
              const value = item.text("value");
              const on = selection.has(value);
              const disabled = item.value("disabled") === true;
              return (
                <AutoLayout
                  key={index}
                  direction="vertical"
                  spacing={6}
                  padding={12}
                  cornerRadius={theme.radiusLarge}
                  width="fill-parent"
                  fill={on ? theme.accentSoft : theme.surface}
                  stroke={on ? theme.accent : theme.border}
                  strokeWidth={on ? 2 : 1}
                  opacity={disabled ? 0.5 : 1}
                  onClick={disabled ? undefined : () => selection.toggle(value)}
                >
                  {renderNode(item.value("topContent"))}
                  <Text fontSize={13} fontWeight={600} fill={theme.text} width="fill-parent">
                    {item.text("title") || value}
                  </Text>
                  {item.text("subtitle") ? (
                    <Text fontSize={12} fill={theme.muted} width="fill-parent">
                      {item.text("subtitle")}
                    </Text>
                  ) : null}
                </AutoLayout>
              );
            })}
            {row.length === 1 ? <AutoLayout width="fill-parent" height={1} /> : null}
          </AutoLayout>
        ))}
        {errorText(selection.error)}
      </AutoLayout>
    );
  },
});

import { action, type ActionPlan } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { Button } from "../Button";
import { theme } from "../theme";
import { icons } from "./IconCatalog";
import { markdownView } from "./Markdown";
import { PropReader } from "./PropReader";
import { picture, titleStack } from "./shared";

const { AutoLayout, Rectangle, SVG, Text } = figma.widget;

/** A round badge with a position number, for steps and numbered lists. */
function numberBadge(position: number, filled: boolean) {
  return (
    <AutoLayout
      width={22}
      height={22}
      cornerRadius={11}
      fill={filled ? theme.accent : theme.subtle}
      horizontalAlignItems="center"
      verticalAlignItems="center"
    >
      <Text fontSize={11} fontWeight={700} fill={filled ? theme.onAccent : theme.text}>
        {position}
      </Text>
    </AutoLayout>
  );
}

export const StepsItem = defineComponent({
  name: "StepsItem",
  description: "title and details text for one step",
  props: z.object({
    title: z.string(),
    details: z.string(),
  }),
  component: () => null,
});

export const Steps = defineComponent({
  name: "Steps",
  description: "Step-by-step guide",
  props: z.object({
    items: z.array(StepsItem.ref),
  }),
  component: ({ props }) => (
    <AutoLayout direction="vertical" spacing={12} width="fill-parent">
      {new PropReader(props).list("items").map((item, index) => {
        const step = PropReader.ofElement(item);
        return (
          <AutoLayout key={index} spacing={10} width="fill-parent">
            {numberBadge(index + 1, true)}
            <AutoLayout direction="vertical" spacing={2} width="fill-parent">
              <Text fontSize={14} fontWeight={600} fill={theme.text} width="fill-parent">
                {step.text("title")}
              </Text>
              {markdownView(step.text("details"), { fontSize: 13, fontWeight: 400, fill: theme.muted })}
            </AutoLayout>
          </AutoLayout>
        );
      })}
    </AutoLayout>
  ),
});

export const ListItem = defineComponent({
  name: "ListItem",
  description:
    "Item in a ListBlock — displays a title with an optional subtitle and image. When action is provided, the item becomes clickable.",
  props: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    image: z.object({ src: z.string(), alt: z.string() }).optional(),
    actionLabel: z.string().optional(),
    action: action().optional(),
  }),
  component: () => null,
});

export const ListBlock = defineComponent({
  name: "ListBlock",
  description:
    "A list of items with number or image indicators. Each item can optionally have an action. size small renders a compact list.",
  props: z.object({
    items: z.array(ListItem.ref),
    variant: z.enum(["number", "image"]).optional(),
    size: z.enum(["default", "small"]).optional(),
  }),
  component: ({ props, ui }) => (
    <AutoLayout direction="vertical" spacing={props.size === "small" ? 2 : 6} width="fill-parent">
      {new PropReader(props).list("items").map((element, index) => {
        const item = PropReader.ofElement(element);
        const title = item.text("title");
        const image = new PropReader(item.value("image"));
        const itemAction = item.value("action") as ActionPlan | undefined;
        const click = itemAction
          ? { onClick: () => ui.triggerAction(title, itemAction), hoverStyle: { fill: theme.subtle } }
          : {};
        return (
          <AutoLayout
            key={index}
            spacing={10}
            padding={{ horizontal: 6, vertical: 6 }}
            cornerRadius={theme.radius}
            fill={theme.surface}
            verticalAlignItems="center"
            width="fill-parent"
            {...click}
          >
            {props.variant === "image"
              ? picture(image.value("src"), image.text("alt"), 36, 36)
              : numberBadge(index + 1, false)}
            {titleStack(title, item.text("subtitle"), false)}
            {itemAction && item.text("actionLabel") ? (
              <Text fontSize={12} fill={theme.muted}>
                {item.text("actionLabel")}
              </Text>
            ) : null}
            {itemAction ? <SVG src={icons.svg("chevron-right", "", 16, theme.muted)} /> : null}
          </AutoLayout>
        );
      })}
    </AutoLayout>
  ),
});

const entityRowProps = z.object({
  left: z.string(),
  right: z.string(),
  rightVariant: z.enum(["text", "number"]).default("text"),
});

function entityRow(row: unknown, fontSize: number, strong: boolean, key?: number) {
  const read = new PropReader(row);
  return (
    <AutoLayout key={key} spacing={12} padding={{ vertical: 4 }} width="fill-parent">
      <Text
        fontSize={fontSize}
        fontWeight={strong ? 700 : 400}
        fill={strong ? theme.text : theme.muted}
        width="fill-parent"
      >
        {read.text("left")}
      </Text>
      <Text
        fontSize={fontSize}
        fontWeight={strong ? 700 : 500}
        fill={theme.text}
        width="fill-parent"
        horizontalAlignText="right"
      >
        {read.text("right")}
      </Text>
    </AutoLayout>
  );
}

const rule = () => <Rectangle width="fill-parent" height={1} fill={theme.border} />;

export const EntityList = defineComponent({
  name: "EntityList",
  description:
    "Two-column key/value rows (left label, right value). size 'default' supports optional header and footer rows.",
  props: z.object({
    rows: z.array(entityRowProps).default([]),
    size: z.enum(["small", "default"]).default("default"),
    header: entityRowProps.optional(),
    footer: entityRowProps.optional(),
  }),
  component: ({ props }) => {
    const small = props.size === "small";
    const fontSize = small ? 12 : 13;
    return (
      <AutoLayout direction="vertical" spacing={2} width="fill-parent">
        {!small && props.header ? [entityRow(props.header, fontSize, true), rule()] : null}
        {new PropReader(props).list("rows").map((row, index) => entityRow(row, fontSize, false, index))}
        {!small && props.footer ? [rule(), entityRow(props.footer, fontSize, true)] : null}
      </AutoLayout>
    );
  },
});

export const FollowUpItem = defineComponent({
  name: "FollowUpItem",
  description: "Clickable follow-up suggestion — when clicked, sends text as user message",
  props: z.object({
    text: z.string(),
  }),
  component: () => null,
});

export const FollowUpBlock = defineComponent({
  name: "FollowUpBlock",
  description: "List of clickable follow-up suggestions placed at the end of a response",
  props: z.object({
    items: z.array(FollowUpItem.ref),
  }),
  component: ({ props, ui }) => (
    <AutoLayout direction="vertical" spacing={6} width="fill-parent">
      {new PropReader(props).list("items").map((item, index) => {
        const text = PropReader.ofElement(item).text("text");
        return (
          <AutoLayout
            key={index}
            spacing={8}
            padding={{ horizontal: 10, vertical: 8 }}
            cornerRadius={theme.radius}
            fill={theme.subtle}
            hoverStyle={{ fill: theme.subtleHover }}
            verticalAlignItems="center"
            width="fill-parent"
            // No action: the runtime sends the text to the assistant as the next user message.
            onClick={() => ui.triggerAction(text)}
          >
            <Text fontSize={13} fill={theme.text} width="fill-parent">
              {text}
            </Text>
            <SVG src={icons.svg("arrow-right", "", 14, theme.muted)} />
          </AutoLayout>
        );
      })}
    </AutoLayout>
  ),
});

export const Buttons = defineComponent({
  name: "Buttons",
  description: 'Group of Button components. direction: "row" (default) | "column".',
  props: z.object({
    buttons: z.array(Button.ref),
    direction: z.enum(["row", "column"]).optional(),
  }),
  component: ({ props, renderNode }) =>
    props.direction === "column" ? (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {renderNode(props.buttons)}
      </AutoLayout>
    ) : (
      <AutoLayout spacing={8} wrap width="fill-parent">
        {renderNode(props.buttons)}
      </AutoLayout>
    ),
});

export const SectionItem = defineComponent({
  name: "SectionItem",
  description: "Section with a label and content — used inside SectionBlock",
  props: z.object({
    value: z.string(),
    trigger: z.string(),
    content: z.array(z.any()),
  }),
  component: () => null,
});

export const SectionBlock = defineComponent({
  name: "SectionBlock",
  description: "Titled sections, one after another. Use SectionItem for each section.",
  props: z.object({
    sections: z.array(SectionItem.ref),
    isFoldable: z.boolean().optional(),
  }),
  // Sections are always open: folding needs per-widget UI state, which this slice does not hold.
  component: ({ props, renderNode }) => (
    <AutoLayout direction="vertical" spacing={14} width="fill-parent">
      {new PropReader(props).list("sections").map((element, index) => {
        const section = PropReader.ofElement(element);
        return (
          <AutoLayout key={index} direction="vertical" spacing={8} width="fill-parent">
            <Text fontSize={14} fontWeight={700} fill={theme.text} width="fill-parent">
              {section.text("trigger")}
            </Text>
            {renderNode(section.list("content"))}
          </AutoLayout>
        );
      })}
    </AutoLayout>
  ),
});

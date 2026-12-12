import { action, type ActionPlan } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { theme } from "../theme";
import { icons } from "./IconCatalog";
import { tones, type Tone } from "./palette";
import { PropReader } from "./PropReader";
import { titleStack } from "./shared";

const { AutoLayout, SVG, Text } = figma.widget;

export const Icon = defineComponent({
  name: "Icon",
  description:
    "A lucide icon by kebab-case name (e.g. 'circle-check'). Optional category picks a topical fallback when the name doesn't resolve.",
  props: z.object({
    name: z.string(),
    category: z.string().optional(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    if (!read.text("name")) return null;
    return <SVG src={icons.svg(read.text("name"), read.text("category"), 16, theme.text)} />;
  },
});

/** The SVG for an `Icon` sub-component, or null while it has no name yet. */
function iconOf(icon: PropReader, size: number, color: string) {
  if (!icon.text("name")) return null;
  return <SVG src={icons.svg(icon.text("name"), icon.text("category"), size, color)} />;
}

const tagSizes: Record<string, { fontSize: number; horizontal: number; vertical: number }> = {
  sm: { fontSize: 11, horizontal: 6, vertical: 2 },
  md: { fontSize: 12, horizontal: 8, vertical: 3 },
  lg: { fontSize: 13, horizontal: 10, vertical: 4 },
};

/** One pill. `sized` is the reader of the props that carry the `size`. */
function tagView(text: string, tone: Tone, sized: PropReader, icon?: PropReader, key?: number) {
  const size = sized.pick("size", tagSizes, "md");
  return (
    <AutoLayout
      key={key}
      spacing={4}
      padding={{ horizontal: size.horizontal, vertical: size.vertical }}
      cornerRadius={theme.radiusSmall}
      fill={tone.bg}
      verticalAlignItems="center"
    >
      {icon ? iconOf(icon, size.fontSize, tone.fg) : null}
      <Text fontSize={size.fontSize} fontWeight={500} fill={tone.fg}>
        {text}
      </Text>
    </AutoLayout>
  );
}

export const Tag = defineComponent({
  name: "Tag",
  description: "Styled tag/badge with optional Icon and variant",
  props: z.object({
    text: z.string(),
    icon: z.optional(Icon.ref),
    size: z.enum(["sm", "md", "lg"]).optional(),
    variant: z.enum(["neutral", "info", "success", "warning", "danger"]).optional(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    return tagView(read.text("text"), read.pick("variant", tones, "neutral"), read, read.child("icon"));
  },
});

export const TagBlock = defineComponent({
  name: "TagBlock",
  description: "tags is an array of strings; optional size sm | md | lg",
  props: z.object({
    tags: z.array(z.string()),
    size: z.enum(["sm", "md", "lg"]).optional(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    return (
      <AutoLayout spacing={6} wrap width="fill-parent">
        {read.list("tags").map((tag, index) => tagView(String(tag), tones.neutral, read, undefined, index))}
      </AutoLayout>
    );
  },
});

const badgeLooks = (): Record<string, { bg: string; fg: string }> => ({
  ...tones,
  inverted: { bg: theme.text, fg: theme.surface },
  filled: { bg: theme.accent, fg: theme.onAccent },
  soft: { bg: theme.accentSoft, fg: theme.accentText },
});

const badgeSizes: Record<string, number> = { xs: 20, s: 24, sm: 24, m: 32, md: 32, l: 40, lg: 40, xl: 48 };

export const IconText = defineComponent({
  name: "IconText",
  description:
    "An icon badge with a title and optional subtitle, laid out horizontally or vertically. iconVariant sets the badge color.",
  props: z.object({
    icon: Icon.ref,
    iconVariant: z
      .enum(["neutral", "info", "success", "warning", "danger", "inverted", "filled", "soft"])
      .default("neutral"),
    iconSize: z.enum(["xs", "s", "m", "l", "xl", "sm", "md", "lg"]).default("m"),
    title: z.string(),
    subtitle: z.string().optional(),
    bold: z.boolean().default(false),
    layout: z.enum(["horizontal", "vertical"]).default("horizontal"),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    const look = read.pick("iconVariant", badgeLooks(), "neutral");
    const size = read.pick("iconSize", badgeSizes, "m");
    const vertical = props.layout === "vertical";
    return (
      <AutoLayout
        direction={vertical ? "vertical" : "horizontal"}
        spacing={10}
        verticalAlignItems={vertical ? "start" : "center"}
        width="fill-parent"
      >
        <AutoLayout
          width={size}
          height={size}
          cornerRadius={theme.radius}
          fill={look.bg}
          horizontalAlignItems="center"
          verticalAlignItems="center"
        >
          {iconOf(read.child("icon"), size / 2, look.fg)}
        </AutoLayout>
        {titleStack(read.text("title"), read.text("subtitle"), props.bold === true)}
      </AutoLayout>
    );
  },
});

const buttonLooks = (): Record<string, { fill: string; hover: string; fg: string }> => ({
  primary: { fill: theme.accent, hover: theme.accentHover, fg: theme.onAccent },
  secondary: { fill: theme.subtle, hover: theme.subtleHover, fg: theme.text },
  tertiary: { fill: theme.surface, hover: theme.subtle, fg: theme.text },
});

const buttonSizes: Record<string, number> = { "extra-small": 24, small: 28, medium: 32, large: 40 };

export const IconButton = defineComponent({
  name: "IconButton",
  description:
    "Icon-only button. name is the accessible label and the action label; icon is an Icon; action fires on click.",
  props: z.object({
    name: z.string(),
    icon: Icon.ref,
    action: action().optional(),
    variant: z.enum(["primary", "secondary", "tertiary"]).optional(),
    size: z.enum(["extra-small", "small", "medium", "large"]).optional(),
    shape: z.enum(["square", "circle"]).optional(),
  }),
  component: ({ props, ui }) => {
    const read = new PropReader(props);
    const look = read.pick("variant", buttonLooks(), "secondary");
    const size = read.pick("size", buttonSizes, "medium");
    const label = read.text("name");
    return (
      <AutoLayout
        width={size}
        height={size}
        cornerRadius={props.shape === "circle" ? size / 2 : theme.radius}
        fill={look.fill}
        hoverStyle={{ fill: look.hover }}
        horizontalAlignItems="center"
        verticalAlignItems="center"
        tooltip={label || undefined}
        // The returned promise keeps the widget alive until the action (e.g. a stream) is done.
        onClick={() => ui.triggerAction(label, props.action as ActionPlan | undefined)}
      >
        {iconOf(read.child("icon"), size / 2, look.fg)}
      </AutoLayout>
    );
  },
});

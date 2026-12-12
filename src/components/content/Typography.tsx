import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { theme } from "../theme";
import { codeView, markdownView, type TextStyle } from "./Markdown";
import { tones } from "./palette";
import { PropReader } from "./PropReader";

const { AutoLayout, Rectangle, Text } = figma.widget;

export const CardHeader = defineComponent({
  name: "CardHeader",
  description: "Header with optional title and subtitle",
  props: z.object({
    title: z.string().optional(),
    subtitle: z.string().optional(),
  }),
  component: ({ props }) => headerView(new PropReader(props), "title", "subtitle", 16),
});

export const InlineHeader = defineComponent({
  name: "InlineHeader",
  description: "Compact section heading with an optional one-line description, for use inside cards.",
  props: z.object({
    heading: z.string(),
    description: z.string().optional(),
  }),
  component: ({ props }) => headerView(new PropReader(props), "heading", "description", 14),
});

function headerView(read: PropReader, titleKey: string, subtitleKey: string, fontSize: number) {
  const title = read.text(titleKey);
  const subtitle = read.text(subtitleKey);
  if (!title && !subtitle) return null;
  return (
    <AutoLayout direction="vertical" spacing={2} width="fill-parent">
      {title ? (
        <Text fontSize={fontSize} fontWeight={700} fill={theme.text} width="fill-parent">
          {title}
        </Text>
      ) : null}
      {subtitle ? (
        <Text fontSize={fontSize - 3} fill={theme.muted} width="fill-parent">
          {subtitle}
        </Text>
      ) : null}
    </AutoLayout>
  );
}

const body = (fontSize: number, fontWeight: TextStyle["fontWeight"] = 400): TextStyle => ({
  fontSize,
  fontWeight,
  // A getter: the text colour follows the designer's tokens.
  get fill() {
    return theme.text;
  },
});

const textContentSizes: Record<string, TextStyle> = {
  small: body(12),
  default: body(14),
  large: body(16),
  "small-heavy": body(12, 600),
  "large-heavy": body(18, 700),
};

export const TextContent = defineComponent({
  name: "TextContent",
  description:
    'Text block. Supports markdown. Optional size: "small" | "default" | "large" | "small-heavy" | "large-heavy".',
  props: z.object({
    text: z.string(),
    size: z.enum(["small", "default", "large", "small-heavy", "large-heavy"]).optional(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    return markdownView(read.text("text"), read.pick("size", textContentSizes, "default"));
  },
});

export const MarkDownRenderer = defineComponent({
  name: "MarkDownRenderer",
  description: "Renders markdown text with optional container variant",
  props: z.object({
    textMarkdown: z.string(),
    variant: z.enum(["clear", "card", "sunk"]).optional(),
  }),
  component: ({ props }) => {
    const content = markdownView(new PropReader(props).text("textMarkdown"), body(14));
    if (!content || !props.variant || props.variant === "clear") return content;
    const sunk = props.variant === "sunk";
    return (
      <AutoLayout
        padding={12}
        cornerRadius={theme.radius}
        fill={sunk ? theme.subtle : theme.surface}
        stroke={sunk ? undefined : theme.border}
        width="fill-parent"
      >
        {content}
      </AutoLayout>
    );
  },
});

export const CodeBlock = defineComponent({
  name: "CodeBlock",
  description: "Syntax-highlighted code block",
  props: z.object({
    language: z.string(),
    codeString: z.string(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    return codeView(read.text("codeString"), read.text("language"));
  },
});

export const Separator = defineComponent({
  name: "Separator",
  description: "Visual divider between content sections",
  props: z.object({
    orientation: z.enum(["horizontal", "vertical"]).optional(),
    decorative: z.boolean().optional(),
  }),
  component: ({ props }) =>
    props.orientation === "vertical" ? (
      <Rectangle width={1} height="fill-parent" fill={theme.border} />
    ) : (
      <Rectangle width="fill-parent" height={1} fill={theme.border} />
    ),
});

/**
 * A new schema object per component: lang-core names a component by its props object, so BoldText
 * and Text must not share one.
 */
const textBlockProps = () =>
  z.object({
    variant: z.enum(["text", "number"]).default("text"),
    value: z.string(),
    subtext: z.string().optional(),
    subtextVariant: z.enum(["text", "number", "metric"]).default("text"),
    size: z.enum(["xs", "sm", "md", "lg"]).default("sm"),
  });

const textBlockSizes: Record<string, number> = { xs: 12, sm: 14, md: 16, lg: 20 };

/** A value line with optional subtext; a "metric" subtext is green after "+" and red after "-". */
function textBlockView(props: unknown, fontWeight: 400 | 700) {
  const read = new PropReader(props);
  const fontSize = read.pick("size", textBlockSizes, "sm");
  const subtext = read.text("subtext");
  const metric = read.text("subtextVariant") === "metric";
  const subtextFill =
    metric && subtext.startsWith("+") ? tones.success.fg : metric && subtext.startsWith("-") ? tones.danger.fg : theme.muted;
  return (
    <AutoLayout direction="vertical" spacing={2} width="fill-parent">
      <Text fontSize={fontSize} fontWeight={fontWeight} fill={theme.text} width="fill-parent">
        {read.text("value")}
      </Text>
      {subtext ? (
        <Text fontSize={Math.max(fontSize - 2, 11)} fill={subtextFill} width="fill-parent">
          {subtext}
        </Text>
      ) : null}
    </AutoLayout>
  );
}

export const BoldText = defineComponent({
  name: "BoldText",
  description:
    "Emphasized (bold) text line with optional subtext. subtextVariant 'metric' colors a leading +/- subtext green/red.",
  props: textBlockProps(),
  component: ({ props }) => textBlockView(props, 700),
});

/**
 * The standard library's `Text(variant, value, subtext, subtextVariant, size)`, registered
 * from the extra folder's index.
 */
export const StandardText = defineComponent({
  name: "Text",
  description:
    "Plain text line with optional subtext. subtextVariant 'metric' colors a leading +/- subtext green/red.",
  props: textBlockProps(),
  component: ({ props }) => textBlockView(props, 400),
});

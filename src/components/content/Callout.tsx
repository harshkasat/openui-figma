import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { theme } from "../theme";
import { icons } from "./IconCatalog";
import { markdownView } from "./Markdown";
import { tones, type Tone } from "./palette";
import { PropReader } from "./PropReader";

const { AutoLayout, SVG, Text } = figma.widget;

interface CalloutLook {
  tone: Tone;
  icon: string;
}

const looks: Record<string, CalloutLook> = {
  info: {
    get tone() {
      return tones.info;
    },
    icon: "info",
  },
  success: { tone: tones.success, icon: "circle-check" },
  warning: { tone: tones.warning, icon: "triangle-alert" },
  error: { tone: tones.danger, icon: "circle-x" },
  danger: { tone: tones.danger, icon: "circle-x" },
  neutral: {
    get tone() {
      return tones.neutral;
    },
    icon: "info",
  },
};

function calloutView(look: CalloutLook, title: string, description: string, onDismiss?: () => void) {
  const { tone } = look;
  return (
    <AutoLayout
      spacing={10}
      padding={12}
      cornerRadius={theme.radius}
      fill={tone.bg}
      stroke={tone.border}
      width="fill-parent"
      {...(onDismiss ? { onClick: onDismiss, tooltip: "Dismiss" } : {})}
    >
      <SVG src={icons.svg(look.icon, "", 16, tone.fg)} />
      <AutoLayout direction="vertical" spacing={4} width="fill-parent">
        {title ? (
          <Text fontSize={13} fontWeight={700} fill={tone.fg} width="fill-parent">
            {title}
          </Text>
        ) : null}
        {markdownView(description, { fontSize: 13, fontWeight: 400, fill: theme.text })}
      </AutoLayout>
    </AutoLayout>
  );
}

export const Callout = defineComponent({
  name: "Callout",
  description:
    "Callout banner. Optional visible is a reactive $boolean: the banner shows while it is true and a click sets it to false.",
  props: z.object({
    variant: z.enum(["info", "warning", "error", "success", "neutral"]),
    title: z.string(),
    description: z.string(),
    visible: reactive(z.boolean().optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.stateField("visible", props.visible);
    if (field.isReactive && field.value !== true) return null;
    const read = new PropReader(props);
    // The standard library hides a bound callout after 3s; widgets have no timers, so a click does.
    const dismiss = field.isReactive ? () => field.setValue(false) : undefined;
    return calloutView(read.pick("variant", looks, "info"), read.text("title"), read.text("description"), dismiss);
  },
});

export const TextCallout = defineComponent({
  name: "TextCallout",
  description: "Text callout with variant, title, and description",
  props: z.object({
    variant: z.enum(["neutral", "info", "warning", "success", "danger"]).optional(),
    title: z.string().optional(),
    description: z.string().optional(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    return calloutView(read.pick("variant", looks, "neutral"), read.text("title"), read.text("description"));
  },
});

import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { Carousel } from "./extra/Carousel";
import { FlexPropsSchema, Stack } from "./Stack";
import { Tabs } from "./Tabs";
import { flexLayout, theme } from "./theme";
import { CONTENT_CHILD_NAMES, unionOf } from "./unions";

const { AutoLayout } = figma.widget;

/** A function, not a constant: the theme changes with the designer's tokens. */
const looks = (): Record<string, Partial<AutoLayoutProps>> => ({
  card: { fill: theme.surface, stroke: theme.border, padding: theme.pad, effect: theme.shadow },
  sunk: { fill: theme.sunk, padding: theme.pad },
  clear: { padding: 0 },
});

export const Card = defineComponent({
  name: "Card",
  description:
    'Styled container. variant: "card" (default, elevated) | "sunk" (recessed) | "clear" (transparent). Always full width. Accepts all Stack flex params (default: direction "column"). Cards flex to share space in row/wrap layouts.',
  props: z
    .object({
      children: z.array(unionOf(CONTENT_CHILD_NAMES, Tabs, Carousel, Stack)),
      variant: z.enum(["card", "sunk", "clear"]).optional(),
    })
    .merge(FlexPropsSchema),
  component: ({ props, renderNode }) => (
    <AutoLayout {...flexLayout(props)} {...(looks()[props.variant ?? "card"] ?? looks().card)} cornerRadius={theme.radiusLarge}>
      {renderNode(props.children)}
    </AutoLayout>
  ),
});

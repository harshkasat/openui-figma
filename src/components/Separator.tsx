import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { theme } from "./theme";

const { Rectangle } = figma.widget;

export const Separator = defineComponent({
  name: "Separator",
  description: "Visual divider between content sections",
  props: z.object({
    orientation: z.enum(["horizontal", "vertical"]).optional(),
    decorative: z.boolean().optional(),
  }),
  component: ({ props }) =>
    props.orientation === "vertical" ? (
      <Rectangle width={1} height={24} fill={theme.border} />
    ) : (
      <Rectangle width="fill-parent" height={1} fill={theme.border} />
    ),
});

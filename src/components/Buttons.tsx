import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { Button } from "./Button";

const { AutoLayout } = figma.widget;

export const Buttons = defineComponent({
  name: "Buttons",
  description: 'Group of Button components. direction: "row" (default) | "column".',
  props: z.object({
    buttons: z.array(Button.ref),
    direction: z.enum(["row", "column"]).optional(),
  }),
  component: ({ props, renderNode }) => (
    <AutoLayout
      direction={props.direction === "column" ? "vertical" : "horizontal"}
      spacing={8}
      wrap={props.direction !== "column"}
      width="fill-parent"
    >
      {renderNode(props.buttons)}
    </AutoLayout>
  ),
});

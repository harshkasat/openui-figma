import { z } from "zod/v4";
import { defineComponent } from "../core/ComponentRegistry";
import { flexLayout } from "./theme";

const { AutoLayout } = figma.widget;

/** OpenUI's flex props, shared by Stack and Card. */
export const FlexPropsSchema = z.object({
  direction: z.enum(["row", "column"]).optional(),
  gap: z.enum(["none", "xs", "s", "m", "l", "xl", "2xl"]).optional(),
  align: z.enum(["start", "center", "end", "stretch", "baseline"]).optional(),
  justify: z.enum(["start", "center", "end", "between", "around", "evenly"]).optional(),
  wrap: z.boolean().optional(),
});

export const Stack = defineComponent({
  name: "Stack",
  description:
    'Flex container. direction: "row"|"column" (default "column"). gap: "none"|"xs"|"s"|"m"|"l"|"xl"|"2xl" (default "m"). align: "start"|"center"|"end"|"stretch"|"baseline". justify: "start"|"center"|"end"|"between"|"around"|"evenly".',
  props: z.object({ children: z.array(z.any()) }).merge(FlexPropsSchema),
  component: ({ props, renderNode }) => (
    <AutoLayout {...flexLayout(props)}>{renderNode(props.children)}</AutoLayout>
  ),
});

import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { StandardText } from "../content/Typography";

/**
 * The standard library's `Text`. It is drawn by the content folder's renderer, but has its own
 * schema object: there `Text` and `BoldText` share one, so a `Text | BoldText` slot could not
 * tell them apart.
 */
export const Text = defineComponent({
  name: "Text",
  description:
    "Plain text line with optional subtext. variant 'number' uses tabular number styling; subtextVariant 'metric' colors a leading +/- subtext green/red.",
  props: z.object({
    variant: z.enum(["text", "number"]).default("text"),
    value: z.string(),
    subtext: z.string().optional(),
    subtextVariant: z.enum(["text", "number", "metric"]).default("text"),
    size: z.enum(["xs", "sm", "md", "lg"]).default("sm"),
  }),
  component: StandardText.component,
});

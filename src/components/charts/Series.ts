import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";

// Data-only components: they draw nothing themselves, the chart that receives them reads their props.

export const Series = defineComponent({
  name: "Series",
  description: "One data series; use null for a missing value",
  props: z.object({
    category: z.string(),
    values: z.array(z.number().nullable()),
  }),
  component: () => null,
});

export const Slice = defineComponent({
  name: "Slice",
  description: "One slice with label and numeric value",
  props: z.object({
    category: z.string(),
    value: z.number(),
  }),
  component: () => null,
});

export const Point = defineComponent({
  name: "Point",
  description: "Data point with numeric coordinates",
  props: z.object({
    x: z.number(),
    y: z.number(),
    z: z.number().optional(),
  }),
  component: () => null,
});

export const ScatterSeries = defineComponent({
  name: "ScatterSeries",
  description: "Named dataset",
  props: z.object({
    name: z.string(),
    points: z.array(Point.ref),
  }),
  component: () => null,
});

import { z } from "zod/v4";
import type { DefinedWidgetComponent } from "../core/ComponentRegistry";
import { BarChart } from "./BarChart";
import { Buttons } from "./Buttons";
import { Callout } from "./Callout";
import { CardHeader } from "./CardHeader";
import { Form } from "./Form";
import { Separator } from "./Separator";
import { sliceComponents } from "./slices";
import { TextContent } from "./TextContent";

/** The standard library's ContentChildUnion, in its order. Names not available here are skipped. */
const CONTENT_CHILD_NAMES = [
  "TextContent", "MarkDownRenderer", "CardHeader", "Callout", "TextCallout", "CodeBlock", "Image",
  "ImageBlock", "ImageGallery", "Separator", "HorizontalBarChart", "RadarChart", "PieChart",
  "RadialChart", "SingleStackedBarChart", "ScatterChart", "AreaChart", "BarChart", "LineChart",
  "Table", "TagBlock", "Form", "Buttons", "IconButton", "Steps", "InlineHeader", "EntityList",
  "EditableTable", "SnippetCardBlock", "OverviewCardBlock", "ContextCardBlock",
  "CompositeCardBlock", "VisualCardBlock",
];

const available = new Map<string, DefinedWidgetComponent<any>>(
  [TextContent, CardHeader, Callout, Separator, BarChart, Form, Buttons, ...sliceComponents].map(
    (component) => [component.name, component],
  ),
);

/** A union of the named components' refs, for typed child slots (and a precise prompt). */
export function unionOf(names: string[], ...more: DefinedWidgetComponent<any>[]) {
  const refs = [...names.flatMap((name) => available.get(name) ?? []), ...more].map((c) => c.ref);
  return z.union(refs as [z.ZodType, z.ZodType, ...z.ZodType[]]);
}

/** What a Tab, Accordion section, Modal or Carousel slide may contain. */
export const ContentChildUnion = unionOf(CONTENT_CHILD_NAMES);
export { CONTENT_CHILD_NAMES };

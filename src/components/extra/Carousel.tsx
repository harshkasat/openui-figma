import { z } from "zod/v4";
import type { DefinedWidgetComponent } from "../../core/ComponentRegistry";
import { defineComponent } from "../../core/ComponentRegistry";
import { chartComponents } from "../charts";
import { contentComponents } from "../content";
import { Form } from "../Form";
import { theme } from "../theme";
import {
  CompositeCardBlock,
  ContextCardBlock,
  OverviewCardBlock,
  SnippetCardBlock,
  VisualCardBlock,
} from "./CardBlocks";
import { EditableTable } from "./EditableTable";
import { pageOf, pager } from "./Pager";

const { AutoLayout } = figma.widget;

/** The standard library's ContentChildUnion, in its order. */
const SLIDE_CHILD_NAMES = [
  "TextContent", "MarkDownRenderer", "CardHeader", "Callout", "TextCallout", "CodeBlock", "Image",
  "ImageBlock", "ImageGallery", "Separator", "HorizontalBarChart", "RadarChart", "PieChart",
  "RadialChart", "SingleStackedBarChart", "ScatterChart", "AreaChart", "BarChart", "LineChart",
  "Table", "TagBlock", "Form", "Buttons", "IconButton", "Steps", "InlineHeader", "EntityList",
  "EditableTable", "SnippetCardBlock", "OverviewCardBlock", "ContextCardBlock",
  "CompositeCardBlock", "VisualCardBlock",
];

// Built here, not taken from ../unions: that module reads the slice folders, and this folder may
// become one of them (a circular import).
const known = new Map<string, DefinedWidgetComponent<any>>(
  [
    ...contentComponents, ...chartComponents, Form, EditableTable,
    SnippetCardBlock, OverviewCardBlock, ContextCardBlock, CompositeCardBlock, VisualCardBlock,
  ].map((component): [string, DefinedWidgetComponent<any>] => [component.name, component]),
);
const slideChild = z.union(
  SLIDE_CHILD_NAMES.flatMap((name) => known.get(name)?.ref ?? []) as [z.ZodType, z.ZodType, ...z.ZodType[]],
);

export const Carousel = defineComponent({
  name: "Carousel",
  description: "Horizontal scrollable carousel",
  props: z.object({
    children: z.array(z.array(slideChild)),
    variant: z.enum(["card", "sunk"]).optional(),
  }),
  component: ({ props, renderNode, ui }) => {
    const slides = (Array.isArray(props.children) ? props.children : []).filter(Array.isArray);
    if (slides.length === 0) return null;
    // Widgets cannot scroll or swipe: one slide shows at a time, and the index is synced view state.
    const [stored, setSlide] = ui.viewState("slide", 0);
    const slide = pageOf(stored, slides.length);
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        <AutoLayout
          direction="vertical"
          spacing={theme.gap}
          padding={12}
          cornerRadius={theme.radiusLarge}
          width="fill-parent"
          fill={props.variant === "sunk" ? theme.sunk : theme.surface}
          stroke={theme.border}
        >
          {renderNode(slides[slide])}
        </AutoLayout>
        {slides.length > 1
          ? pager(
              `${slide + 1} / ${slides.length}`,
              slide > 0 ? () => setSlide(slide - 1) : null,
              slide < slides.length - 1 ? () => setSlide(slide + 1) : null,
            )
          : null}
      </AutoLayout>
    );
  },
});

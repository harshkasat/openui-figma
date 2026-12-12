import { action, isElementNode } from "@openuidev/lang-core";
import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { Button } from "../Button";
import { AreaChart, BarChart, LineChart, MetricIndicatorInline, MetricIndicatorWithStrikethrough } from "../charts";
import { IconText, Tag, TagBlock } from "../content/Icon";
import { EntityList, ListBlock } from "../content/Lists";
import { Image, ImageText, ImageTextLarge } from "../content/Media";
import { PropReader } from "../content/PropReader";
import { picture } from "../content/shared";
import { BoldText } from "../content/Typography";
import { theme } from "../theme";
import { CardBlockView } from "./CardBlockView";
import { Text } from "./Text";

const { AutoLayout, Text: WidgetText } = figma.widget;

/** The props every card block has after `items`, in the standard order. */
const blockProps = (layouts: [string, ...string[]]) => ({
  layout: z.enum(layouts).default(layouts[0]),
  responsive: z.boolean().default(true),
  action: action().optional(),
  gap: z.union([z.number(), z.string()]).optional(),
});

/** `node` with some props replaced: card items render their parts at a fixed, compact size. */
function resized(node: unknown, names: string[], overrides: Record<string, unknown>): unknown {
  if (!isElementNode(node) || !names.includes(node.typeName)) return node;
  return { ...node, props: { ...node.props, ...overrides } };
}

/** The item elements of a block that have arrived so far. */
function itemsOf(props: unknown): PropReader[] {
  return new PropReader(props).list("items").filter(isElementNode).map(PropReader.ofElement);
}

// ── Snippet ──

export const SnippetCardItem = defineComponent({
  name: "SnippetCardItem",
  description:
    "One row-style snippet card: a label on the left (IconText or ImageText) and an optional value on the right (Text or BoldText).",
  props: z.object({
    id: z.string().optional(),
    lhs: z.union([IconText.ref, ImageText.ref]),
    rhs: z.union([Text.ref, BoldText.ref]).optional(),
  }),
  component: () => null,
});

export const SnippetCardBlock = defineComponent({
  name: "SnippetCardBlock",
  description:
    "A responsive grid of compact label/value cards (2 per row) for showing several short facts side by side; optionally clickable with a shared action.",
  props: z.object({ items: z.array(SnippetCardItem.ref).min(2), ...blockProps(["grid"]) }),
  component: ({ props, renderNode, ui }) =>
    new CardBlockView(ui, props).render(
      itemsOf(props).map((item) => {
        const lhs = item.child("lhs");
        const rhs = item.value("rhs");
        return {
          label: lhs.text("title") || item.text("id"),
          context: {
            itemId: item.text("id"),
            itemTitle: lhs.text("title"),
            itemSubtitle: lhs.text("subtitle"),
            itemValue: item.child("rhs").text("value"),
          },
          content: (
            <AutoLayout direction="vertical" spacing={6} width="fill-parent">
              {renderNode(item.value("lhs"))}
              {rhs ? renderNode(resized(rhs, ["Text", "BoldText"], { size: "xs" })) : null}
            </AutoLayout>
          ),
        };
      }),
    ),
});

// ── Overview ──

export const OverviewCardItem = defineComponent({
  name: "OverviewCardItem",
  description:
    "One overview card: a heading slot at the top (IconText, ImageText or Text) and an optional MetricIndicatorInline at the bottom.",
  props: z.object({
    id: z.string().optional(),
    top: z.union([IconText.ref, ImageText.ref, Text.ref]),
    bottom: z.optional(MetricIndicatorInline.ref),
  }),
  component: () => null,
});

export const OverviewCardBlock = defineComponent({
  name: "OverviewCardBlock",
  description:
    "A grid or horizontal carousel of compact overview cards, each with a heading (icon/image/text) on top and an inline metric below; optionally clickable with a shared action.",
  props: z.object({ items: z.array(OverviewCardItem.ref).min(2), ...blockProps(["grid", "carousel"]) }),
  component: ({ props, renderNode, ui }) =>
    new CardBlockView(ui, props).render(
      itemsOf(props).map((item) => {
        const top = item.child("top");
        const title = top.text("title") || top.text("value");
        return {
          label: title || item.text("id"),
          context: {
            itemId: item.text("id"),
            itemTitle: title,
            itemSubtitle: top.text("subtitle") || top.text("subtext"),
            itemMetricValue: item.child("bottom").text("value"),
          },
          content: [renderNode(item.value("top")), renderNode(item.value("bottom"))],
        };
      }),
    ),
});

// ── Context ──

export const ContextCardItem = defineComponent({
  name: "ContextCardItem",
  description:
    "A single card inside a ContextCardBlock: a title (plain string or Tag), an optional markdown body, and an optional gray tint or background image.",
  props: z.object({
    id: z.string().optional(),
    title: z.union([z.string(), Tag.ref]),
    body: z.string().optional(),
    bgColor: z.enum(["gray"]).optional(),
    bgImageSrc: z.string().optional(),
    bgImageAlt: z.string().optional(),
  }),
  component: () => null,
});

export const ContextCardBlock = defineComponent({
  name: "ContextCardBlock",
  description:
    "A grid or carousel of compact tinted context cards (title or tag plus a short bold body); an optional action makes every card clickable.",
  props: z.object({ items: z.array(ContextCardItem.ref).min(2), ...blockProps(["grid", "carousel"]) }),
  component: ({ props, renderNode, ui }) =>
    new CardBlockView(ui, props).render(
      itemsOf(props).map((item) => {
        const tag = item.value("title");
        const title = isElementNode(tag) ? item.child("title").text("text") : item.text("title");
        return {
          label: title || item.text("id"),
          tinted: item.text("bgColor") === "gray",
          context: {
            itemId: item.text("id"),
            itemTitle: title,
            itemBody: item.text("body"),
            itemBgColor: item.text("bgColor"),
            itemBgImageSrc: item.text("bgImageSrc"),
            itemBgImageAlt: item.text("bgImageAlt"),
          },
          content: [
            item.text("bgImageSrc") ? picture(item.text("bgImageSrc"), item.text("bgImageAlt"), "fill-parent", 72) : null,
            isElementNode(tag) ? (
              renderNode(resized(tag, ["Tag"], { size: "sm" }))
            ) : (
              <WidgetText fontSize={12} fill={theme.muted} width="fill-parent">
                {title}
              </WidgetText>
            ),
            item.text("body") ? (
              <WidgetText fontSize={13} fontWeight={600} fill={theme.text} width="fill-parent">
                {item.text("body")}
              </WidgetText>
            ) : null,
          ],
        };
      }),
    ),
});

// ── Composite ──

const CHART_NAMES = ["AreaChart", "BarChart", "LineChart"];

export const CompositeCardItem = defineComponent({
  name: "CompositeCardItem",
  description:
    "A single card inside a CompositeCardBlock: an optional header (icon/image/text), a stack of body elements (text, metrics, charts, lists, tags), and an optional price/button footer.",
  props: z.object({
    id: z.string().optional(),
    header: z.union([IconText.ref, ImageText.ref, ImageTextLarge.ref, Text.ref, Image.ref]).optional(),
    body: z
      .array(
        z.union([
          Text.ref,
          BoldText.ref,
          MetricIndicatorInline.ref,
          IconText.ref,
          Image.ref,
          AreaChart.ref,
          BarChart.ref,
          LineChart.ref,
          ListBlock.ref,
          TagBlock.ref,
          EntityList.ref,
        ]),
      )
      .default([]),
    footer: z
      .object({
        price: z.union([BoldText.ref, MetricIndicatorWithStrikethrough.ref]).optional(),
        button: z.optional(Button.ref),
      })
      .optional(),
  }),
  component: () => null,
});

/** The standard library's fixed sizes for what sits inside a composite card. */
function compact(node: unknown): unknown {
  let value = resized(node, ["Text", "BoldText"], { size: "xs" });
  value = resized(value, CHART_NAMES, { height: 180 });
  value = resized(value, ["ListBlock"], { size: "small" });
  value = resized(value, ["EntityList"], { size: "small", header: undefined, footer: undefined });
  return resized(value, ["TagBlock"], { size: "sm" });
}

export const CompositeCardBlock = defineComponent({
  name: "CompositeCardBlock",
  description:
    "A two-per-row grid or carousel of rich cards, each with an optional header, stacked body content (text, metrics, charts, lists, tags) and a price/button footer; an optional action makes every card clickable.",
  props: z.object({ items: z.array(CompositeCardItem.ref).min(2), ...blockProps(["grid", "carousel"]) }),
  component: ({ props, renderNode, ui }) => {
    const items = itemsOf(props);
    // Charts have a fixed width that does not fit half a row, so cards with one take a full row.
    const hasChart = items.some((item) =>
      item.list("body").some((node) => isElementNode(node) && CHART_NAMES.includes(node.typeName)),
    );
    return new CardBlockView(ui, props, hasChart ? 1 : 2).render(
      items.map((item) => {
        const header = item.child("header");
        const footer = new PropReader(item.value("footer"));
        const title = header.text("title") || header.text("value");
        return {
          label: title || header.text("alt") || item.text("id"),
          context: {
            itemId: item.text("id"),
            itemHeaderTitle: title,
            itemHeaderSubtitle: header.text("subtitle") || header.text("subtext"),
            itemHeaderAlt: header.text("alt"),
            itemBodyCount: item.list("body").length,
            itemFooterPrice: footer.child("price").text("value"),
            itemFooterButtonLabel: footer.child("button").text("label"),
          },
          content: [
            renderNode(item.value("header")),
            renderNode(item.list("body").map(compact)),
            footer.value("price") || footer.value("button") ? (
              <AutoLayout spacing={8} width="fill-parent" verticalAlignItems="center" wrap={true}>
                {renderNode(footer.value("price"))}
                {renderNode(resized(footer.value("button"), ["Button"], { size: "small" }))}
              </AutoLayout>
            ) : null,
          ],
        };
      }),
    );
  },
});

// ── Visual ──

export const VisualCardItem = defineComponent({
  name: "VisualCardItem",
  description:
    "A single photo-first card inside a VisualCardBlock: a BoldText body panel, an optional Tag, and a background image (bgImageSrc must be a real URL; bgImageAlt is its alt text).",
  props: z.object({
    body: BoldText.ref,
    id: z.string().optional(),
    bgImageSrc: z.string().optional(),
    tag: z.optional(Tag.ref),
    bgImageAlt: z.string().optional(),
  }),
  component: () => null,
});

export const VisualCardBlock = defineComponent({
  name: "VisualCardBlock",
  description:
    "A grid or carousel of photo-first cards: a full-bleed background image with a tag on top and a bold text panel at the bottom; an optional action makes every card clickable.",
  props: z.object({ items: z.array(VisualCardItem.ref).min(2), ...blockProps(["grid", "carousel"]) }),
  component: ({ props, renderNode, ui }) =>
    new CardBlockView(ui, props).render(
      itemsOf(props).map((item) => {
        const body = item.child("body");
        const tagText = item.child("tag").text("text");
        return {
          label: body.text("value") || tagText || item.text("id"),
          context: {
            itemId: item.text("id"),
            itemTag: tagText,
            itemBody: body.text("value"),
            itemBodySubtext: body.text("subtext"),
            itemBgImageSrc: item.text("bgImageSrc"),
            itemBgImageAlt: item.text("bgImageAlt"),
          },
          content: [
            picture(item.text("bgImageSrc"), item.text("bgImageAlt"), "fill-parent", 96),
            renderNode(resized(item.value("tag"), ["Tag"], { size: "sm" })),
            renderNode(item.value("body")),
          ],
        };
      }),
    ),
});

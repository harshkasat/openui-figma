import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { theme } from "../theme";
import { PropReader } from "./PropReader";
import { picture, titleStack } from "./shared";

const { AutoLayout, Text } = figma.widget;

export const Image = defineComponent({
  name: "Image",
  description: "Image with alt text and optional URL",
  props: z.object({
    alt: z.string(),
    src: z.string().optional(),
  }),
  component: ({ props }) => picture(props.src, new PropReader(props).text("alt"), "fill-parent", 180),
});

export const ImageBlock = defineComponent({
  name: "ImageBlock",
  description: "Image block with loading state",
  props: z.object({
    src: z.string(),
    alt: z.string().optional(),
  }),
  component: ({ props }) => picture(props.src, new PropReader(props).text("alt"), "fill-parent", 200),
});

const GALLERY_COLUMNS = 2;

export const ImageGallery = defineComponent({
  name: "ImageGallery",
  description: "Gallery grid of images",
  props: z.object({
    images: z.array(
      z.object({
        src: z.string(),
        alt: z.string().optional(),
        details: z.string().optional(),
      }),
    ),
  }),
  component: ({ props }) => {
    const images = new PropReader(props).list("images").map((image) => new PropReader(image));
    if (images.length === 0) return null;
    const rows: PropReader[][] = [];
    for (let i = 0; i < images.length; i += GALLERY_COLUMNS) rows.push(images.slice(i, i + GALLERY_COLUMNS));
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {rows.map((row, rowIndex) => (
          <AutoLayout key={rowIndex} spacing={8} width="fill-parent">
            {row.map((image, index) => (
              <AutoLayout key={index} direction="vertical" spacing={4} width="fill-parent">
                {picture(image.value("src"), image.text("alt"), "fill-parent", 110)}
                {image.text("details") ? (
                  <Text fontSize={11} fill={theme.muted} width="fill-parent">
                    {image.text("details")}
                  </Text>
                ) : null}
              </AutoLayout>
            ))}
          </AutoLayout>
        ))}
      </AutoLayout>
    );
  },
});

export const ImageText = defineComponent({
  name: "ImageText",
  description:
    "A small square image (thumbnail/avatar) with a title and optional subtitle. src must be a real image URL.",
  props: z.object({
    src: z.string(),
    alt: z.string().optional(),
    title: z.string(),
    subtitle: z.string().optional(),
    bold: z.boolean().default(false),
    layout: z.enum(["horizontal", "vertical"]).default("horizontal"),
    imageSize: z.number().optional(),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    const size = typeof props.imageSize === "number" && props.imageSize > 0 ? props.imageSize : 40;
    return (
      <AutoLayout
        direction={props.layout === "vertical" ? "vertical" : "horizontal"}
        spacing={10}
        verticalAlignItems={props.layout === "vertical" ? "start" : "center"}
        width="fill-parent"
      >
        {picture(props.src, read.text("alt"), size, size)}
        {titleStack(read.text("title"), read.text("subtitle"), props.bold === true)}
      </AutoLayout>
    );
  },
});

export const ImageTextLarge = defineComponent({
  name: "ImageTextLarge",
  description:
    "A full-width banner image above a bold title and optional subtitle. src must be a real image URL.",
  props: z.object({
    src: z.string(),
    alt: z.string().optional(),
    title: z.string(),
    subtitle: z.string().optional(),
    bold: z.boolean().default(false),
  }),
  component: ({ props }) => {
    const read = new PropReader(props);
    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        {picture(props.src, read.text("alt"), "fill-parent", 120)}
        {titleStack(read.text("title"), read.text("subtitle"), true)}
      </AutoLayout>
    );
  },
});

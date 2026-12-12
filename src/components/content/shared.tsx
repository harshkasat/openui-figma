import { theme } from "../theme";

const { AutoLayout, Image, Text } = figma.widget;

// A whole web URL or an inline image. Anything else (missing, or cut off mid-stream before the
// host name is complete) gets a placeholder instead of a failed download.
const IMAGE_SOURCE = /^(https?:\/\/[^\s/]+\.[^\s/]+\S*|data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+)$/i;

/**
 * An image of a fixed size (widgets cannot size to the picture), cropped to fill it. Shows a
 * tinted placeholder with the alt text when there is no usable source.
 */
export function picture(src: unknown, alt: string, width: number | "fill-parent", height: number, key?: number) {
  const source = typeof src === "string" ? src.trim() : "";
  if (IMAGE_SOURCE.test(source)) {
    return (
      <Image
        key={key}
        src={{ type: "image", src: source, scaleMode: "fill" }}
        width={width}
        height={height}
        cornerRadius={theme.radius}
        tooltip={alt || undefined}
      />
    );
  }
  return (
    <AutoLayout
      key={key}
      width={width}
      height={height}
      padding={8}
      cornerRadius={theme.radius}
      fill={theme.subtle}
      horizontalAlignItems="center"
      verticalAlignItems="center"
    >
      {height >= 80 ? (
        <Text fontSize={11} fill={theme.muted} width="fill-parent" horizontalAlignText="center">
          {alt || "Image"}
        </Text>
      ) : null}
    </AutoLayout>
  );
}

/** A title with an optional muted subtitle under it. */
export function titleStack(title: string, subtitle: string, bold: boolean) {
  return (
    <AutoLayout direction="vertical" spacing={2} width="fill-parent">
      <Text fontSize={13} fontWeight={bold ? 700 : 500} fill={theme.text} width="fill-parent">
        {title}
      </Text>
      {subtitle ? (
        <Text fontSize={12} fill={theme.muted} width="fill-parent">
          {subtitle}
        </Text>
      ) : null}
    </AutoLayout>
  );
}

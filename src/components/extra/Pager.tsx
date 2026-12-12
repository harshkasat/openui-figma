import { theme } from "../theme";

const { AutoLayout, Text } = figma.widget;

function arrow(label: string, enabled: boolean, onClick: () => void) {
  return (
    <AutoLayout
      padding={{ horizontal: 10, vertical: 2 }}
      cornerRadius={theme.radiusSmall}
      fill={theme.subtle}
      opacity={enabled ? 1 : 0.4}
      hoverStyle={enabled ? { fill: theme.subtleHover } : undefined}
      onClick={enabled ? onClick : undefined}
    >
      <Text fontSize={13} fill={theme.text}>
        {label}
      </Text>
    </AutoLayout>
  );
}

/** Previous / next buttons around a caption: what stands in for swiping and scrolling in a widget. */
export function pager(caption: string, onPrevious: (() => void) | null, onNext: (() => void) | null) {
  return (
    <AutoLayout spacing={8} width="fill-parent" verticalAlignItems="center">
      {arrow("‹", onPrevious !== null, onPrevious ?? (() => {}))}
      <Text fontSize={12} fill={theme.muted} width="fill-parent" horizontalAlignText="center">
        {caption}
      </Text>
      {arrow("›", onNext !== null, onNext ?? (() => {}))}
    </AutoLayout>
  );
}

/** A pager over `count` pages; `page` is clamped so stale state never points past the end. */
export function pageOf(stored: unknown, count: number): number {
  return Math.min(Math.max(Number(stored) || 0, 0), Math.max(count - 1, 0));
}

/** Shared look of the default components. */
export const theme = {
  text: "#1F1F24",
  muted: "#6B6B76",
  surface: "#FFFFFF",
  sunk: "#F1F1F4",
  border: "#E3E3E8",
  accent: "#5B5BD6",
  accentHover: "#4A4AC4",
  subtle: "#EEEEF2",
  subtleHover: "#E2E2E8",
  danger: "#D14343",
  dangerHover: "#B83232",
  radius: 8,
  gap: 12,
} as const;

/** OpenUI's spacing scale in widget pixels. */
export const gaps: Record<string, number> = { none: 0, xs: 4, s: 8, m: 12, l: 16, xl: 24, "2xl": 32 };

/** Auto-layout props for OpenUI's flex props (direction, gap, align, justify, wrap). */
export function flexLayout(props: {
  direction?: string;
  gap?: string;
  align?: string;
  justify?: string;
  wrap?: boolean;
}): Partial<AutoLayoutProps> {
  const row = props.direction === "row";
  const cross = ({ center: "center", end: "end" } as const)[props.align ?? ""] ?? "start";
  const main = ({ center: "center", end: "end" } as const)[props.justify ?? ""] ?? "start";
  const spread = ["between", "around", "evenly"].includes(props.justify ?? "") && !props.wrap;
  return {
    direction: row ? "horizontal" : "vertical",
    spacing: spread ? "auto" : (gaps[props.gap ?? "m"] ?? gaps.m),
    wrap: row && props.wrap === true,
    horizontalAlignItems: row ? main : cross,
    verticalAlignItems: row ? cross : main,
    width: "fill-parent",
  };
}

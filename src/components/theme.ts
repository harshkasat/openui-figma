import { ThemeResolver, type Theme } from "../theme/ThemeResolver";
import type { DesignTokens } from "../theme/tokens";

const resolver = new ThemeResolver();
let appliedKey = "";

/**
 * The look every component draws with. It always holds the theme of the tokens applied last
 * (`applyTokens`), so read it while rendering (`theme.accent` inside a component), never into a
 * module-level constant.
 */
export const theme: Theme = resolver.resolve();

/**
 * Make `tokens` the theme of everything rendered from now on. Call it once at the start of a
 * render: rendering is synchronous, so one widget's render never sees another's tokens.
 */
export function applyTokens(tokens?: Partial<DesignTokens>): Theme {
  const key = JSON.stringify(tokens ?? {});
  if (key !== appliedKey) {
    Object.assign(theme, resolver.resolve(tokens));
    appliedKey = key;
  }
  return theme;
}

/** A padding or size scaled by the theme's density. */
export function space(pixels: number): number {
  return Math.round(pixels * theme.densityScale);
}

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
    spacing: spread ? "auto" : (theme.gaps[props.gap ?? "m"] ?? theme.gaps.m),
    wrap: row && props.wrap === true,
    horizontalAlignItems: row ? main : cross,
    verticalAlignItems: row ? cross : main,
    width: "fill-parent",
  };
}

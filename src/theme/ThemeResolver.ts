import { Color } from "./Color";
import { DEFAULT_TOKENS, type DesignTokens } from "./tokens";

const WHITE = "#FFFFFF";

/** Everything a component reads to draw itself. All of it is derived from `DesignTokens`. */
export interface Theme {
  /** The widget's own background, one step off white so cards sit on it. */
  canvas: string;
  surface: string;
  sunk: string;
  subtle: string;
  subtleHover: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  accent: string;
  accentHover: string;
  /** Text and icons on an accent fill. */
  onAccent: string;
  /** The accent, darkened when needed to be readable as text on a surface. */
  accentText: string;
  accentSoft: string;
  accentBorder: string;
  danger: string;
  dangerHover: string;
  dangerSoft: string;
  /** Corner radii: controls, small inner items, cards, and pills. */
  radius: number;
  radiusSmall: number;
  radiusLarge: number;
  pill: number;
  /** Default gap between blocks, and OpenUI's named spacing scale, in widget pixels. */
  gap: number;
  gaps: Record<string, number>;
  /** Padding inside cards and panels. */
  pad: number;
  /** Padding inside inputs and other framed controls. */
  control: { horizontal: number; vertical: number };
  /** 1 for comfortable; below 1 shrinks the paddings that go through `space()`. */
  densityScale: number;
  fontFamily: string;
  /** A soft shadow for raised surfaces. */
  shadow: WidgetJSX.Effect[];
  /** Categorical chart colours: the accent first, the others spread around the hue wheel. */
  chartPalette: string[];
}

const RADII = {
  sharp: { radiusSmall: 2, radius: 2, radiusLarge: 4, pill: 4 },
  soft: { radiusSmall: 6, radius: 8, radiusLarge: 12, pill: 999 },
  round: { radiusSmall: 10, radius: 12, radiusLarge: 18, pill: 999 },
} as const;

const DENSITIES = {
  comfortable: {
    densityScale: 1,
    gap: 12,
    pad: 16,
    control: { horizontal: 12, vertical: 8 },
    gaps: { none: 0, xs: 4, s: 8, m: 12, l: 16, xl: 24, "2xl": 32 },
  },
  compact: {
    densityScale: 0.75,
    gap: 8,
    pad: 12,
    control: { horizontal: 10, vertical: 5 },
    gaps: { none: 0, xs: 2, s: 6, m: 8, l: 12, xl: 16, "2xl": 24 },
  },
} as const;

/** Hue steps from the accent for chart series 2 to 8: neighbours stay far apart. */
const CHART_HUE_STEPS = [165, 40, 205, 300, 95, 250, 20];

/** Turns design tokens into the full theme. Pure: the same tokens always give the same theme. */
export class ThemeResolver {
  resolve(input: Partial<DesignTokens> = {}): Theme {
    const tokens = ThemeResolver.sanitize(input);
    const seed = Color.hsl(tokens.neutral);
    // A neutral is a tinted grey: the token gives the hue, never more than a hint of colour.
    const tint = Math.min(seed.s, 14);
    const tone = (lightness: number, saturation = tint) => Color.fromHsl(seed.h, saturation, lightness);
    const text = tone(13, Math.min(tint + 6, 20));
    const accent = tokens.accent;
    const accentSoft = Color.mix(accent, WHITE, 0.9);
    return {
      canvas: tone(98),
      surface: WHITE,
      sunk: tone(96.5),
      subtle: tone(94.5),
      subtleHover: tone(91),
      border: tone(90),
      borderStrong: tone(80),
      text,
      muted: tone(40),
      accent,
      accentHover: Color.mix(accent, "#000000", 0.14),
      onAccent: Color.contrast(accent, WHITE) >= 4.5 ? WHITE : text,
      // Readable on its own tint, which makes it readable on white too.
      accentText: Color.readable(accent, accentSoft),
      accentSoft,
      accentBorder: Color.mix(accent, WHITE, 0.68),
      danger: "#C9372C",
      dangerHover: "#AE2A20",
      dangerSoft: "#FDECEA",
      ...RADII[tokens.radius],
      ...DENSITIES[tokens.density],
      fontFamily: tokens.font,
      shadow: [
        { type: "drop-shadow", color: { r: 0.06, g: 0.07, b: 0.12, a: 0.05 }, offset: { x: 0, y: 1 }, blur: 2 },
        { type: "drop-shadow", color: { r: 0.06, g: 0.07, b: 0.12, a: 0.04 }, offset: { x: 0, y: 4 }, blur: 12 },
      ],
      chartPalette: ThemeResolver.chartPalette(accent),
    };
  }

  /** Tokens with every missing or malformed value replaced by the default (synced state is input). */
  static sanitize(input: Partial<DesignTokens>): DesignTokens {
    return {
      // Upper case, so a colour compares equal to the same colour in the toolbar's lists.
      accent: Color.isHex(input.accent) ? input.accent.toUpperCase() : DEFAULT_TOKENS.accent,
      neutral: Color.isHex(input.neutral) ? input.neutral.toUpperCase() : DEFAULT_TOKENS.neutral,
      radius: input.radius && input.radius in RADII ? input.radius : DEFAULT_TOKENS.radius,
      density: input.density && input.density in DENSITIES ? input.density : DEFAULT_TOKENS.density,
      font: typeof input.font === "string" && input.font ? input.font : DEFAULT_TOKENS.font,
    };
  }

  private static chartPalette(accent: string): string[] {
    const { h, s } = Color.hsl(accent);
    const saturation = Math.min(Math.max(s, 55), 78);
    return [accent, ...CHART_HUE_STEPS.map((step, index) => Color.fromHsl(h + step, saturation, index % 2 ? 46 : 54))];
  }
}

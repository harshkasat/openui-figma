import { Color } from "./Color";
import { THEME_OPTIONS, type DesignTokens } from "./tokens";

/** What a file offers to borrow: named colours and the fonts of its text styles. */
export interface FileStyles {
  colors: { name: string; hex: string }[];
  fonts: { name: string; family: string }[];
}

/** Where file styles come from. The widget uses `FigmaFileStyles`; tests pass a fake. */
export interface FileStyleSource {
  read(): Promise<FileStyles>;
}

/**
 * Reads the open file's local paint styles, colour variables and text styles with the Plugin API.
 * Call it from an event handler only (the Plugin API is not available while rendering). An editor
 * without one of these (FigJam has no local styles to speak of) simply contributes nothing.
 */
export class FigmaFileStyles implements FileStyleSource {
  async read(): Promise<FileStyles> {
    const [paints, variables, texts] = await Promise.all([
      FigmaFileStyles.attempt(() => figma.getLocalPaintStylesAsync()),
      FigmaFileStyles.attempt(() => figma.variables.getLocalVariablesAsync("COLOR")),
      FigmaFileStyles.attempt(() => figma.getLocalTextStylesAsync()),
    ]);
    const colors: FileStyles["colors"] = [];
    for (const style of paints) {
      const paint = style.paints[0];
      if (paint?.type === "SOLID") colors.push({ name: style.name, hex: Color.fromUnit(paint.color) });
    }
    for (const variable of variables) {
      // The first mode's value; an alias to another variable is skipped (its target is listed too).
      const value = Object.values(variable.valuesByMode)[0];
      if (FigmaFileStyles.isColor(value)) colors.push({ name: variable.name, hex: Color.fromUnit(value) });
    }
    return { colors, fonts: texts.map((style) => ({ name: style.name, family: style.fontName.family })) };
  }

  /** The list, or nothing when this editor does not offer the API or the call fails. */
  private static async attempt<T>(read: () => Promise<T[]>): Promise<T[]> {
    try {
      return await read();
    } catch {
      return [];
    }
  }

  private static isColor(value: unknown): value is { r: number; g: number; b: number } {
    return typeof value === "object" && value !== null && "r" in value && "g" in value && "b" in value;
  }
}

/**
 * Google fonts that have the four weights the components use. A file's font is adopted only
 * when it is one of these: the widget `Text` node draws Google fonts, not a designer's local ones.
 * ponytail: a fixed allowlist; check weights with figma.listAvailableFontsAsync if it gets in the way.
 */
const DRAWABLE_FONTS = [
  ...THEME_OPTIONS.fonts,
  "DM Sans", "Work Sans", "Montserrat", "Nunito", "Nunito Sans", "Open Sans", "Plus Jakarta Sans",
  "Outfit", "Sora", "Figtree", "Rubik", "Raleway", "Public Sans", "Lexend", "Urbanist",
  "Source Sans 3", "IBM Plex Serif", "Playfair Display",
];

const ACCENT_NAME = /primary|brand|accent/i;
const NEUTRAL_NAME = /neutral|gr[ae]y|slate|stone|zinc/i;
const BODY_NAME = /body|paragraph|base|text/i;
/** Names of colours that are roles on top of a brand colour, not the brand colour itself. */
const NOT_A_BRAND = /text|background|\bbg\b|surface|border|\bon[-_ /]|disabled|hover/i;

export interface PickedTokens {
  tokens: Partial<DesignTokens>;
  /** One line for the person who clicked: what was taken and from where. */
  summary: string;
}

/** Chooses an accent, a neutral and a font from a file's styles. */
export class FileTokenPicker {
  /** Null when the file has nothing usable. */
  pick(styles: FileStyles): PickedTokens | null {
    const colors = styles.colors.filter((color) => Color.isHex(color.hex));
    const accent = FileTokenPicker.accent(colors);
    const neutral = FileTokenPicker.neutral(colors.filter((color) => color !== accent));
    const font = FileTokenPicker.font(styles.fonts);
    const tokens: Partial<DesignTokens> = {};
    const taken: string[] = [];
    if (accent) {
      tokens.accent = accent.hex.toUpperCase();
      taken.push(`accent from "${accent.name}"`);
    }
    if (neutral) {
      tokens.neutral = neutral.hex.toUpperCase();
      taken.push(`neutral from "${neutral.name}"`);
    }
    if (font) {
      tokens.font = font;
      taken.push(`font ${font}`);
    }
    return taken.length > 0 ? { tokens, summary: taken.join(", ") } : null;
  }

  /** The most vivid mid-tone colour, preferring one named like a brand colour. */
  private static accent(colors: FileStyles["colors"]) {
    const vividness = (hex: string) => {
      const { s, l } = Color.hsl(hex);
      return s * (1 - Math.abs(l - 50) / 50);
    };
    const candidates = colors.filter((color) => vividness(color.hex) >= 20 && !NOT_A_BRAND.test(color.name));
    const named = candidates.filter((color) => ACCENT_NAME.test(color.name));
    const pool = named.length > 0 ? named : candidates;
    return pool.reduce<FileStyles["colors"][number] | undefined>(
      (best, color) => (!best || vividness(color.hex) > vividness(best.hex) ? color : best),
      undefined,
    );
  }

  /** A grey (little colour, neither near white nor near black), preferring one named like a neutral. */
  private static neutral(colors: FileStyles["colors"]) {
    const greys = colors.filter((color) => {
      const { s, l } = Color.hsl(color.hex);
      return s <= 25 && l >= 20 && l <= 80;
    });
    return greys.find((color) => NEUTRAL_NAME.test(color.name)) ?? greys[0];
  }

  /** The body text style's family, else the most used one, when the widget can draw it. */
  private static font(fonts: FileStyles["fonts"]): string | undefined {
    const drawable = fonts.filter((font) => DRAWABLE_FONTS.includes(font.family));
    const body = drawable.find((font) => BODY_NAME.test(font.name));
    if (body) return body.family;
    const uses = new Map<string, number>();
    for (const font of drawable) uses.set(font.family, (uses.get(font.family) ?? 0) + 1);
    return [...uses.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  }
}

import { ThemeResolver } from "../theme/ThemeResolver";
import { THEME_OPTIONS, THEME_PRESETS, type DesignTokens, type ThemePreset } from "../theme/tokens";

/** Toolbar actions that are not token changes; the widget carries them out. */
export const MENU_ACTIONS = { fileStyles: "fileStyles", insert: "insert", handoff: "handoff" } as const;

const CUSTOM = "custom";

/**
 * The design part of the widget's property menu (the toolbar Figma shows when the widget is
 * selected): a preset picker, one control per design token, and "Use this file's styles". It only
 * describes the menu and computes the tokens after a change; the widget stores them and adds its
 * own actions (Insert on canvas, Handoff).
 */
export class ThemeMenu {
  constructor(
    private readonly presets: readonly ThemePreset[] = THEME_PRESETS,
    private readonly options = THEME_OPTIONS,
  ) {}

  items(current: Partial<DesignTokens>): WidgetPropertyMenuItem[] {
    const tokens = ThemeResolver.sanitize(current);
    const preset = this.presets.find((candidate) => ThemeMenu.same(candidate.tokens, tokens));
    return [
      {
        itemType: "dropdown",
        propertyName: "preset",
        tooltip: "Theme",
        selectedOption: preset?.id ?? CUSTOM,
        options: [
          ...this.presets.map(({ id, label }) => ({ option: id, label })),
          // Shown only while the tokens match no preset: the selected option must be in the list.
          ...(preset ? [] : [{ option: CUSTOM, label: "Custom" }]),
        ],
      },
      {
        itemType: "color-selector",
        propertyName: "accent",
        tooltip: "Accent colour",
        selectedOption: tokens.accent,
        options: ThemeMenu.withCurrent(this.options.accents, tokens.accent, (option) => ({
          option,
          tooltip: "From this file",
        })),
      },
      {
        itemType: "dropdown",
        propertyName: "neutral",
        tooltip: "Neutral tone",
        selectedOption: tokens.neutral,
        options: ThemeMenu.withCurrent(this.options.neutrals, tokens.neutral, (option) => ({
          option,
          label: "From this file",
        })),
      },
      {
        itemType: "dropdown",
        propertyName: "radius",
        tooltip: "Corners",
        selectedOption: tokens.radius,
        options: [...this.options.radii],
      },
      {
        itemType: "dropdown",
        propertyName: "density",
        tooltip: "Density",
        selectedOption: tokens.density,
        options: [...this.options.densities],
      },
      {
        itemType: "dropdown",
        propertyName: "font",
        tooltip: "Font",
        selectedOption: tokens.font,
        options: ThemeMenu.withCurrent(
          this.options.fonts.map((font) => ({ option: font as string, label: font as string })),
          tokens.font,
          (option) => ({ option, label: option }),
        ),
      },
      { itemType: "separator" },
      { itemType: "action", propertyName: MENU_ACTIONS.fileStyles, tooltip: "Use this file's styles" },
    ];
  }

  /** The tokens after a menu change. An event that is not a token change leaves them as they are. */
  change(current: Partial<DesignTokens>, event: WidgetPropertyEvent): DesignTokens {
    const tokens = ThemeResolver.sanitize(current);
    const value = event.propertyValue;
    if (typeof value !== "string" || value === CUSTOM) return tokens;
    if (event.propertyName === "preset") {
      return this.presets.find((preset) => preset.id === value)?.tokens ?? tokens;
    }
    if (!(event.propertyName in tokens)) return tokens;
    const next = { ...tokens, [event.propertyName]: value };
    // sanitize() replaces a value the token does not allow: such a change is ignored.
    return JSON.stringify(ThemeResolver.sanitize(next)) === JSON.stringify(next) ? next : tokens;
  }

  private static same(a: DesignTokens, b: DesignTokens): boolean {
    return (
      a.accent.toUpperCase() === b.accent.toUpperCase() &&
      a.neutral.toUpperCase() === b.neutral.toUpperCase() &&
      a.radius === b.radius &&
      a.density === b.density &&
      a.font === b.font
    );
  }

  /** `options`, plus one for `current` when it is not among them (a value taken from the file). */
  private static withCurrent<T extends { option: string }>(
    options: readonly T[],
    current: string,
    extra: (option: string) => T,
  ): T[] {
    const listed = options.some((item) => item.option.toUpperCase() === current.toUpperCase());
    return listed ? [...options] : [...options, extra(current)];
  }
}

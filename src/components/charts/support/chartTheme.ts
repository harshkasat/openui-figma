import { theme } from "../../theme";

/** Look shared by every chart: sizes, axis tones and the categorical palette, next to the base theme. */
export const chartTheme = {
  /** Fits inside a Card in the 400px demo widget, like the base components. */
  width: 320,
  fontSize: 10,
  lineHeight: 12,
  // Getters: the base theme changes with the designer's tokens, and charts follow it.
  get text() {
    return theme.text;
  },
  get label() {
    return theme.muted;
  },
  get surface() {
    return theme.surface;
  },
  get grid() {
    return theme.border;
  },
  get axis() {
    return theme.borderStrong;
  },
  get track() {
    return theme.subtle;
  },
  /**
   * Categorical colours derived from the accent (`ThemeResolver`): the accent first, then hues
   * stepped around the wheel so neighbours stay apart. Not all reach 3:1 contrast on white, so
   * every chart also names its series in text.
   */
  get palette() {
    return theme.chartPalette;
  },
  /** Series past the palette share this neutral tone: hues are never cycled or generated. */
  get overflow() {
    return theme.borderStrong;
  },
};

/** The colour of the series (or slice) at `index`. */
export function seriesColor(index: number): string {
  return chartTheme.palette[index] ?? chartTheme.overflow;
}

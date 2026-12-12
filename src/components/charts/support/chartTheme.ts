import { theme } from "../../theme";

/** Look shared by every chart: sizes, axis tones and the categorical palette, next to the base theme. */
export const chartTheme = {
  /** Fits inside a Card in the 400px demo widget, like the base components. */
  width: 320,
  fontSize: 10,
  lineHeight: 12,
  text: theme.text,
  label: theme.muted,
  surface: theme.surface,
  grid: theme.border,
  axis: "#C2C2C8",
  track: theme.subtle,
  /**
   * Categorical hues in a fixed order chosen so neighbours stay apart for colour-blind readers.
   * Four of them are below 3:1 contrast on white, so every chart also names its series in text.
   */
  palette: ["#257DE0", "#F47230", "#00B894", "#F2A600", "#EE7FAC", "#008A17", "#6A4CE2", "#EC4647"],
  /** Series past the palette share this neutral tone: hues are never cycled or generated. */
  overflow: "#9A9AA5",
} as const;

/** The colour of the series (or slice) at `index`. */
export function seriesColor(index: number): string {
  return chartTheme.palette[index] ?? chartTheme.overflow;
}

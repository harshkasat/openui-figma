/**
 * The design tokens a designer can change. Everything a component draws is derived from these
 * five values by `ThemeResolver`; they live in the widget's synced state.
 */
export interface DesignTokens {
  /** Brand colour: primary buttons, selection, links, the first chart series. */
  accent: string;
  /** A grey whose hue tints every neutral (text, borders, backgrounds). */
  neutral: string;
  radius: "sharp" | "soft" | "round";
  density: "compact" | "comfortable";
  /** A font family the widget `Text` node can draw (Google Fonts). */
  font: string;
}

export interface ThemePreset {
  id: string;
  label: string;
  tokens: DesignTokens;
}

/** The choices the toolbar offers, as data. Every one of them gives a light theme. */
export const THEME_OPTIONS = {
  accents: [
    { option: "#5B5BD6", tooltip: "Iris" },
    { option: "#2563EB", tooltip: "Blue" },
    { option: "#0B7F73", tooltip: "Teal" },
    { option: "#2F7D5B", tooltip: "Forest" },
    { option: "#CC4210", tooltip: "Ember" },
    { option: "#D6336C", tooltip: "Rose" },
    { option: "#18181B", tooltip: "Ink" },
  ],
  neutrals: [
    { option: "#64748B", label: "Slate" },
    { option: "#737373", label: "Gray" },
    { option: "#78716C", label: "Stone" },
    { option: "#6B7A70", label: "Sage" },
  ],
  radii: [
    { option: "sharp", label: "Sharp" },
    { option: "soft", label: "Soft" },
    { option: "round", label: "Round" },
  ],
  densities: [
    { option: "comfortable", label: "Comfortable" },
    { option: "compact", label: "Compact" },
  ],
  /** Google fonts with Regular, Medium, Semi Bold and Bold: the weights the components use. */
  fonts: ["Inter", "IBM Plex Sans", "Manrope", "Poppins", "Space Grotesk", "Lora"],
} as const;

/** The preset catalogue. The first one is the default look. */
export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: "studio",
    label: "Studio",
    tokens: { accent: "#5B5BD6", neutral: "#64748B", radius: "soft", density: "comfortable", font: "Inter" },
  },
  {
    id: "mono",
    label: "Mono",
    tokens: { accent: "#18181B", neutral: "#737373", radius: "sharp", density: "compact", font: "Space Grotesk" },
  },
  {
    id: "bloom",
    label: "Bloom",
    tokens: { accent: "#D6336C", neutral: "#78716C", radius: "round", density: "comfortable", font: "Poppins" },
  },
  {
    id: "forest",
    label: "Forest",
    tokens: { accent: "#2F7D5B", neutral: "#6B7A70", radius: "soft", density: "comfortable", font: "Manrope" },
  },
  {
    id: "editorial",
    label: "Editorial",
    tokens: { accent: "#CC4210", neutral: "#78716C", radius: "sharp", density: "comfortable", font: "Lora" },
  },
];

export const DEFAULT_TOKENS: DesignTokens = THEME_PRESETS[0].tokens;

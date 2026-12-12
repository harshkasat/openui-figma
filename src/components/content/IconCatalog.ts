/** A circle as path data, so every icon is one `<path>`. */
function circle(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
}

/** A rounded rectangle as path data. */
function rect(x: number, y: number, w: number, h: number, r = 2): string {
  return (
    `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}` +
    `h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`
  );
}

const RING = circle(12, 12, 10);

/** Stroke icons on a 24x24 grid, named as in lucide (geometry after Feather/Lucide, MIT/ISC). */
const PATHS: Record<string, string> = {
  check: "M20 6 9 17l-5-5",
  x: "M18 6 6 18M6 6l12 12",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  "chevron-right": "m9 18 6-6-6-6",
  "chevron-left": "m15 18-6-6 6-6",
  "chevron-down": "m6 9 6 6 6-6",
  "chevron-up": "m18 15-6-6-6 6",
  "arrow-right": "M5 12h14M12 5l7 7-7 7",
  "arrow-left": "M19 12H5M12 19l-7-7 7-7",
  "arrow-up": "M12 19V5M5 12l7-7 7 7",
  "arrow-down": "M12 5v14M19 12l-7 7-7-7",
  circle: RING,
  "circle-dot": RING + circle(12, 12, 1),
  info: RING + "M12 16v-4M12 8h.01",
  "circle-alert": RING + "M12 8v4M12 16h.01",
  "circle-check": RING + "m9 12 2 2 4-4",
  "circle-x": RING + "m15 9-6 6M9 9l6 6",
  "circle-help": RING + "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01",
  "triangle-alert":
    "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3zM12 9v4M12 17h.01",
  clock: RING + "M12 6v6l4 2",
  globe: RING + "M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z",
  star: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  heart:
    "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" + circle(12, 7, 4),
  users:
    "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" +
    circle(9, 7, 4),
  search: circle(11, 11, 8) + "m21 21-4.3-4.3",
  house: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10",
  mail: rect(2, 4, 20, 16) + "m22 7-10 5L2 7",
  calendar: rect(3, 4, 18, 18) + "M16 2v4M8 2v4M3 10h18",
  "map-pin": "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" + circle(12, 10, 3),
  "trending-up": "M23 6l-9.5 9.5-5-5L1 18M17 6h6v6",
  "trending-down": "M23 18l-9.5-9.5-5 5L1 6M17 18h6v-6",
  "dollar-sign": "M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  zap: "M13 2 3 14h9l-1 8 10-12h-9l1-8z",
  "external-link": "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6",
  folder: "M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z",
  image: rect(3, 3, 18, 18) + circle(8.5, 8.5, 1.5) + "M21 15l-5-5L5 21",
  bell: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0",
  lock: rect(3, 11, 18, 11) + "M7 11V7a5 5 0 0 1 10 0v4",
  "shopping-cart":
    circle(9, 21, 1) + circle(20, 21, 1) + "M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6",
  tag: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01",
  "message-square": "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" + circle(12, 12, 3),
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z",
  camera:
    "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" + circle(12, 13, 4),
  sun:
    circle(12, 12, 5) +
    "M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42",
  cloud: "M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z",
  music: "M9 18V5l12-2v13" + circle(6, 18, 3) + circle(18, 16, 3),
  smartphone: rect(5, 2, 14, 20) + "M12 18h.01",
};

/** Older lucide names and common synonyms. */
const ALIASES: Record<string, string> = {
  "check-circle": "circle-check",
  "alert-circle": "circle-alert",
  "x-circle": "circle-x",
  "help-circle": "circle-help",
  "alert-triangle": "triangle-alert",
  home: "house",
  close: "x",
  "file-text": "file",
  "message-circle": "message-square",
};

/** The standard library's category fallbacks, narrowed to icons this catalog has. */
const CATEGORY_FALLBACKS: Record<string, string> = {
  account: "user",
  arrows: "arrow-right",
  charts: "activity",
  communication: "message-square",
  development: "code",
  devices: "smartphone",
  files: "file",
  finance: "dollar-sign",
  home: "house",
  mail: "mail",
  medical: "heart",
  multimedia: "music",
  navigation: "map-pin",
  notifications: "bell",
  people: "users",
  photography: "camera",
  seasons: "sun",
  security: "shield",
  shapes: "circle",
  shopping: "shopping-cart",
  time: "clock",
  weather: "cloud",
};

const DEFAULT_ICON = "circle-dot";

/**
 * Icons by lucide name. Widgets cannot load lucide at runtime, so a fixed set is built in; an
 * unknown name falls back to its category's icon, then to a dot. Only names are looked up, so
 * nothing from the model reaches the SVG markup.
 */
export class IconCatalog {
  private static own(table: Record<string, string>, key: string): string | undefined {
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
  }

  /** The catalog name `name` resolves to. */
  resolve(name: string, category = ""): string {
    const key = name.trim().toLowerCase();
    if (IconCatalog.own(PATHS, key)) return key;
    return (
      IconCatalog.own(ALIASES, key) ??
      IconCatalog.own(CATEGORY_FALLBACKS, category.trim().toLowerCase()) ??
      DEFAULT_ICON
    );
  }

  /** An `<svg>` string for the `SVG` primitive. `color` must be one of our own hex values. */
  svg(name: string, category: string, size: number, color: string): string {
    return (
      `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" ` +
      `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">` +
      `<path d="${PATHS[this.resolve(name, category)]}"/></svg>`
    );
  }
}

export const icons = new IconCatalog();

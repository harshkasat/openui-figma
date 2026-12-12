/** Colour arithmetic on `#RRGGBB` strings: what the theme needs to derive a palette. */
export class Color {
  /** True for `#RGB` and `#RRGGBB`. */
  static isHex(value: unknown): value is string {
    return typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
  }

  /** Red, green and blue from 0 to 255. */
  static rgb(hex: string): [number, number, number] {
    const digits = hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1, 7);
    const value = parseInt(digits, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  static hex(red: number, green: number, blue: number): string {
    const part = (channel: number) =>
      Math.round(Math.min(Math.max(channel, 0), 255)).toString(16).padStart(2, "0");
    return `#${part(red)}${part(green)}${part(blue)}`.toUpperCase();
  }

  /** From the 0..1 channels the Plugin API uses for paints and variables. */
  static fromUnit(color: { r: number; g: number; b: number }): string {
    return Color.hex(color.r * 255, color.g * 255, color.b * 255);
  }

  /** Hue 0..360, saturation and lightness 0..100. */
  static hsl(hex: string): { h: number; s: number; l: number } {
    const [r, g, b] = Color.rgb(hex).map((channel) => channel / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const spread = max - min;
    if (spread === 0) return { h: 0, s: 0, l: l * 100 };
    const s = spread / (1 - Math.abs(2 * l - 1));
    const h = max === r ? ((g - b) / spread) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
    return { h: (h * 60 + 360) % 360, s: s * 100, l: l * 100 };
  }

  static fromHsl(h: number, s: number, l: number): string {
    const saturation = Math.min(Math.max(s, 0), 100) / 100;
    const lightness = Math.min(Math.max(l, 0), 100) / 100;
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
    const channel = (offset: number) => {
      const k = (offset + (((h % 360) + 360) % 360) / 30) % 12;
      return (lightness - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
    };
    return Color.hex(channel(0), channel(8), channel(4));
  }

  /** `from` moved `amount` (0..1) of the way to `to`. */
  static mix(from: string, to: string, amount: number): string {
    const a = Color.rgb(from);
    const b = Color.rgb(to);
    return Color.hex(a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount);
  }

  /** WCAG relative luminance, 0 (black) to 1 (white). */
  static luminance(hex: string): number {
    const [r, g, b] = Color.rgb(hex).map((channel) => {
      const unit = channel / 255;
      return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /** WCAG contrast ratio, 1 to 21. */
  static contrast(a: string, b: string): number {
    const [light, dark] = [Color.luminance(a), Color.luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  }

  /** `hex`, darkened only as far as needed to reach `ratio` against `background`. */
  static readable(hex: string, background: string, ratio = 4.5): string {
    const { h, s, l } = Color.hsl(hex);
    for (let lightness = l; lightness >= 0; lightness -= 2) {
      const candidate = Color.fromHsl(h, s, lightness);
      if (Color.contrast(candidate, background) >= ratio) return candidate;
    }
    return "#000000";
  }
}

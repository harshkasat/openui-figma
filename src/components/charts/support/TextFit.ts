/**
 * Text sizes without measuring: widgets cannot measure text while rendering.
 * ponytail: one average glyph width for every character. Good enough to reserve gutters and cut
 * long labels; the widget Text `truncate` prop is the safety net when the estimate is short.
 */
export class TextFit {
  private static readonly GLYPH_WIDTH = 0.58;

  static width(text: string, fontSize: number): number {
    return text.length * fontSize * TextFit.GLYPH_WIDTH;
  }

  /** `text`, cut with an ellipsis when it is estimated to be wider than `maxWidth`. */
  static truncate(text: string, maxWidth: number, fontSize: number): string {
    if (TextFit.width(text, fontSize) <= maxWidth) return text;
    const keep = Math.max(1, Math.floor(maxWidth / (fontSize * TextFit.GLYPH_WIDTH)) - 1);
    return `${text.slice(0, keep).trimEnd()}…`;
  }
}

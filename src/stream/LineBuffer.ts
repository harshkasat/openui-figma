/**
 * Collects streamed text and releases it one completed line at a time. OpenUI Lang is one
 * statement per line, so a completed line is the smallest unit worth redrawing for.
 */
export class LineBuffer {
  private rest = "";

  /** Add a chunk; returns the lines it completed (possibly none). */
  push(chunk: string): string[] {
    const parts = (this.rest + chunk).split("\n");
    this.rest = parts.pop() ?? "";
    return parts.map(LineBuffer.trimCarriageReturn);
  }

  /** The unterminated last line, once the stream has ended. */
  flush(): string[] {
    const tail = LineBuffer.trimCarriageReturn(this.rest);
    this.rest = "";
    return tail ? [tail] : [];
  }

  private static trimCarriageReturn(line: string): string {
    return line.endsWith("\r") ? line.slice(0, -1) : line;
  }
}

import { isElementNode } from "@openuidev/lang-core";

/**
 * Reads props defensively. While a program streams, any prop can be missing, null or of the
 * wrong shape, and a component must still draw what it has.
 */
export class PropReader {
  private readonly props: Record<string, unknown>;

  /** @param props A component's props, or a plain object prop such as `{ src, alt }`. */
  constructor(props: unknown) {
    this.props = props && typeof props === "object" ? (props as Record<string, unknown>) : {};
  }

  /** The props of a sub-component element (an `X.ref` value); empty until it has arrived. */
  static ofElement(node: unknown): PropReader {
    return new PropReader(isElementNode(node) ? node.props : undefined);
  }

  /** A scalar prop as text; "" for anything else. */
  text(key: string): string {
    const value = this.props[key];
    const scalar = typeof value === "string" || typeof value === "number" || typeof value === "boolean";
    return scalar ? String(value) : "";
  }

  /** An array prop without holes; [] for anything else. */
  list(key: string): unknown[] {
    const value = this.props[key];
    return Array.isArray(value) ? value.filter((item) => item != null) : [];
  }

  value(key: string): unknown {
    return this.props[key];
  }

  /** The props of the sub-component element stored under `key`. */
  child(key: string): PropReader {
    return PropReader.ofElement(this.props[key]);
  }

  /** Looks an enum prop up in `table`; unknown or half-streamed values get the fallback entry. */
  pick<T>(key: string, table: Record<string, T>, fallback: string): T {
    const name = this.text(key);
    return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : table[fallback];
  }
}

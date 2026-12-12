import { theme } from "../components/theme";

/** JSX kept as plain data instead of widget nodes (see `captureJsx`). */
export interface VirtualNode {
  virtual: true;
  /** A widget primitive: `figma.widget.AutoLayout`, `Text`, ... */
  type: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

export function isVirtualNode(value: unknown): value is VirtualNode {
  return typeof value === "object" && value !== null && (value as VirtualNode).virtual === true;
}

let capturing = false;

/**
 * The JSX factory of the shipped bundles (set and injected by build.mjs): `figma.widget.h`,
 * plus the theme's font on every text node that does not name its own. It is the one place the
 * font token is applied.
 */
export function themedH(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) {
  const isText = type === figma.widget.Text || type === figma.widget.Input;
  const themed = isText && !props?.fontFamily ? { ...props, fontFamily: theme.fontFamily } : props;
  if (!capturing) return figma.widget.h(type, themed, ...children);
  const nested = (children as unknown[]).flat(Infinity as 1).filter((child) => child != null && child !== false);
  // Our own function components (CheckMark, OptionRow, ...) are drawn now, into the same tree.
  if (typeof type === "function" && !Object.values(figma.widget).includes(type as never)) {
    return type({ ...themed, children: nested });
  }
  return { virtual: true, type, props: { ...themed }, children: nested } satisfies VirtualNode;
}

/**
 * Run `render` with its JSX captured as `VirtualNode`s: the same components draw the same tree,
 * but as data that can be changed before it is turned into nodes (`LayerTree`).
 */
export function captureJsx<T>(render: () => T): T {
  capturing = true;
  try {
    return render();
  } finally {
    capturing = false;
  }
}

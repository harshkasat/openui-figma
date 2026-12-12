import type { VirtualNode } from "../core/jsx";
import { LayerTree } from "./LayerTree";

/** Space between the widget and the layers, and between one insert and the next. */
const GAP = 48;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Places a rendered UI on the canvas as real, editable layers next to the widget, using
 * `figma.createNodeFromJSXAsync` with the JSX the widget itself draws. Call it from an event
 * handler. Every failure is an `Error` whose message can be shown as it is.
 */
export class CanvasInserter {
  constructor(private readonly layers = new LayerTree()) {}

  /** Real frames exist only in Figma design files (FigJam has none). */
  static get supported(): boolean {
    try {
      return figma.editorType === "figma" && typeof figma.createNodeFromJSXAsync === "function";
    } catch {
      return false;
    }
  }

  /**
   * @param screen The captured JSX of the whole screen (`captureJsx`), its top frame named.
   * @param widgetId The widget node to place the layers beside.
   * @returns The new top frame: on the current page, selected and scrolled into view.
   */
  async insert(screen: VirtualNode, widgetId: string): Promise<SceneNode> {
    if (!CanvasInserter.supported) throw new Error("Insert on canvas works in Figma design files.");
    const clean = this.layers.clean(screen);
    // Text layers need their fonts loaded. A style a family does not have is simply skipped.
    await Promise.all(this.layers.fonts(clean).map((font) => figma.loadFontAsync(font).catch(() => undefined)));
    const node = await figma.createNodeFromJSXAsync(this.layers.build(clean));
    try {
      const widget = (await figma.getNodeByIdAsync(widgetId)) as (SceneNode & Partial<Box>) | null;
      const anchor = CanvasInserter.boxOf(widget) ?? { x: 0, y: 0, width: 0, height: 0 };
      figma.currentPage.appendChild(node);
      node.x = CanvasInserter.freeX(node, anchor, widgetId);
      node.y = anchor.y;
      figma.currentPage.selection = [node];
      figma.viewport.scrollAndZoomIntoView([node]);
      return node;
    } catch (error) {
      // Never leave layers behind that were not placed.
      node.remove();
      throw error;
    }
  }

  /**
   * The first x to the right of the widget where `node` overlaps nothing on the page, so a second
   * insert lands beside the first. ponytail: scans the page's top-level layers once per hit; fine
   * for boards, replace with a remembered position if pages get huge.
   */
  private static freeX(node: SceneNode, anchor: Box, widgetId: string): number {
    let x = anchor.x + anchor.width + GAP;
    const others = figma.currentPage.children.filter((other) => other.id !== node.id && other.id !== widgetId);
    for (let moved = true; moved; ) {
      moved = false;
      for (const other of others) {
        const box = CanvasInserter.boxOf(other);
        const overlaps =
          box && x < box.x + box.width && x + node.width > box.x && anchor.y < box.y + box.height && anchor.y + node.height > box.y;
        if (box && overlaps) {
          x = box.x + box.width + GAP;
          moved = true;
        }
      }
    }
    return x;
  }

  /** Position and size in page coordinates. */
  private static boxOf(node: unknown): Box | null {
    const candidate = node as { absoluteBoundingBox?: Box | null } & Partial<Box>;
    if (!candidate) return null;
    if (candidate.absoluteBoundingBox) return candidate.absoluteBoundingBox;
    const { x, y, width, height } = candidate;
    return typeof x === "number" && typeof y === "number" && typeof width === "number" && typeof height === "number"
      ? { x, y, width, height }
      : null;
  }
}

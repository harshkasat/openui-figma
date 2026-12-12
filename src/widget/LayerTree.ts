import type { ElementNode } from "@openuidev/lang-core";
import { theme } from "../components/theme";
import { isVirtualNode, type VirtualNode } from "../core/jsx";

/** Props that only mean something on a live widget; canvas layers cannot have them. */
const WIDGET_ONLY = ["onClick", "onTextEditEnd", "hoverStyle", "tooltip", "key"];
/** The prop that best says which instance of a component a layer is, in order of preference. */
const LABEL_PROPS = ["label", "title", "heading", "text", "name"];
const TEXT_STYLE = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "italic"];
const WEIGHT_STYLES: Record<string, string[]> = {
  "400": ["Regular"],
  "500": ["Medium"],
  "600": ["Semi Bold", "SemiBold"],
  "700": ["Bold"],
};

/**
 * Turns the JSX a render produced (captured with `captureJsx`) into JSX for real canvas layers:
 * no event handlers, no widget-only primitives, and layer names a designer can read. The tree is
 * the one the widget draws; nothing is rendered a second way.
 */
export class LayerTree {
  /**
   * Names the outermost layer of a component after it: "Card", "Button / Request invite".
   * Pass it to `NodeMapper` as its `decorate` hook.
   */
  static label(this: void, node: FigmaDeclarativeNode, element: ElementNode): FigmaDeclarativeNode {
    if (isVirtualNode(node) && !node.props.name) {
      const label = LABEL_PROPS.map((key) => element.props[key]).find((value) => typeof value === "string" && value);
      node.props.name = label ? `${element.typeName} / ${String(label).slice(0, 40)}` : element.typeName;
    }
    return node;
  }

  /** A copy of `node` that is valid as layers. Anything that is not a captured node is kept as is. */
  clean(node: unknown): unknown {
    if (Array.isArray(node)) return node.map((child) => this.clean(child));
    if (!isVirtualNode(node)) return node;
    if (node.type === figma.widget.Input) return this.inputAsLayers(node);
    const props = { ...node.props };
    for (const name of WIDGET_ONLY) delete props[name];
    return { ...node, props, children: node.children.map((child) => this.clean(child)) };
  }

  /** The widget nodes of a cleaned tree, ready for `figma.createNodeFromJSXAsync`. */
  build(node: unknown): FigmaDeclarativeNode {
    if (Array.isArray(node)) return node.map((child) => this.build(child));
    if (!isVirtualNode(node)) return node as FigmaDeclarativeNode;
    return figma.widget.h(node.type, node.props, ...node.children.map((child) => this.build(child)));
  }

  /** Every font the tree's text uses, to load before the layers are created. */
  fonts(node: unknown, found = new Map<string, FontName>()): FontName[] {
    if (Array.isArray(node)) node.forEach((child) => this.fonts(child, found));
    if (isVirtualNode(node)) {
      if (node.type === figma.widget.Text || node.type === figma.widget.Span) {
        const family = String(node.props.fontFamily ?? "Inter");
        for (const style of WEIGHT_STYLES[String(node.props.fontWeight ?? 400)] ?? ["Regular"]) {
          found.set(`${family}/${style}`, { family, style });
        }
      }
      this.fonts(node.children, found);
    }
    return [...found.values()];
  }

  /** A text field becomes its frame with a text layer: what was typed, or the placeholder. */
  private inputAsLayers(input: VirtualNode): VirtualNode {
    const { props } = input;
    const value = String(props.value ?? "");
    const placeholder = (props.placeholderProps ?? {}) as { fill?: unknown };
    const text: VirtualNode = {
      virtual: true,
      type: figma.widget.Text,
      props: {
        ...Object.fromEntries(TEXT_STYLE.filter((key) => props[key] !== undefined).map((key) => [key, props[key]])),
        fill: value ? props.fill : (placeholder.fill ?? theme.muted),
        width: "fill-parent",
        name: value ? "Value" : "Placeholder",
      },
      children: [value || String(props.placeholder ?? "")],
    };
    return {
      virtual: true,
      type: figma.widget.AutoLayout,
      props: { ...(props.inputFrameProps as object), width: props.width, name: props.name ?? "Input" },
      children: [text],
    };
  }
}

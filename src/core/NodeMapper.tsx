import { isElementNode, type ElementNode } from "@openuidev/lang-core";
import type { ComponentRegistry } from "./ComponentRegistry";
import { ElementScope } from "./ElementScope";
import type { RenderSession } from "./RenderSession";

const { Text } = figma.widget;

/** Turns lang-core's evaluated element tree into widget JSX using the registry's components. */
export class NodeMapper {
  /**
   * @param decorate Called with each component's drawn node and its element; what it returns is
   *   used instead (e.g. `LayerTree.label` names layers after their components).
   */
  constructor(
    private readonly registry: ComponentRegistry,
    private readonly session: RenderSession,
    private readonly decorate?: (node: FigmaDeclarativeNode, element: ElementNode) => FigmaDeclarativeNode,
  ) {}

  /** Renders any value: elements, arrays of them, and scalars as text. Anything else is skipped. */
  render = (value: unknown): FigmaDeclarativeNode =>
    this.renderValue(value, new ElementScope(this.session, ""));

  private renderValue(value: unknown, scope: ElementScope): FigmaDeclarativeNode {
    if (Array.isArray(value)) return value.map((item, index) => this.renderValue(item, scope.child(index)));
    if (isElementNode(value)) return this.renderElement(value, scope);
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return <Text fontSize={14}>{String(value)}</Text>;
    }
    return null;
  }

  private renderElement(element: ElementNode, scope: ElementScope): FigmaDeclarativeNode {
    const definition = this.registry.get(element.typeName);
    if (!definition) return null;
    // Each renderNode call of one component gets its own path segment, so paths stay unique.
    let calls = 0;
    try {
      const node = definition.component({
        props: element.props,
        renderNode: (value, options) =>
          this.renderValue(value, scope.child(`r${calls++}`, options?.form)),
        statementId: element.statementId,
        ui: scope,
      });
      return this.decorate ? this.decorate(node, element) : node;
    } catch (error) {
      // One broken component (e.g. a prop still streaming in) must not blank the whole widget.
      console.error(`[openui-figma] ${element.typeName} failed to render`, error);
      return null;
    }
  }
}

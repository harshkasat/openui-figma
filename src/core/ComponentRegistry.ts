import {
  createLibrary,
  defineComponent as coreDefineComponent,
  type ComponentRenderProps,
  type DefinedComponent,
  type Library,
} from "@openuidev/lang-core";
import type { z } from "zod/v4";
import type { $ZodObject } from "zod/v4/core";
import type { ElementScope } from "./ElementScope";

/** What a widget component's render function receives. */
export interface WidgetRenderProps<P = Record<string, unknown>>
  extends ComponentRenderProps<P, FigmaDeclarativeNode> {
  /** Renders children. `form` puts them inside the form of that name (what a Form does). */
  renderNode: (value: unknown, options?: { form?: string }) => FigmaDeclarativeNode;
  /** State, actions and streaming status. Widgets have no context API, so it is passed in. */
  ui: ElementScope;
}

/** A plain function returning widget JSX. No hooks: Figma only allows them in the widget itself. */
export type WidgetComponent<P = any> = (props: WidgetRenderProps<P>) => FigmaDeclarativeNode;

export type DefinedWidgetComponent<T extends $ZodObject = $ZodObject> = DefinedComponent<
  T,
  WidgetComponent<z.infer<T>>
>;

export type WidgetLibrary = Required<Library<WidgetComponent>>;

/**
 * Define a component: name, description, Zod props (key order = positional argument order in
 * OpenUI Lang) and a function that draws it with `figma.widget` JSX.
 */
export function defineComponent<T extends $ZodObject>(config: {
  name: string;
  description: string;
  props: T;
  component: WidgetComponent<z.infer<T>>;
}): DefinedWidgetComponent<T> {
  return coreDefineComponent(config);
}

/**
 * The set of components a widget can draw. Register your own next to (or instead of) the
 * defaults; `library` is the lang-core library the parser, prompt and renderer all read.
 */
export class ComponentRegistry {
  private readonly components = new Map<string, DefinedWidgetComponent<any>>();
  private built: WidgetLibrary | null = null;

  /** @param root The component every program's `root` statement must call. */
  constructor(private readonly root: string) {}

  /** Add components. A name registered twice keeps the latest definition. */
  register(...components: DefinedWidgetComponent<any>[]): this {
    for (const component of components) this.components.set(component.name, component);
    this.built = null;
    return this;
  }

  get(name: string): DefinedWidgetComponent<any> | undefined {
    return this.components.get(name);
  }

  /** Built once per change: lang-core memoizes parsers by library identity. */
  get library(): WidgetLibrary {
    this.built ??= createLibrary<WidgetComponent>({
      components: [...this.components.values()],
      root: this.root,
    });
    return this.built;
  }

  /** The system prompt that teaches a model this registry's components. */
  prompt(): string {
    return this.library.prompt({ bindings: true });
  }
}

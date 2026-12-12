import {
  resolveStateField,
  type ActionEvent,
  type ActionPlan,
  type ElementNode,
  type InferStateFieldValue,
  type OpenUIError,
  type StateField,
} from "@openuidev/lang-core";
import {
  createFieldValidator,
  type ActionConfig,
  type FieldValidator,
  type RendererView,
  type ToolProviderInput,
} from "@openuidev/lang-core/runtime";
import type { WidgetLibrary } from "./ComponentRegistry";
import { ProgramRuntime, type QueryData } from "./ProgramRuntime";

export interface RenderSessionOptions {
  library: WidgetLibrary;
  /** The OpenUI Lang received so far. */
  source: string;
  isStreaming: boolean;
  /** Persisted `$variables` and field values (the widget's synced state). */
  state: Record<string, unknown>;
  /** Called with the full state whenever a component or action changes it. */
  onStateUpdate: (state: Record<string, unknown>) => void;
  /** `@ToAssistant`, `@OpenUrl` and custom actions. A returned promise is awaited by the click. */
  onAction: (event: ActionEvent) => void | Promise<void>;
  /** Persisted UI state that is not part of the program: open tab, open select, form errors. */
  viewState?: Record<string, unknown>;
  onViewStateUpdate?: (viewState: Record<string, unknown>) => void;
  /** Tools for `Query` and `Mutation`: a function map or an MCP-style client. */
  tools?: ToolProviderInput;
  /** Saved Query / Mutation results (synced state), drawn until this sandbox has fetched. */
  queryData?: QueryData;
  onQueryDataUpdate?: (data: QueryData) => void;
  /**
   * The conversation's runtime (`ProgramRuntime.keep`). Needed for Query and Mutation, whose
   * results must outlive a render. Without it each session gets a runtime of its own.
   */
  runtime?: ProgramRuntime;
}

/**
 * One render of one program: parses and evaluates `source` with lang-core and exposes what
 * components need (state fields, actions, view state). The Figma counterpart of svelte-lang's
 * RendererRuntimeBinding + context.
 */
export class RenderSession {
  /** The evaluated element tree, or null while nothing renderable has arrived. */
  readonly root: ElementNode | null;
  readonly isStreaming: boolean;
  /** Parser, runtime and query errors for the finished program (empty while streaming). */
  readonly errors: OpenUIError[];

  private readonly runtime: ProgramRuntime;
  private readonly view: RendererView;
  private readonly forms = new Map<string, FieldValidator>();
  private viewState: Record<string, unknown>;

  constructor(private readonly options: RenderSessionOptions) {
    this.runtime = options.runtime ?? new ProgramRuntime(options.library);
    const { view, root } = this.runtime.render(options);
    this.view = view;
    this.root = root;
    this.isStreaming = options.isStreaming;
    this.errors = this.runtime.errors;
    this.viewState = { ...options.viewState };
  }

  /** A query is loading and has nothing to show yet. */
  get isLoading(): boolean {
    return this.options.queryData?.loading === true;
  }

  /** Resolves when no query is loading; keep the widget alive on it (`waitForTask`). */
  settled(): Promise<void> {
    return this.runtime.settled();
  }

  /** The current value of a `$variable` or form entry. */
  getState(name: string): unknown {
    return this.view.store.get(name);
  }

  /**
   * Run a component's action (`@Set`, `@Reset`, `@ToAssistant`, `@OpenUrl`, or several in
   * `Action([...])`). Resolves when the action's async work is done, so returning it from a click
   * handler keeps the widget alive, e.g. while an answer streams in.
   */
  async triggerAction(
    label: string,
    action?: ActionPlan | ActionConfig,
    formName?: string,
  ): Promise<void> {
    await this.runtime.triggerAction(label, formName, action);
  }

  /**
   * A component's view of one field: bound to a `$variable` when `binding` is one (a prop
   * declared with `reactive()`), else a field stored under `name` (inside `formName`, if any).
   */
  stateField<T>(
    name: string,
    binding: T,
    formName?: string,
    componentType?: string,
  ): StateField<InferStateFieldValue<T>> {
    const { store, evaluationContext, getFieldValue, setFieldValue } = this.view;
    return resolveStateField(
      name,
      binding,
      store,
      evaluationContext,
      (field) => getFieldValue(formName, field),
      (field, value) => setFieldValue(formName, componentType, field, value),
    );
  }

  getViewState(key: string): unknown {
    return this.viewState[key];
  }

  /** Persist a piece of UI state. Several writes in one handler accumulate. */
  setViewState(key: string, value: unknown): void {
    if (JSON.stringify(this.viewState[key]) === JSON.stringify(value)) return;
    this.viewState = { ...this.viewState, [key]: value };
    this.options.onViewStateUpdate?.(this.viewState);
  }

  /** The validator of the form called `name`; its errors live in view state. */
  formValidator(name: string): FieldValidator {
    let validator = this.forms.get(name);
    if (!validator) {
      const key = `form:${name}:errors`;
      const read = () => (this.getViewState(key) ?? {}) as Record<string, string | undefined>;
      validator = createFieldValidator({
        get: read,
        update: (next) => this.setViewState(key, typeof next === "function" ? next(read()) : next),
      });
      this.forms.set(name, validator);
    }
    return validator;
  }
}

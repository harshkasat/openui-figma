import { evaluateRoot, type ElementNode, type OpenUIError } from "@openuidev/lang-core";
import {
  createRendererRuntime,
  type RendererRuntime,
  type RendererView,
} from "@openuidev/lang-core/runtime";
import type { WidgetLibrary } from "./ComponentRegistry";
import type { RenderSessionOptions } from "./RenderSession";

/** Query and Mutation results as they are kept in synced state. */
export interface QueryData {
  /** The latest result of each Query / Mutation statement, by statement name. */
  refs: Record<string, unknown>;
  /** A query is loading for the first time (there is nothing to show for it yet). */
  loading: boolean;
}

export const NO_QUERY_DATA: QueryData = { refs: {}, loading: false };

const isMutationResult = (value: unknown): value is { status: string } =>
  !!value && typeof value === "object" && typeof (value as { status?: unknown }).status === "string";

/**
 * The lang-core runtime of one conversation. Kept across renders (`ProgramRuntime.keep`) it holds
 * what must outlive a render: running queries, their results and mutation status. The sandbox can
 * still be torn down between interactions, so results are also written to synced state
 * (`onQueryDataUpdate`) and a fresh runtime draws those until its own fetches return.
 */
export class ProgramRuntime {
  private static readonly kept = new Map<string, { key: string; runtime: ProgramRuntime }>();

  /** The runtime for `slot` (a widget node id); a new `key` (a new conversation) replaces it. */
  static keep(slot: string, key: string, library: WidgetLibrary): ProgramRuntime {
    const held = ProgramRuntime.kept.get(slot);
    if (held?.key === key && held.runtime.library === library) return held.runtime;
    held?.runtime.dispose();
    const runtime = new ProgramRuntime(library);
    ProgramRuntime.kept.set(slot, { key, runtime });
    return runtime;
  }

  /** Parser, runtime and query errors of the last render (empty while streaming). */
  errors: OpenUIError[] = [];

  private readonly runtime: RendererRuntime;
  private readonly pendingActions: Promise<void>[] = [];
  private options!: RenderSessionOptions;
  private view!: RendererView;
  private mounted = false;
  private persistQueued = false;
  private persistedJson = "";

  constructor(readonly library: WidgetLibrary) {
    this.runtime = createRendererRuntime({
      library,
      // Read live: every render hands in the current synced state, tools and callbacks.
      initialState: () => this.options.state,
      toolProvider: () => this.options.tools,
      callbacks: () => ({
        onStateUpdate: (state) => this.options.onStateUpdate(state),
        onError: (errors) => {
          this.errors = errors;
        },
        onAction: (event) => {
          const task = this.options.onAction(event);
          if (task) this.pendingActions.push(task);
        },
      }),
    });
    // Store and query notifications can arrive in the middle of a render (a commit starts a
    // fetch), and rendering must not write state: persist on the next microtask.
    this.runtime.subscribe(() => this.schedulePersist());
  }

  /**
   * Same sequence as lang-core's reference driver (runtime/renderer/__tests__/headless.ts):
   * render, mount the first time or commit after, render again.
   */
  render(options: RenderSessionOptions): { view: RendererView; root: ElementNode | null } {
    this.options = options;
    this.runtime.render(options.source, options.isStreaming);
    if (this.mounted) this.runtime.commit();
    else {
      this.mounted = true;
      this.runtime.mount();
    }
    const { view, tree } = this.runtime.render(options.source, options.isStreaming);
    this.view = view;
    return { view, root: this.rootWithSavedResults(tree.root) };
  }

  /** Run an action once no query is mid-flight; resolves when its async work is done. */
  async triggerAction(...args: Parameters<RendererView["triggerAction"]>): Promise<void> {
    await this.settled();
    await this.view.triggerAction(...args);
    await Promise.all(this.pendingActions.splice(0));
  }

  /** Resolves when no query is loading. Keep the widget alive on it so results can be saved. */
  async settled(): Promise<void> {
    for (;;) {
      // A finished query starts the queries that wait on it right after notifying.
      await Promise.resolve();
      if (!this.view.queryManager.isAnyLoading()) return;
      await new Promise<void>((resolve) => {
        const stop = this.runtime.subscribe(() => {
          stop();
          resolve();
        });
      });
    }
  }

  dispose(): void {
    this.runtime.unmount();
  }

  /** A statement's result: this runtime's, or the saved one until this runtime has fetched. */
  private resolveRef(name: string): unknown {
    const live = this.view.evaluationContext.resolveRef(name);
    const saved = this.options.queryData?.refs[name];
    if (saved === undefined) return live;
    const snapshot = this.view.queryManager.getSnapshot();
    const firstLoad =
      snapshot.__openui_loading.includes(name) && !snapshot.__openui_refetching.includes(name);
    if (firstLoad) return saved;
    // A fresh runtime knows no mutation history: keep showing the saved outcome.
    if (isMutationResult(live) && live.status === "idle" && isMutationResult(saved)) return saved;
    return live;
  }

  /** The runtime's own tree, re-evaluated against saved results when there are any. */
  private rootWithSavedResults(liveRoot: ElementNode | null): ElementNode | null {
    const result = this.runtime.getParseResult();
    if (!result || Object.keys(this.options.queryData?.refs ?? {}).length === 0) return liveRoot;
    const ctx = { ...this.view.evaluationContext, resolveRef: (name: string) => this.resolveRef(name) };
    return evaluateRoot(result, { ctx, library: this.library, store: this.view.store, errors: [] });
  }

  private schedulePersist(): void {
    if (this.persistQueued) return;
    this.persistQueued = true;
    void Promise.resolve().then(() => {
      this.persistQueued = false;
      this.persist();
    });
  }

  private persist(): void {
    if (!this.view || !this.options.onQueryDataUpdate) return;
    const snapshot = this.view.queryManager.getSnapshot();
    const saved = this.options.queryData ?? NO_QUERY_DATA;
    const refs: Record<string, unknown> = {};
    for (const name of Object.keys(snapshot)) {
      if (!name.startsWith("__openui_")) refs[name] = this.resolveRef(name);
    }
    const data: QueryData = {
      refs,
      loading: snapshot.__openui_loading.some((name) => !(name in saved.refs)),
    };
    const json = JSON.stringify(data);
    if (json === this.persistedJson || json === JSON.stringify(saved)) return;
    this.persistedJson = json;
    this.options.onQueryDataUpdate(JSON.parse(json));
  }
}

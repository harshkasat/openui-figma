import { PublicError } from "./PublicError.mjs";

export class SpecUnavailableError extends PublicError {
  constructor() {
    super("spec_unavailable", "The component list is not built yet. The server owner needs to run the build.", 503);
  }
}

/**
 * The widget's component library as a prompt spec (signatures and descriptions), read from the
 * built renderer so the model is taught exactly the components the widget can draw.
 *
 * The bundle reads `figma.widget` while it loads, so a stand-in `figma` exists for the length of
 * the import. Nothing is drawn here: only the registry's `library.toSpec()` is used.
 */
export class WidgetLibrarySpec {
  #spec;

  /** @param libraryUrl The built ES module that exports `createDefaultRegistry` (dist/lib.mjs). */
  constructor(libraryUrl = new URL("../dist/lib.mjs", import.meta.url)) {
    this.libraryUrl = libraryUrl;
  }

  /** Loaded once per process: rebuild the widget and restart the server to pick up new components. */
  load() {
    this.#spec ??= this.#read().catch((error) => {
      this.#spec = undefined;
      console.error(`[spec] cannot load ${this.libraryUrl}: ${error.message}. Run "npm run build".`);
      throw new SpecUnavailableError();
    });
    return this.#spec;
  }

  async #read() {
    const { createDefaultRegistry } = await this.#importWithFigmaStandIn();
    const spec = createDefaultRegistry().library.toSpec();
    if (Object.keys(spec.components ?? {}).length === 0) throw new Error("the library lists no components");
    return spec;
  }

  async #importWithFigmaStandIn() {
    if (globalThis.figma) return import(this.libraryUrl);
    // Any `const { AutoLayout, Text } = figma.widget` gets the name back as a string.
    globalThis.figma = { widget: new Proxy({}, { get: (_, name) => name }) };
    try {
      return await import(this.libraryUrl);
    } finally {
      delete globalThis.figma;
    }
  }
}

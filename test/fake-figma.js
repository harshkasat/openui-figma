// A stand-in for the `figma` global, enough to run the widget without the Figma app.
// Plain script with no imports, so the same file runs in Node, in a bare `vm` context and inside
// QuickJS. It defines `FakeFigma` on globalThis.
//
// - `widget.h` builds plain `{ type, props, children }` objects instead of canvas nodes.
// - Synced state is a Map; `render()` calls the registered widget like Figma does after a change.
// - `showUI` plays the hidden iframe: it answers each request with the lines `respond` returns,
//   re-rendering after every line as Figma would.
class FakeFigma {
  constructor(respond = () => []) {
    this.respond = respond;
    this.syncedState = new Map();
    this.requests = [];
    this.openedUrls = [];
    this.tasks = [];
    /** Text content of the widget after each streamed line. */
    this.frames = [];
    this.widgetFunction = null;
    this.effects = [];

    const self = this;
    const names = [
      "AutoLayout", "Frame", "Text", "Input", "SVG", "Rectangle", "Fragment", "Ellipse", "Image",
      "Span", "Line",
    ];
    this.widget = {
      ...Object.fromEntries(names.map((name) => [name, name])),
      h(type, props, ...children) {
        const flat = children.flat(Infinity).filter((child) => child != null && child !== false);
        if (typeof type === "function") return type({ ...props, children: flat });
        return { type, props: props || {}, children: flat };
      },
      useSyncedState(key, initial) {
        if (!self.syncedState.has(key)) {
          self.syncedState.set(key, typeof initial === "function" ? initial() : initial);
        }
        const set = (value) => {
          // Figma only stores JSON: fail loudly on anything else.
          self.syncedState.set(key, JSON.parse(JSON.stringify(value)));
        };
        return [self.syncedState.get(key), set];
      },
      waitForTask: (task) => void self.tasks.push(task),
      useWidgetNodeId: () => "fake-widget",
      useEffect: (effect) => void self.effects.push(effect),
      register: (widgetFunction) => void (self.widgetFunction = widgetFunction),
    };

    this.ui = {
      onmessage: null,
      close() {},
      postMessage: (message) => {
        self.requests.push(message.request);
        // `respond` returns the answer's lines, or { mode, source, lines } to set the headers.
        const answer = self.respond(message.request);
        const lines = Array.isArray(answer) ? answer : answer.lines;
        const meta = { mode: answer.mode || "full", source: answer.source || "replay" };
        self.ui.onmessage({ type: "meta", meta });
        for (const line of lines) {
          self.ui.onmessage({ type: "lines", lines: [line] });
          self.frames.push(FakeFigma.texts(self.render()));
        }
        self.ui.onmessage({ type: "done" });
      },
    };
  }

  showUI() {
    // The real iframe loads asynchronously and then announces itself.
    Promise.resolve().then(() => this.ui.onmessage({ type: "ready" }));
  }

  openExternal(url) {
    this.openedUrls.push(url);
  }

  /** Run the widget function against the current synced state. */
  render() {
    const tree = this.widgetFunction();
    // Effects run after each render, as in Figma.
    for (const effect of this.effects.splice(0)) effect();
    return tree;
  }

  /** Every node in a rendered tree matching `predicate`, depth first. */
  static findAll(node, predicate, found = []) {
    if (node && typeof node === "object") {
      if (predicate(node)) found.push(node);
      for (const child of node.children || []) FakeFigma.findAll(child, predicate, found);
    }
    return found;
  }

  /** All text in a rendered tree, in order. */
  static texts(node) {
    return FakeFigma.findAll(node, (n) => n.type === "Text").map((n) => n.children.join(""));
  }

  /** The clickable node whose text is `label`. */
  static button(node, label) {
    const [match] = FakeFigma.findAll(
      node,
      (n) => typeof n.props.onClick === "function" && FakeFigma.texts(n).includes(label),
    );
    if (!match) throw new Error(`No button labelled "${label}"`);
    return match;
  }
}

globalThis.FakeFigma = FakeFigma;

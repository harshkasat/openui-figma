// A stand-in for the `figma` global, enough to run the widget without the Figma app.
// Plain script with no imports, so the same file runs in Node, in a bare `vm` context and inside
// QuickJS. It defines `FakeFigma` on globalThis.
//
// - `widget.h` builds plain `{ type, props, children }` objects instead of canvas nodes.
// - Synced state is a Map; `render()` calls the registered widget like Figma does after a change.
// - `showUI` plays the hidden iframe: it answers each request with the lines `respond` returns,
//   re-rendering after every line as Figma would. A `handoff` message (the visible window) is
//   recorded instead.
// - `usePropertyMenu` keeps the toolbar's items and change handler in `propertyMenu`.
// - `fileStyles` is what the Plugin API's local styles and variables calls return.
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
    /** The toolbar as last rendered: { items, onChange }. */
    this.propertyMenu = null;
    this.notifications = [];
    /** Every showUI call's options, and every program sent to the Handoff window. */
    this.shownUis = [];
    this.handoffs = [];
    this.fileStyles = { paints: [], variables: [], texts: [] };
    this.editorType = "figma";
    /** The page: the widget node, plus whatever Insert on canvas adds. */
    this.widgetNode = { id: "fake-widget", x: 100, y: 50, width: 440, height: 600 };
    this.currentPage = {
      children: [this.widgetNode],
      selection: [],
      appendChild: (node) => void self.currentPage.children.push(node),
    };
    this.viewport = { scrolledTo: [], scrollAndZoomIntoView: (nodes) => void self.viewport.scrolledTo.push(nodes) };
    /** Every tree handed to createNodeFromJSXAsync, and every font loaded before it. */
    this.createdFromJsx = [];
    this.loadedFonts = [];
    this.variables = { getLocalVariablesAsync: async () => self.fileStyles.variables };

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
      usePropertyMenu: (items, onChange) => void (self.propertyMenu = { items, onChange }),
      register: (widgetFunction) => void (self.widgetFunction = widgetFunction),
    };

    this.ui = {
      onmessage: null,
      close() {},
      postMessage: (message) => {
        if (message.type === "handoff") return void self.handoffs.push(message.program);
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

  showUI(html, options) {
    this.shownUis.push(options || {});
    // The real iframe loads asynchronously and then announces itself.
    Promise.resolve().then(() => this.ui.onmessage({ type: "ready" }));
  }

  openExternal(url) {
    this.openedUrls.push(url);
  }

  notify(message) {
    this.notifications.push(message);
  }

  async loadFontAsync(font) {
    this.loadedFonts.push(`${font.family}/${font.style}`);
  }

  /** Plays Figma creating layers from widget JSX: records the tree, returns a movable node. */
  async createNodeFromJSXAsync(jsx) {
    this.createdFromJsx.push(jsx);
    const node = {
      id: `layer-${this.createdFromJsx.length}`,
      name: jsx.props.name,
      x: 0,
      y: 0,
      width: jsx.props.width,
      height: 500,
      removed: false,
      remove: () => {
        node.removed = true;
        this.currentPage.children = this.currentPage.children.filter((child) => child !== node);
      },
    };
    return node;
  }

  async getNodeByIdAsync(id) {
    return this.currentPage.children.find((node) => node.id === id) || null;
  }

  async getLocalPaintStylesAsync() {
    return this.fileStyles.paints;
  }

  async getLocalTextStylesAsync() {
    return this.fileStyles.texts;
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

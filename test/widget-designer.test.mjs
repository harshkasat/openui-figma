// The shipped widget (dist/code.js) with a fake `figma`: the toolbar restyles the UI through
// synced state, "Use this file's styles" reads the file, Insert on canvas hands Figma a clean
// layer tree, Handoff opens the window with the program, and Remix asks the model for another
// layout only when there is a model.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const poll = read("../server/recordings/poll.openui").trimEnd().split("\n");

/** The widget in its own context. `globals` adds sandbox globals such as `fetch`. */
function startWidget(respond = () => ({ source: "replay", lines: poll }), globals = {}, setup = "") {
  const context = vm.createContext({ console, ...globals });
  vm.runInContext(read("./fake-figma.js"), context);
  context.respond = respond;
  vm.runInContext(`var __html__ = "<ui>"; var figma = new FakeFigma(respond); ${setup}`, context);
  vm.runInContext(read("../dist/code.js"), context);
  const { figma, FakeFigma } = context;
  const widget = {
    figma,
    FakeFigma,
    render: () => figma.render(),
    texts: () => FakeFigma.texts(figma.render()),
    click: (label) => FakeFigma.button(figma.render(), label).props.onClick(),
    /** Pick something in the toolbar, as Figma does: the handler of the last render is called. */
    menu(propertyName, propertyValue) {
      figma.render();
      return figma.propertyMenu.onChange({ propertyName, propertyValue });
    },
    menuItem(propertyName) {
      figma.render();
      return figma.propertyMenu.items.find((item) => item.propertyName === propertyName);
    },
    async settle() {
      figma.render();
      await Promise.all(figma.tasks);
    },
  };
  return widget;
}
const primaryFill = (widget, label) => widget.FakeFigma.button(widget.render(), label).props.fill;

test("the empty widget tells a designer what it is for, with no dark surfaces", () => {
  const widget = startWidget();
  assert.ok(widget.texts().includes("Describe a screen. Get working UI on your board, in your design system."));
  const [input] = widget.FakeFigma.findAll(widget.render(), (n) => n.type === "Input");
  assert.match(input.props.placeholder, /Describe a screen/);
  assert.equal(widget.render().props.width, 440);
});

test("toolbar changes are stored in synced state and restyle the UI on screen", async () => {
  const widget = startWidget();
  await widget.click("Poll");
  const before = primaryFill(widget, "+1 Tabs");
  assert.equal(widget.menuItem("preset").selectedOption, "studio");

  await widget.menu("preset", "forest");
  const tokens = widget.figma.syncedState.get("tokens");
  assert.equal(tokens.accent, "#2F7D5B");
  assert.equal(widget.menuItem("preset").selectedOption, "forest");
  assert.equal(primaryFill(widget, "+1 Tabs"), "#2F7D5B");
  assert.notEqual(before, "#2F7D5B");
  assert.ok(widget.FakeFigma.findAll(widget.render(), (n) => n.type === "Text").every((n) => n.props.fontFamily === "Manrope"));

  await widget.menu("accent", "#D6336C");
  await widget.menu("radius", "sharp");
  await widget.menu("density", "compact");
  await widget.menu("font", "Poppins");
  assert.deepEqual(JSON.parse(JSON.stringify(widget.figma.syncedState.get("tokens"))), {
    accent: "#D6336C", neutral: tokens.neutral, radius: "sharp", density: "compact", font: "Poppins",
  });
  assert.equal(widget.menuItem("preset").selectedOption, "custom");
  assert.equal(primaryFill(widget, "+1 Tabs"), "#D6336C");

  // The UI still works after a restyle: state is untouched.
  await widget.click("+1 Tabs");
  assert.ok(widget.texts().includes("Tabs: 1"));
});

test('"Use this file\'s styles" takes accent, neutral and font from the file', async () => {
  const widget = startWidget();
  await widget.click("Poll");
  widget.figma.fileStyles = {
    paints: [
      { name: "Brand/Primary", paints: [{ type: "SOLID", color: { r: 0, g: 1 / 3, b: 1 } }] },
      { name: "Hero gradient", paints: [{ type: "GRADIENT_LINEAR" }] },
    ],
    variables: [
      { name: "neutral/500", valuesByMode: { "1:0": { r: 0.42, g: 0.447, b: 0.502, a: 1 } } },
      { name: "alias", valuesByMode: { "1:0": { type: "VARIABLE_ALIAS", id: "x" } } },
    ],
    texts: [{ name: "Body", fontName: { family: "Manrope", style: "Regular" } }],
  };
  await widget.menu("fileStyles");
  const tokens = widget.figma.syncedState.get("tokens");
  assert.equal(tokens.accent, "#0055FF");
  assert.equal(tokens.neutral, "#6B7280");
  assert.equal(tokens.font, "Manrope");
  assert.equal(tokens.radius, "soft", "tokens the file does not define are kept");
  assert.match(widget.figma.notifications.at(-1), /Using this file's styles/);
  assert.equal(primaryFill(widget, "+1 Tabs"), "#0055FF");
  assert.equal(widget.menuItem("accent").selectedOption, "#0055FF");
});

test('"Use this file\'s styles" says so when the file has none, or the editor has no such API', async () => {
  const widget = startWidget();
  await widget.menu("fileStyles");
  assert.match(widget.figma.notifications.at(-1), /no local colour or text styles/);
  assert.equal(widget.figma.syncedState.get("tokens").accent, "#5B5BD6");

  // FigJam-like: the calls are missing or throw.
  widget.figma.getLocalPaintStylesAsync = undefined;
  widget.figma.variables = undefined;
  widget.figma.getLocalTextStylesAsync = async () => {
    throw new Error("not available in this editor");
  };
  await widget.menu("fileStyles");
  assert.equal(widget.figma.notifications.length, 2);
  assert.match(widget.figma.notifications.at(-1), /no local colour or text styles/);
});

test("Handoff opens the visible window and sends it the program on screen", async () => {
  const widget = startWidget();
  await widget.menu("handoff");
  assert.match(widget.figma.notifications.at(-1), /Nothing to hand off/);
  assert.equal(widget.figma.handoffs.length, 0);

  await widget.click("Poll");
  const hiddenUis = widget.figma.shownUis.length;
  assert.ok(widget.figma.shownUis.every((options) => options.visible === false), "streaming keeps the iframe hidden");

  let closed = false;
  const open = widget.menu("handoff").then(() => void (closed = true));
  await new Promise(setImmediate);
  assert.equal(widget.figma.shownUis.length, hiddenUis + 1);
  assert.equal(widget.figma.shownUis.at(-1).visible, true);
  assert.deepEqual([...widget.figma.handoffs], [widget.figma.syncedState.get("source")]);
  assert.match(widget.figma.handoffs[0], /^root = Stack/);
  assert.equal(closed, false, "the widget stays alive while the window is open");

  widget.figma.ui.onmessage({ type: "close" });
  await open;
  assert.equal(closed, true);

  // The streaming iframe still works afterwards, and takes over an open Handoff window.
  const reopened = widget.menu("handoff");
  await new Promise(setImmediate);
  await widget.click("Poll");
  await reopened;
  assert.equal(widget.figma.shownUis.at(-1).visible, false);
  assert.ok(widget.texts().includes("Team poll"));
});

test("the iframe document has both modes: streaming and the Handoff window", () => {
  const html = read("../dist/ui.html");
  assert.match(html, /id="handoff"/);
  assert.match(html, /React, Vue, Svelte, SwiftUI and Compose/);
  assert.match(html, /id="copy"/);
  assert.match(html, /"handoff"/, "the script handles the handoff message");
  assert.match(html, /"start"/, "and still handles a stream request");
});

test("Remix is offered only with a live model and sends a follow-up for another layout", async () => {
  const replay = startWidget();
  await replay.click("Poll");
  await replay.settle();
  assert.ok(!replay.texts().includes("Remix"), "no model: no Remix");

  // The server says it is live (GET /status), although the UI on screen is a recording.
  const asked = [];
  const fetch = async (url) => (asked.push(url), { json: async () => ({ live: true, model: "m" }) });
  const live = startWidget((request) => {
    if (request.body.recording) return { source: "replay", lines: poll };
    return { mode: "patch", source: "live", lines: ['header = CardHeader("Remixed")'] };
  }, { fetch });
  assert.ok(!live.texts().includes("Remix"), "nothing on screen yet");
  await live.settle();
  assert.deepEqual(asked, ["http://localhost:8787/status"]);
  assert.equal(live.figma.syncedState.get("serverLive"), true);
  await live.click("Poll");
  assert.ok(live.texts().includes("Remix"));

  const program = live.figma.syncedState.get("source");
  await live.click("Remix");
  const request = live.figma.requests.at(-1);
  assert.match(request.body.message, /different layout/);
  assert.equal("recording" in request.body, false, "Remix goes to the model");
  assert.equal(request.body.messages.at(-1).content, program, "as a follow-up on the program on screen");
  assert.ok(live.texts().includes("Remixed") && live.texts().includes("Live"));
  assert.equal(asked.length, 1, "the server is asked once per run");

  // No /status answer, but the last answer came from a model: Remix is offered too.
  const typed = startWidget(() => ({ source: "live", lines: poll }));
  const [input] = typed.FakeFigma.findAll(typed.render(), (n) => n.type === "Input");
  input.props.onTextEditEnd({ characters: "a poll please" });
  await Promise.all(typed.figma.tasks);
  assert.ok(typed.texts().includes("Remix"));
});

const form = read("../server/recordings/form.openui").trimEnd().split("\n");
const byRecording = ({ body }) => ({ source: "replay", lines: body.recording === "form" ? form : poll });
const names = (FakeFigma, tree) => FakeFigma.findAll(tree, (n) => n.props.name).map((n) => n.props.name);

test("Insert on canvas hands Figma the UI on screen as clean, named layers in the current theme and state", async () => {
  const widget = startWidget(byRecording);
  const { figma, FakeFigma } = widget;
  assert.ok(!widget.texts().includes("Insert on canvas"), "nothing on screen: nothing to insert");
  assert.equal(widget.menuItem("insert"), undefined);

  await widget.click("Poll");
  await widget.click("+1 Tabs");
  await widget.menu("preset", "forest");
  assert.equal(widget.menuItem("insert").itemType, "action");
  await widget.click("Insert on canvas");

  assert.equal(figma.createdFromJsx.length, 1);
  const [layers] = figma.createdFromJsx;
  const every = FakeFigma.findAll(layers, () => true);
  for (const node of every) {
    for (const prop of ["onClick", "onTextEditEnd", "hoverStyle", "tooltip", "key"]) {
      assert.equal(prop in node.props, false, `${node.type} "${node.props.name ?? ""}" still has ${prop}`);
    }
    assert.notEqual(node.type, "Input");
  }
  assert.equal(layers.props.name, "Show me a poll", "the top frame is named from the prompt");
  assert.equal(layers.type, "AutoLayout");
  const layerNames = names(FakeFigma, layers);
  for (const expected of ["Stack", "Card", "CardHeader / Team poll", "Button / +1 Tabs"]) {
    assert.ok(layerNames.includes(expected), `a layer named "${expected}" in ${layerNames.join(", ")}`);
  }
  const texts = FakeFigma.texts(layers);
  assert.ok(texts.includes("Tabs: 1"), "the current state is what is inserted");
  for (const chrome of ["OpenUI", "Insert on canvas", "ready", "Poll"]) {
    assert.ok(!texts.includes(chrome), `the widget's own "${chrome}" is not inserted`);
  }
  const button = FakeFigma.findAll(layers, (n) => n.props.name === "Button / +1 Tabs")[0];
  assert.equal(button.props.fill, "#2F7D5B", "the current tokens");
  assert.ok(FakeFigma.findAll(layers, (n) => n.type === "Text").every((n) => n.props.fontFamily === "Manrope"));
  assert.ok(figma.loadedFonts.includes("Manrope/Regular") && figma.loadedFonts.includes("Manrope/Bold"));

  // Beside the widget (x 100, width 440), on the page, selected and in view.
  const [, first] = figma.currentPage.children;
  assert.deepEqual([first.x, first.y], [100 + 440 + 48, 50]);
  assert.deepEqual([...figma.currentPage.selection], [first]);
  assert.deepEqual([...figma.viewport.scrolledTo.at(-1)], [first]);
  assert.match(figma.notifications.at(-1), /Inserted "Show me a poll" as editable layers/);

  // A second insert, from the toolbar this time, lands beside the first.
  await widget.menu("insert");
  const second = figma.currentPage.children[2];
  assert.equal(second.x, first.x + first.width + 48);
  assert.equal(second.y, first.y);

  // The widget itself is untouched and still works.
  await widget.click("+1 Tabs");
  assert.ok(widget.texts().includes("Tabs: 2"));
});

test("a text field is inserted as its frame with a text layer: the typed value or the placeholder", async () => {
  const widget = startWidget(byRecording);
  const { figma, FakeFigma } = widget;
  await widget.click("Form");
  const inputs = FakeFigma.findAll(widget.render(), (n) => n.type === "Input");
  inputs[1].props.onTextEditEnd({ characters: "Ada Lovelace" });
  await widget.click("Insert on canvas");

  const [layers] = figma.createdFromJsx;
  assert.equal(FakeFigma.findAll(layers, (n) => n.type === "Input").length, 0);
  const value = FakeFigma.findAll(layers, (n) => n.props.name === "Value")[0];
  const placeholder = FakeFigma.findAll(layers, (n) => n.props.name === "Placeholder")[0];
  assert.deepEqual([...value.children], ["Ada Lovelace"]);
  assert.deepEqual([...placeholder.children], ["you@example.com"]);
  assert.notEqual(value.props.fill, placeholder.props.fill, "a placeholder is drawn muted");
  const field = FakeFigma.findAll(layers, (n) => n.children.includes(value))[0];
  assert.equal(field.type, "AutoLayout");
  assert.ok(field.props.stroke && field.props.cornerRadius !== undefined, "the field keeps its frame");
  assert.ok(names(FakeFigma, layers).includes("Button / Request invite"));
});

test("Insert on canvas is blocked while streaming and cleans up when placing fails", async () => {
  const widget = startWidget(byRecording);
  const { figma, FakeFigma } = widget;
  await widget.click("Poll");

  figma.syncedState.set("isStreaming", true);
  assert.equal(widget.menuItem("insert"), undefined, "not offered in the toolbar while streaming");
  const bar = FakeFigma.findAll(widget.render(), (n) => n.props.onClick !== undefined && FakeFigma.texts(n).includes("Insert on canvas"));
  assert.equal(bar.length, 0, "the button is drawn but cannot be clicked");
  assert.ok(widget.texts().includes("Insert on canvas"));
  await widget.menu("insert");
  assert.match(figma.notifications.at(-1), /Wait for the answer to finish/);
  assert.equal(figma.createdFromJsx.length, 0);
  figma.syncedState.set("isStreaming", false);

  figma.viewport.scrollAndZoomIntoView = () => {
    throw new Error("the page is locked");
  };
  await widget.click("Insert on canvas");
  assert.equal(figma.createdFromJsx.length, 1);
  assert.deepEqual([...figma.currentPage.children], [figma.widgetNode], "the half-placed layers were removed");
  assert.ok(widget.texts().some((text) => /^Insert on canvas: .*the page is locked/.test(text)), "the widget says what happened");
  assert.ok(widget.texts().includes("Team poll"), "and still shows the UI");
});

test("in FigJam, Insert on canvas is not offered and says where it works if it is reached", async () => {
  const widget = startWidget(byRecording, {}, 'figma.editorType = "figjam";');
  await widget.click("Poll");
  assert.ok(!widget.texts().includes("Insert on canvas"));
  assert.equal(widget.menuItem("insert"), undefined);
  assert.ok(widget.menuItem("handoff"), "the other actions are still there");

  await widget.menu("insert");
  assert.ok(widget.texts().includes("Insert on canvas: Insert on canvas works in Figma design files."));
  assert.equal(widget.figma.createdFromJsx.length, 0);
});

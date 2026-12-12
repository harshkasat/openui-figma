// Feeds recorded OpenUI Lang through the real parse-and-map path (dist/lib.mjs, built from src/)
// with a fake `figma`, and asserts the widget node tree. Run: npm test
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import "./fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();
const { LineBuffer, NodeMapper, RenderSession, createDefaultRegistry } = await import(
  "../dist/lib.mjs"
);

const recording = (name) =>
  readFileSync(new URL(`../server/recordings/${name}.openui`, import.meta.url), "utf8");

const registry = createDefaultRegistry();

/** Render `source` the way the widget does; returns the tree plus what the UI reported. */
function render(source, { state = {}, viewState = {}, isStreaming = false } = {}) {
  const report = { states: [], actions: [], views: [] };
  const session = new RenderSession({
    library: registry.library,
    source,
    isStreaming,
    state,
    onStateUpdate: (next) => report.states.push(next),
    onAction: (event) => void report.actions.push(event),
    viewState,
    onViewStateUpdate: (next) => report.views.push(next),
  });
  return { tree: new NodeMapper(registry, session).render(session.root), session, ...report };
}

test("LineBuffer releases only completed lines", () => {
  const buffer = new LineBuffer();
  assert.deepEqual(buffer.push("root = St"), []);
  assert.deepEqual(buffer.push('ack([a])\r\na = Text("hi")\nb = '), ["root = Stack([a])", 'a = Text("hi")']);
  assert.deepEqual(buffer.flush(), ["b = "]);
  assert.deepEqual(buffer.flush(), []);
});

test("a recorded form maps to the expected widget tree", () => {
  const { tree, session, states } = render(recording("form"));
  assert.deepEqual(session.errors, []);
  assert.equal(states.length, 0, "rendering must not write state: Figma forbids it");
  assert.equal(tree.type, "AutoLayout");
  assert.equal(tree.props.direction, "vertical");
  assert.deepEqual(FakeFigma.texts(tree), [
    "Join the beta",
    "Tell us where to send the invite.",
    "Hi there!",
    "Name *",
    "Email *",
    "Plan *",
    "Pick a plan",
    "▾",
    "Seats",
    "seats",
    "5",
    "Updates",
    "Product news",
    "About once a month",
    "Beta invites",
    "Early features",
    "Request invite",
    "Clear name",
  ]);
  assert.deepEqual(
    FakeFigma.findAll(tree, (n) => n.type === "Input").map((n) => n.props.placeholder),
    ["Your name", "you@example.com"],
  );
});

test("@Set on a button click updates a $variable and the UI that reads it", async () => {
  const first = render(recording("poll"));
  assert.ok(FakeFigma.texts(first.tree).includes("Tabs: 0"));

  await FakeFigma.button(first.tree, "+1 Tabs").props.onClick();
  assert.deepEqual(first.states.at(-1), { $tabs: 1, $spaces: 0 });

  // Figma re-renders from synced state: a new session restored from what was saved.
  const second = render(recording("poll"), { state: first.states.at(-1) });
  assert.ok(FakeFigma.texts(second.tree).includes("Tabs: 1"));

  await FakeFigma.button(second.tree, "Reset").props.onClick();
  assert.deepEqual(second.states.at(-1), { $tabs: 0, $spaces: 0 });
});

test("@ToAssistant reaches onAction with its message and evaluated context", async () => {
  const { tree, actions } = render(recording("poll"), { state: { $tabs: 3, $spaces: 1 } });
  await FakeFigma.button(tree, "Send result").props.onClick();
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, "continue_conversation");
  assert.equal(actions[0].humanFriendlyMessage, "Voting finished");
  assert.deepEqual(actions[0].params.context, { tabs: 3, spaces: 1 });
});

test("a form validates its fields before a primary button talks to the assistant", async () => {
  const empty = render(recording("form"));
  await FakeFigma.button(empty.tree, "Request invite").props.onClick();
  assert.equal(empty.actions.length, 0, "an invalid form must not submit");
  const errors = empty.views.at(-1)["form:beta:errors"];
  assert.equal(errors.name, "This field is required");
  assert.equal(errors.plan, "This field is required");

  // The errors are view state, so the next render shows them under their fields.
  const shown = render(recording("form"), { viewState: empty.views.at(-1) });
  assert.ok(FakeFigma.texts(shown.tree).includes("This field is required"));

  // Fill the fields the way a user would: type, pick an option, tick a box.
  let state = {};
  let viewState = {};
  const step = (act) => {
    const current = render(recording("form"), { state, viewState });
    act(current.tree);
    state = current.states.at(-1) ?? state;
    viewState = current.views.at(-1) ?? viewState;
  };
  const inputs = (tree) => FakeFigma.findAll(tree, (n) => n.type === "Input");
  step((tree) => inputs(tree)[0].props.onTextEditEnd({ characters: "Ada" }));
  step((tree) => inputs(tree)[1].props.onTextEditEnd({ characters: "not-an-email" }));
  assert.equal(viewState["form:beta:errors"].email, "Please enter a valid email");
  step((tree) => inputs(tree)[1].props.onTextEditEnd({ characters: "ada@example.com" }));
  step((tree) => FakeFigma.button(tree, "Pick a plan").props.onClick());
  step((tree) => FakeFigma.button(tree, "Team").props.onClick());
  step((tree) => FakeFigma.button(tree, "Beta invites").props.onClick());

  const filled = render(recording("form"), { state, viewState });
  assert.ok(FakeFigma.texts(filled.tree).includes("Hi Ada!"), "$name is bound to the input");
  await FakeFigma.button(filled.tree, "Request invite").props.onClick();
  assert.equal(filled.actions.length, 1);
  assert.equal(filled.actions[0].formName, "beta");
  const sent = filled.actions[0].formState.beta;
  assert.equal(sent.email.value, "ada@example.com");
  assert.equal(sent.plan.value, "team");
  assert.deepEqual(sent.updates.value, { news: true, beta: true });
});

test("a slider click sets the value from the click offset", () => {
  const { tree, states } = render(recording("form"));
  const [track] = FakeFigma.findAll(tree, (n) => n.type === "Frame" && n.props.onClick);
  track.props.onClick({ offsetX: 150, offsetY: 8 }); // the middle of a 300px track, range 1..20
  assert.deepEqual(states.at(-1).beta.seats.value, [11]);
});

test("the open tab is view state", () => {
  const first = render(recording("stats"));
  assert.ok(!FakeFigma.texts(first.tree).includes("Mon 12, Tue 19, Wed 7, Thu 23, Fri 15"));
  FakeFigma.button(first.tree, "Numbers").props.onClick();
  const second = render(recording("stats"), { viewState: first.views.at(-1) });
  assert.ok(FakeFigma.texts(second.tree).includes("Mon 12, Tue 19, Wed 7, Thu 23, Fri 15"));
});

test("the generated prompt uses the standard library's signatures", () => {
  const prompt = registry.prompt();
  for (const signature of [
    'TextContent(text: string, size?: "small" | "default" | "large" | "small-heavy" | "large-heavy")',
    "Form(name: string, buttons: Buttons, fields?: FormControl[])",
    'Buttons(buttons: Button[], direction?: "row" | "column")',
    "TabItem(value: string, trigger: string, content: (",
    "Tabs(items: TabItem[])",
  ]) {
    assert.ok(prompt.includes(signature), `prompt is missing: ${signature}`);
  }
});

test("every line-by-line prefix of every recording renders while streaming", () => {
  for (const name of ["poll", "stats", "form"]) {
    const lines = recording(name).trimEnd().split("\n");
    let previousCount = 0;
    lines.forEach((_, index) => {
      const source = lines.slice(0, index + 1).join("\n") + "\n";
      const { tree } = render(source, { isStreaming: true });
      const count = FakeFigma.findAll(tree, () => true).length;
      assert.ok(count >= previousCount, `${name} line ${index + 1} removed nodes`);
      previousCount = count;
    });
    const final = render(recording(name));
    assert.equal(FakeFigma.findAll(final.tree, () => true).length, previousCount);
    assert.deepEqual(final.session.errors, []);
  }
});

test("a custom component can be registered next to the defaults", async () => {
  const { defineComponent } = await import("../dist/lib.mjs");
  const { z } = await import("zod/v4");
  const Badge = defineComponent({
    name: "Badge",
    description: "A small label.",
    props: z.object({ label: z.string() }),
    component: ({ props }) => figma.widget.h("Text", { fontSize: 10 }, props.label),
  });
  const custom = createDefaultRegistry().register(Badge);
  const session = new RenderSession({
    library: custom.library,
    source: 'root = Stack([b])\nb = Badge("New")\n',
    isStreaming: false,
    state: {},
    onStateUpdate() {},
    onAction() {},
  });
  const tree = new NodeMapper(custom, session).render(session.root);
  assert.deepEqual(FakeFigma.texts(tree), ["New"]);
  assert.match(custom.prompt(), /Badge\(label: string\)/);
});

test("the replay server streams a recording in chunks that rebuild the same lines", async (t) => {
  const port = 8799;
  const server = spawn(process.execPath, ["server/replay-server.mjs"], {
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => server.kill());
  await new Promise((resolve) => server.stdout.once("data", resolve));

  const response = await fetch(`http://127.0.0.1:${port}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Show me stats" }),
  });
  assert.equal(response.headers.get("access-control-allow-origin"), "*");

  const buffer = new LineBuffer();
  const decoder = new TextDecoder();
  const lines = [];
  let chunks = 0;
  for await (const chunk of response.body) {
    chunks += 1;
    lines.push(...buffer.push(decoder.decode(chunk, { stream: true })));
  }
  lines.push(...buffer.flush());
  assert.ok(chunks > 5, `expected a streamed response, got ${chunks} chunk(s)`);
  assert.equal(lines.join("\n") + "\n", recording("stats"));
});

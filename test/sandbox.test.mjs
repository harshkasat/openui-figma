// Runs the shipped widget bundle (dist/code.js) where there is no browser and no Node:
//   1. a bare `vm` context, with every global lookup traced, and
//   2. QuickJS (the engine family behind Figma's plugin sandbox) with nothing added.
// In both, a fake `figma` drives a full session: prompt -> streamed lines -> redraw per line ->
// button click (@Set) -> @ToAssistant round trip.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { getQuickJS } from "quickjs-emscripten";
import { REJECTED_PATTERNS, makeSandboxSafe } from "../sandbox-rules.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const poll = read("../server/recordings/poll.openui");

/** Globals Figma documents for the sandbox besides the ECMAScript built-ins. */
const FIGMA_PROVIDED = ["figma", "__html__", "console", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "fetch"];
/** Built-ins V8 has but a minimal sandbox may not: deleted so that using them fails here. */
const NOT_GUARANTEED = ["Intl", "WebAssembly", "SharedArrayBuffer", "Atomics"];
/** Lookups known to be feature-detected (`typeof x`), so their absence is harmless. */
const FEATURE_DETECTED = ["navigator"];

// The scenario, as source text so it can run inside any engine. Leaves JSON in `__result`.
const scenario = `
var __consoleErrors = [];
var console = { log() {}, info() {}, warn() {}, error: (...args) => void __consoleErrors.push(args.map(String).join(" ")) };
${read("./fake-figma.js")}
var __html__ = "<!-- ui.html -->";
var figma = new FakeFigma((request) => {
  const { message, context, messages } = request.body;
  if (/poll/i.test(message)) return ${JSON.stringify(poll)}.trimEnd().split("\\n");
  // A follow-up typed by the user: the server answers with a patch of one statement.
  if (/rename/i.test(message)) {
    return { mode: "patch", source: "live", lines: ['header = CardHeader("Renamed poll")'] };
  }
  const echo = JSON.stringify(message + " " + JSON.stringify(context) + " history:" + messages.length);
  return ["root = Stack([echo])", "echo = TextContent(" + echo + ")"];
});
${read("../dist/code.js")}
var __result = null;
(async () => {
  const [promptInput] = FakeFigma.findAll(figma.render(), (n) => n.type === "Input");
  promptInput.props.onTextEditEnd({ characters: "Show me a poll" });
  await Promise.all(figma.tasks);
  const afterStream = FakeFigma.texts(figma.render());
  const frames = figma.frames.map((texts) => texts.length);

  await FakeFigma.button(figma.render(), "+1 Tabs").props.onClick();
  const afterClick = FakeFigma.texts(figma.render());

  const [followUpInput] = FakeFigma.findAll(figma.render(), (n) => n.type === "Input");
  followUpInput.props.onTextEditEnd({ characters: "rename it" });
  await Promise.all(figma.tasks);
  const afterPatch = FakeFigma.texts(figma.render());

  await FakeFigma.button(figma.render(), "Send result").props.onClick();
  const afterAssistant = FakeFigma.texts(figma.render());

  return {
    afterStream, frames, afterClick, afterPatch, afterAssistant,
    requests: figma.requests,
    isStreaming: figma.syncedState.get("isStreaming"),
    consoleErrors: __consoleErrors,
  };
})().then(
  (result) => void (__result = JSON.stringify(result)),
  (error) => void (__result = JSON.stringify({ crashed: String((error && error.stack) || error) })),
);
`;

function assertScenario(result) {
  assert.equal(result.crashed, undefined);
  assert.deepEqual(result.consoleErrors, []);

  // Streaming: one redraw per completed line, each showing at least as much as the one before.
  const pollLines = poll.trimEnd().split("\n").length;
  result.frames = result.frames.slice(0, pollLines); // the first answer: one redraw per line
  assert.deepEqual(result.frames, [...result.frames].sort((a, b) => a - b));
  assert.ok(result.frames[0] < result.frames.at(-1));
  assert.ok(result.afterStream.includes("Team poll"));
  assert.ok(result.afterStream.includes("Tabs: 0"));
  assert.equal(result.isStreaming, false);

  // Interactivity: @Set through synced state, then @ToAssistant back through the bridge.
  assert.ok(result.afterClick.includes("Tabs: 1"));
  assert.equal(result.requests.length, 3);
  assert.deepEqual(result.requests[0].body.messages, [], "a first request sends no history");

  // Follow-up: the history is sent, the patch is merged, and the votes survive the edit.
  assert.equal(result.requests[1].body.message, "rename it");
  assert.equal(result.requests[1].body.messages.length, 2);
  assert.equal(result.requests[1].body.messages[1].role, "assistant");
  assert.ok(result.requests[1].body.messages[1].content.startsWith("root = Stack([card])"));
  assert.ok(result.afterPatch.includes("Renamed poll"));
  assert.ok(!result.afterPatch.includes("Team poll"));
  assert.ok(result.afterPatch.includes("Tabs: 1"), "state is kept across a patch");
  assert.ok(result.afterPatch.includes("Live"), "the answer source is labelled");

  assert.equal(result.requests[2].url, "http://localhost:8787/chat");
  assert.equal(result.requests[2].body.message, "Voting finished");
  assert.deepEqual(result.requests[2].body.context, { tabs: 1, spaces: 0 });
  assert.ok(result.requests[2].body.messages[1].content.includes("Renamed poll"));
  assert.ok(result.afterAssistant.includes('Voting finished {"tabs":1,"spaces":0} history:2'));
  assert.ok(result.afterAssistant.includes("Replay"));
}

test("the widget bundle runs in a bare JS context and touches no browser or Node globals", async (t) => {
  const touched = new Set();
  const context = vm.createContext({
    __trace: new Proxy({}, { has: (_, name) => (typeof name === "string" && touched.add(name), false) }),
  });
  const builtins = new Set(vm.runInContext("Object.getOwnPropertyNames(globalThis)", context));
  for (const name of NOT_GUARANTEED) {
    vm.runInContext(`delete globalThis.${name}`, context);
    builtins.delete(name);
  }

  // `with` routes every free identifier through the proxy before the real global.
  vm.runInContext(`with (__trace) {${scenario}\n}`, context, { filename: "dist/code.js" });
  while (context.__result === null) await new Promise(setImmediate);
  assertScenario(JSON.parse(context.__result));

  const defined = new Set(vm.runInContext("Object.getOwnPropertyNames(globalThis)", context));
  const foreign = [...touched].filter((name) => !builtins.has(name) && !defined.has(name));
  t.diagnostic(`globals looked up beyond ECMAScript built-ins: ${JSON.stringify(foreign)}`);
  t.diagnostic(`of the globals Figma provides, used: ${JSON.stringify(FIGMA_PROVIDED.filter((name) => touched.has(name)))}`);
  assert.deepEqual(foreign.filter((name) => !FEATURE_DETECTED.includes(name) && !FIGMA_PROVIDED.includes(name)), []);
});

test("the widget bundle runs inside QuickJS", async () => {
  const QuickJS = await getQuickJS();
  const context = QuickJS.newContext();
  try {
    const evaluated = context.evalCode(scenario, "dist/code.js");
    if (evaluated.error) {
      const error = context.dump(evaluated.error);
      evaluated.error.dispose();
      assert.fail(`QuickJS could not load the bundle: ${JSON.stringify(error)}`);
    }
    evaluated.value.dispose();
    context.runtime.executePendingJobs();

    const result = context.getProp(context.global, "__result");
    const json = context.dump(result);
    result.dispose();
    assert.equal(typeof json, "string", "the scenario did not finish");
    assertScenario(JSON.parse(json));
  } finally {
    context.dispose();
  }
});

// Figma rejects these patterns with a text scan before it evaluates anything, so running the
// bundle (as the tests above do) cannot catch them.
test("no built sandbox file contains text that Figma's loader rejects", () => {
  for (const file of ["../dist/code.js", "../dist/lib.mjs"]) {
    const source = read(file);
    for (const [name, pattern] of Object.entries(REJECTED_PATTERNS)) {
      const match = source.match(pattern);
      const context = match ? source.slice(Math.max(match.index - 40, 0), match.index + 40) : "";
      assert.equal(match, null, `${file} contains an ${name}: …${context}…`);
    }
  }
});

test("makeSandboxSafe removes every rejected pattern without changing string values", () => {
  const risky = '/* an inline `import()` here */ const text = "eval (x) <!-- import /* --> done";';
  const safe = makeSandboxSafe(risky);
  for (const pattern of Object.values(REJECTED_PATTERNS)) assert.doesNotMatch(safe, pattern);
  assert.equal(new Function(`${safe}; return text;`)(), "eval (x) <!-- import /* --> done");
});

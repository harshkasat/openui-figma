// OpenUI 1.0 conformance, level 2 (interactions.json), run through THIS renderer: the fixture
// library gets widget test renderers for Form, Input and Button (as the fixtures' README asks),
// the program is drawn with RenderSession + NodeMapper, and clicks and typing go through the
// rendered widget nodes' onClick / onTextEditEnd, re-rendering from saved state in between as
// Figma does. Same checks as the reference runner (lang-core's conformance.interactions.test.ts).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, describe, it } from "node:test";
import { isDeepStrictEqual } from "node:util";
import * as z from "zod/v4";
import "../fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();
const { ComponentRegistry, NodeMapper, ProgramRuntime, RenderSession, defineComponent, reactive } =
  await import("../../dist/lib.mjs");

const FIXTURES = new URL("./fixtures", import.meta.url).pathname;
const read = (...parts) => fs.readFileSync(path.join(FIXTURES, ...parts), "utf8");
const dirs = (...parts) =>
  fs
    .readdirSync(path.join(FIXTURES, ...parts), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
const spec = JSON.parse(read("library.json"));
const h = figma.widget.h;

// ─── The fixture library with widget test renderers ───

const renderers = {
  Form: ({ props, renderNode }) => h("AutoLayout", {}, renderNode(props.children, { form: props.name })),
  Input: ({ props, statementId, ui }) => {
    // The fixtures' Input writes a form field as { value, componentType: "input" }.
    const field = ui.field(props.name, props.value, undefined, "input");
    return h("Input", { name: statementId, onTextEditEnd: (event) => field.setValue(event.characters) });
  },
  Button: ({ props, statementId, ui }) =>
    h("AutoLayout", { name: statementId, onClick: () => ui.triggerAction(props.label, props.action) }),
};
const renderEveryProp = ({ props, renderNode }) =>
  h("AutoLayout", {}, Object.values(props).map((value) => renderNode(value)));

const registry = new ComponentRegistry(spec.root).register(
  ...Object.entries(spec.components).map(([name, { signature, description }]) => {
    const bindable = new Set([...signature.matchAll(/(\w+)\??: \$binding</g)].map((m) => m[1]));
    const shape = Object.keys(spec.schema.$defs[name].properties ?? {}).map((key) => [
      key,
      bindable.has(key) ? reactive(z.any()) : z.any(),
    ]);
    return defineComponent({
      name,
      description,
      props: z.object(Object.fromEntries(shape)),
      component: renderers[name] ?? renderEveryProp,
    });
  }),
);
// Parsing uses library.json's schema as it is, which also carries the custom action.
const library = { ...registry.library, toJSONSchema: () => spec.schema };

// ─── Running a case ───

const json = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)));
const same = (a, b) => isDeepStrictEqual(json(a), json(b));
const str = JSON.stringify;

async function runInteractions(source, { interactions: steps, expected }) {
  const events = [];
  const toolCalls = [];
  const tools = {};
  const setTool = (name, result) => {
    tools[name] = async (args) => (toolCalls.push({ tool: name, args: json(args) }), json(result));
  };
  let i = 0;
  for (; i < steps.length && "tool" in steps[i]; i++) setTool(steps[i].tool, steps[i].result);

  // What the widget keeps in synced state, and one runtime for the conversation.
  const saved = { state: {}, viewState: {}, queryData: undefined };
  const runtime = new ProgramRuntime(library);
  let session;
  const draw = () => {
    session = new RenderSession({
      library,
      runtime,
      source,
      isStreaming: false,
      tools,
      state: saved.state,
      onStateUpdate: (state) => (saved.state = json(state)),
      viewState: saved.viewState,
      onViewStateUpdate: (viewState) => (saved.viewState = json(viewState)),
      queryData: saved.queryData,
      onQueryDataUpdate: (data) => (saved.queryData = data),
      onAction: (event) => void events.push(event),
    });
    return new NodeMapper(registry, session).render(session.root);
  };
  const settle = async () => {
    for (let k = 0; k < 5; k++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await session.settled();
      draw();
    }
  };

  const diffs = [];
  try {
    draw();
    await settle();
    for (; i < steps.length; i++) {
      const step = steps[i];
      if ("tool" in step) {
        setTool(step.tool, step.result);
        continue;
      }
      const [id, text] = "type" in step ? step.type : [step.click, ""];
      const [node] = FakeFigma.findAll(draw(), (n) => n.props.name === id);
      if (!node) {
        diffs.push(`step ${i}: nothing rendered for ${id}`);
        break;
      }
      await ("type" in step ? node.props.onTextEditEnd({ characters: text }) : node.props.onClick());
      await settle();
    }

    const want = expected.events ?? [];
    const eventsOk =
      want.length === events.length &&
      want.every((w, k) => Object.entries(w).every(([key, v]) => same(v, events[k][key])));
    if (!eventsOk) diffs.push(`events: expected ${str(want)}, got ${str(json(events))}`);
    for (const [key, value] of Object.entries(expected.state ?? {})) {
      const got = session.getState(key);
      if (!same(value, got)) diffs.push(`state ${key}: expected ${str(value)}, got ${str(got)}`);
    }
    const calls = toolCalls.filter((call, k) => k === 0 || !same(call, toolCalls[k - 1]));
    if (expected.toolCalls && !same(expected.toolCalls, calls)) {
      diffs.push(`toolCalls: expected ${str(expected.toolCalls)}, got ${str(calls)}`);
    }
  } finally {
    runtime.dispose();
  }
  return diffs;
}

// ─── Registration ───

const cases = dirs().flatMap((area) =>
  dirs(area)
    .filter((name) => fs.existsSync(path.join(FIXTURES, area, name, "interactions.json")))
    .map((name) => [area, name]),
);
let passed = 0;

describe("OpenUI conformance fixtures (interactions), through the Figma renderer", () => {
  for (const [area, name] of cases) {
    it(`${area}/${name}#interactions`, async () => {
      const diffs = await runInteractions(
        read(area, name, "input.oui"),
        JSON.parse(read(area, name, "interactions.json")),
      );
      if (diffs.length) assert.fail(diffs.join("\n  "));
      passed += 1;
    });
  }
  after(() => {
    console.log(`OpenUI conformance, interaction cases: ${passed} of ${cases.length} pass`);
  });
});

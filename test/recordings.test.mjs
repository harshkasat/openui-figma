// Checks every recording in server/recordings and every follow-up patch merged onto its
// recording: parses against the registered library with nothing unresolved or orphaned, draws the
// expected texts through RenderSession + NodeMapper, recomputes when a slider, vote or switch is
// clicked, and renders at every streaming prefix. Builds its own bundle from src/ (no dist/).
// Run: node --test test/recordings.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { build } from "esbuild";
import "./fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();
// Primitives the shared fake may not list.
for (const name of ["Image", "Span", "Ellipse", "Line"]) figma.widget[name] ??= name;

const bundle = await build({
  stdin: {
    contents:
      'export * from "./src/index";\n' +
      'export { createParser, mergeStatements } from "@openuidev/lang-core";',
    resolveDir: new URL("..", import.meta.url).pathname,
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "esm",
  target: "es2020",
  jsxFactory: "figma.widget.h",
  jsxFragment: "figma.widget.Fragment",
  logLevel: "silent",
});
const { NodeMapper, RenderSession, createDefaultRegistry, createParser, mergeStatements } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

const folder = new URL("../server/recordings/", import.meta.url);
const read = (file) => readFileSync(new URL(file, folder), "utf8");
const catalog = JSON.parse(read("catalog.json"));
const entry = (id) => catalog.recordings.find((recording) => recording.id === id);
const registry = createDefaultRegistry();
const parser = createParser(registry.library.toJSONSchema());

/** Every program the widget can end up showing: each recording, alone and with each follow-up. */
const programs = catalog.recordings.flatMap((recording) => [
  { name: recording.id, source: read(recording.file) },
  ...recording.followUps.map((followUp) => ({
    name: `${recording.id} + ${followUp.id}`,
    source: mergeStatements(read(recording.file), read(followUp.file)),
  })),
]);
const program = (name) => programs.find((candidate) => candidate.name === name).source;

function render(source, { state = {}, isStreaming = false } = {}) {
  const report = { states: [], actions: [] };
  const session = new RenderSession({
    library: registry.library,
    source,
    isStreaming,
    state,
    onStateUpdate: (next) => report.states.push(next),
    onAction: (event) => void report.actions.push(event),
  });
  return { tree: new NodeMapper(registry, session).render(session.root), session, ...report };
}

const textOf = (node) =>
  node.children.map((child) => (typeof child === "object" ? textOf(child) : String(child))).join("");
const texts = (tree) => FakeFigma.findAll(tree, (n) => n.type === "Text").map(textOf);
/** The innermost clickable node that contains `label`. */
function clickable(tree, label) {
  const matches = FakeFigma.findAll(tree, (n) => typeof n.props.onClick === "function" && texts(n).includes(label));
  assert.ok(matches.length > 0, `nothing clickable contains "${label}"`);
  return matches.at(-1);
}
/** Clicks, then redraws from the state the click saved, as Figma does. */
async function click(source, state, pick) {
  const before = render(source, { state });
  await pick(before.tree);
  const next = before.states.at(-1);
  assert.ok(next, "the click saved no state");
  return { state: next, ...render(source, { state: next }) };
}

/** The matching rule documented in server/recordings/README.md. */
function match(prompt, onScreen) {
  const hit = (item) => item.keywords.some((keyword) => prompt.toLowerCase().includes(keyword));
  return onScreen?.followUps.find(hit) ?? catalog.recordings.find(hit);
}

test("the catalog names real files and every chip prompt finds its own recording", () => {
  assert.equal(catalog.recordings.length, 6);
  for (const recording of catalog.recordings) {
    assert.ok(existsSync(new URL(recording.file, folder)), recording.file);
    assert.ok(recording.label.length <= 20, `${recording.label} is too long for a chip`);
    assert.equal(match(recording.prompt)?.id, recording.id, recording.prompt);
    for (const followUp of recording.followUps) {
      assert.ok(existsSync(new URL(followUp.file, folder)), followUp.file);
      assert.equal(match(followUp.prompt, recording), followUp, followUp.prompt);
    }
  }
  assert.equal(match("Add a retro note", entry("retro")).id, "add-note", "the Add note button's own message");
});

test("every recording and merged follow-up parses clean, with every statement used", () => {
  assert.equal(programs.length, 12);
  for (const { name, source } of programs) {
    const { meta } = parser.parse(source);
    assert.deepEqual(meta.errors, [], name);
    assert.deepEqual(meta.unresolved, [], `${name}: unresolved references`);
    assert.deepEqual(meta.orphaned, [], `${name}: statements nothing uses`);
    assert.equal(meta.incomplete, false, name);
    const { session, states } = render(source);
    assert.deepEqual(session.errors, [], name);
    assert.equal(states.length, 0, `${name}: rendering must not write state`);
  }
});

test("follow-ups are patches: they only restate what changes, and both can be applied in turn", () => {
  for (const recording of catalog.recordings) {
    const base = read(recording.file);
    let stacked = base;
    for (const followUp of recording.followUps) {
      const patch = read(followUp.file);
      assert.ok(!/^root\s*=/m.test(patch), `${followUp.file} should not restate root`);
      assert.ok(patch.split("\n").length < base.split("\n").length / 2, `${followUp.file} is not a small patch`);
      stacked = mergeStatements(stacked, patch);
    }
    const { meta } = parser.parse(stacked);
    assert.deepEqual([meta.errors, meta.unresolved, meta.orphaned], [[], [], []], `${recording.id}: all follow-ups`);
  }
});

test("decision matrix: a slider click re-scores, re-ranks and renames the winner", async () => {
  const source = program("decision-matrix");
  const first = render(source);
  const drawn = texts(first.tree);
  for (const expected of ["Vendor decision matrix", "How much price matters", "Leading: Acme Cloud", "Go with Acme Cloud"]) {
    assert.ok(drawn.includes(expected), `missing "${expected}"`);
  }
  const ranking = (tree) => texts(tree).filter((text) => ["Northwind", "Acme Cloud", "Zephyr", "Lumen"].includes(text));
  assert.deepEqual(ranking(first.tree).slice(0, 3), ["Acme Cloud", "Zephyr", "Northwind"]);

  // The first slider is the price weight; a click at the far end of its track sets it to 10.
  const priceToTen = (tree) => FakeFigma.findAll(tree, (n) => n.type === "Frame" && n.props.onClick)[0].props.onClick({ offsetX: 300 });
  const after = await click(source, {}, priceToTen);
  assert.deepEqual(after.state.$wPrice, [10]);
  assert.ok(texts(after.tree).includes("Leading: Northwind"));
  assert.deepEqual(ranking(after.tree).slice(0, 3), ["Northwind", "Acme Cloud", "Zephyr"]);

  await clickable(after.tree, "Go with Northwind").props.onClick();
  assert.equal(after.actions[0].type, "continue_conversation");
  assert.equal(after.actions[0].humanFriendlyMessage, "We are going with Northwind");
  assert.deepEqual(after.actions[0].params.context.weights, { price: 10, support: 5, speed: 5 });

  const fourth = render(program("decision-matrix + fourth-vendor"), { state: after.state });
  assert.equal(ranking(fourth.tree).slice(0, 4).length, 4, "the fourth vendor is scored and ranked");
  assert.ok(texts(fourth.tree).includes("Lumen"));
  assert.ok(texts(render(program("decision-matrix + radar")).tree).includes("Profile"));
});

test("retro: a vote updates its count, the total and the leader", async () => {
  const source = program("retro");
  const first = render(source);
  const drawn = texts(first.tree);
  for (const expected of ["Sprint 42 retro", "Went well", "Didn't go well", "Actions", "Top voted", "Add note"]) {
    assert.ok(drawn.includes(expected), `missing "${expected}"`);
  }
  assert.ok(drawn.includes("18 votes on 8 notes. Leading: Flaky end-to-end tests."));
  assert.ok(drawn.includes("Importer shipped a day early · Maya"));

  // Two votes on the first note take it from 4 to 6, past the leader's 5.
  let step = await click(source, {}, (tree) => clickable(tree, "Vote · 4").props.onClick());
  step = await click(source, step.state, (tree) => clickable(tree, "Vote · 5").props.onClick());
  assert.equal(step.state.$n1, 6);
  assert.ok(texts(step.tree).includes("Vote · 6"));
  assert.ok(texts(step.tree).includes("20 votes on 8 notes. Leading: Importer shipped a day early."));

  const anonymous = texts(render(program("retro + anonymous"), { state: step.state }).tree);
  assert.ok(anonymous.includes("Importer shipped a day early") && !anonymous.some((text) => text.includes("· Maya")));
  assert.ok(anonymous.includes("Vote · 6"), "votes survive a patch");
  assert.ok(texts(render(program("retro + add-note")).tree).includes("18 votes on 9 notes. Leading: Flaky end-to-end tests."));
});

test("planning poker: estimates stay hidden until the switch, then average and spread show", async () => {
  const source = program("planning-poker");
  const first = texts(render(source).tree);
  for (const expected of ["Planning poker", "PAY-212 · Retry failed payouts", "Reveal estimates", "Estimates are hidden"]) {
    assert.ok(first.includes(expected), `missing "${expected}"`);
  }

  // Two people estimate the first ticket: 5 and 8.
  let step = await click(source, {}, (tree) => FakeFigma.button(tree, "5").props.onClick());
  step = await click(source, step.state, (tree) => FakeFigma.button(tree, "8").props.onClick());
  assert.deepEqual(
    [step.state.$aSum, step.state.$aCount, step.state.$aMin, step.state.$aMax],
    [13, 2, 5, 8],
  );
  assert.ok(texts(step.tree).includes("2 estimates in · hidden until reveal"));
  assert.ok(!texts(step.tree).some((text) => text.includes("6.5")), "no number leaks before the reveal");

  step = await click(source, step.state, (tree) => clickable(tree, "Reveal estimates").props.onClick());
  assert.deepEqual(step.state.$reveal, { show: true });
  assert.ok(texts(step.tree).includes("6.5 points on average · spread 5 to 8 · 2 estimates"));
  assert.ok(texts(step.tree).includes("Sprint load: 6.5 points"));

  const hiddenChart = render(program("planning-poker + chart"));
  const shownChart = render(program("planning-poker + chart"), { state: step.state });
  assert.ok(FakeFigma.findAll(shownChart.tree, () => true).length > FakeFigma.findAll(hiddenChart.tree, () => true).length + 5);
  assert.ok(texts(render(program("planning-poker + add-ticket")).tree).includes("API-140 · Rate limit the search endpoint"));
});

test("every line prefix of every recording renders while streaming without a component failing", () => {
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  try {
    for (const recording of catalog.recordings) {
      const lines = read(recording.file).trimEnd().split("\n");
      lines.forEach((_, index) => render(lines.slice(0, index + 1).join("\n") + "\n", { isStreaming: true }));
      // Also cut inside lines, where strings and calls are left open.
      const source = lines.join("\n");
      for (let end = 5; end < source.length; end += 61) render(source.slice(0, end), { isStreaming: true });
    }
  } finally {
    console.error = original;
  }
  assert.deepEqual(logged.filter((line) => line.includes("failed to render")), []);
});

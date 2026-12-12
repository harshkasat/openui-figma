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

function render(source, { state = {}, viewState = {}, isStreaming = false } = {}) {
  const report = { states: [], actions: [], viewStates: [] };
  const session = new RenderSession({
    library: registry.library,
    source,
    isStreaming,
    state,
    viewState,
    onViewStateUpdate: (next) => report.viewStates.push(next),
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
/** Slider tracks: the clickable nodes with no text of their own, in document order. */
const sliderTracks = (tree) =>
  FakeFigma.findAll(tree, (n) => typeof n.props.onClick === "function" && texts(n).length === 0);
/** Clicks far past the end of the nth slider's track, which sets it to its maximum. */
const slideToMax = (index) => (tree) => sliderTracks(tree)[index].props.onClick({ offsetX: 100000 });
const has = (tree, ...expected) => {
  const drawn = texts(tree);
  for (const text of expected) assert.ok(drawn.includes(text), `missing "${text}" in: ${drawn.join(" | ")}`);
};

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
  assert.equal(catalog.recordings.length, 11);
  assert.deepEqual(
    catalog.recordings.slice(0, 5).map((recording) => recording.id),
    ["pricing", "onboarding", "settings", "usability-test", "design-critique"],
    "the designer demos come first",
  );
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
  assert.equal(programs.length, 27);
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

  // The first slider is the price weight; a click past the end of its track sets it to 10.
  const after = await click(source, {}, slideToMax(0));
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

test("pricing: the yearly switch and the seats slider reprice every plan and move the recommendation", async () => {
  const source = program("pricing");
  has(render(source).tree, "Pricing", "Recommended for 5 seats: Starter", "$40 / month", "$80 / month", "$145 / month", "Choose Team");

  let step = await click(source, {}, (tree) => clickable(tree, "Bill yearly").props.onClick());
  assert.deepEqual(step.state.$billing, { yearly: true });
  has(step.tree, "$32 / month", "$64 / month", "$116 / month", "Yearly saves $96 a year", "On Starter with 5 seats.");

  step = await click(source, step.state, slideToMax(0));
  assert.deepEqual(step.state.$seats, [50]);
  has(step.tree, "On Business with 50 seats.", "$1160 / month", "$1450");

  await clickable(step.tree, "Choose Business").props.onClick();
  assert.equal(step.actions[0].humanFriendlyMessage, "Start the Business plan");
  assert.deepEqual(step.actions[0].params.context, { plan: "business", seats: 50, yearly: true, monthlyTotal: 1160 });

  const enterprise = render(program("pricing + enterprise"), { state: step.state });
  has(enterprise.tree, "On Enterprise with 50 seats.", "Choose Enterprise", "$1800 / month");
  has(render(program("pricing + compare"), { state: step.state }).tree, "Compare plans", "At 50 seats, billed yearly.");
});

test("onboarding: ticking steps fills the progress and the message changes when all are done", async () => {
  const source = program("onboarding");
  has(render(source).tree, "25% set up · 1 of 4 steps done", "Next: Invite a teammate", "Mark everything done");

  let step = await click(source, {}, (tree) => clickable(tree, "Invite a teammate").props.onClick());
  assert.equal(step.state.$done.invite, true);
  has(step.tree, "50% set up · 2 of 4 steps done", "Next: Import your design library", "2 (50%)");

  step = await click(source, step.state, (tree) => clickable(tree, "Mark everything done").props.onClick());
  has(step.tree, "100% set up · 4 of 4 steps done", "You're all set", "Open my workspace");
  assert.ok(!texts(step.tree).some((text) => text.startsWith("Next:")));

  // A new step added by a follow-up is open even for a board that had finished the first four.
  has(render(program("onboarding + add-step"), { state: step.state }).tree, "80% set up · 4 of 5 steps done", "Next: Connect Slack");
  assert.equal(render(program("onboarding + ring"), { state: step.state }).session.errors.length, 0);
});

test("settings: typing shows unsaved changes, the form validates, tabs and switches recompute", async () => {
  const source = program("settings");
  const first = render(source);
  has(first.tree, "Account settings", "Dana Kim · dana@loomboard.app", "All changes saved", "Profile", "Notifications", "Billing", "1 of 3 switched on");

  // The first text field is the display name.
  const typeName = (tree) => FakeFigma.findAll(tree, (n) => n.type === "Input")[0].props.onTextEditEnd({ characters: "Dana K" });
  let step = await click(source, {}, typeName);
  assert.equal(step.state.$name, "Dana K");
  has(step.tree, "Dana K · dana@loomboard.app", "Unsaved changes");

  await clickable(step.tree, "Save profile").props.onClick();
  assert.equal(step.actions.length, 1, "a valid form is sent");
  assert.equal(step.actions[0].humanFriendlyMessage, "Save my profile");
  assert.deepEqual(step.actions[0].params.context, { name: "Dana K", email: "dana@loomboard.app", role: "designer" });

  const invalid = render(source, { state: { ...step.state, $email: "not-an-email" } });
  await clickable(invalid.tree, "Save profile").props.onClick();
  assert.equal(invalid.actions.length, 0, "an invalid email is not sent");

  step = await click(source, step.state, (tree) => clickable(tree, "Dark canvas").props.onClick());
  has(step.tree, "2 of 3 switched on");

  // The open tab is view state: open Billing, then move the seats slider.
  clickable(first.tree, "Billing").props.onClick();
  const viewState = first.viewStates.at(-1);
  const billing = render(source, { viewState });
  has(billing.tree, "Monthly total", "$128", "Update billing");
  await slideToMax(0)(billing.tree);
  has(render(source, { state: billing.states.at(-1), viewState }).tree, "30", "$480");

  has(render(program("settings + danger-zone"), { state: step.state }).tree, "Danger zone", "Delete account");
  has(render(program("settings + security")).tree, "Security");
});

test("usability test: flipping a participant updates the task, the overall rate and the severity", async () => {
  const source = program("usability-test");
  const tags = (tree) => texts(tree).filter((text) => ["Critical", "Major", "Minor"].includes(text));
  const first = render(source);
  has(first.tree, "47% overall success · 2 tasks under the 80% target", "4 of 5 passed · 80% success", "1 of 5 passed · 20% success");
  assert.deepEqual(tags(first.tree), ["Minor", "Major", "Critical"]);

  // Task 3 goes from 1 of 5 to 3 of 5: its issue drops from critical to major.
  const flip = (variable) => (tree) =>
    FakeFigma.findAll(tree, (n) => typeof n.props.onClick === "function" && n.type !== "Text")
      .filter((n) => /^P\d (pass|fail)$/.test(texts(n).join("")))
      [variable].props.onClick();
  let step = await click(source, {}, flip(10)); // task c, P1
  step = await click(source, step.state, flip(11)); // task c, P2
  assert.deepEqual([step.state.$c1, step.state.$c2], [true, true]);
  has(step.tree, "3 of 5 passed · 60% success", "60% overall success · 2 tasks under the 80% target");
  assert.deepEqual(tags(step.tree), ["Minor", "Major", "Major"]);

  has(render(program("usability-test + fix-first")).tree, "Fix first: Change the delivery date");
  has(render(program("usability-test + fix-first"), { state: step.state }).tree, "Fix first: Apply a promo code");
  has(render(program("usability-test + add-task")).tree, "4 · Check out as a guest", "55% overall success · 2 tasks under the 80% target");
});

test("design critique: sliders move the overall score and verdict, votes count, notes validate", async () => {
  const source = program("design-critique");
  has(render(source).tree, "3.3 / 5 overall · weakest: Accessibility (2)", "Needs polish", "3 votes · leaning iterate");

  // The third slider is accessibility.
  let step = await click(source, {}, slideToMax(2));
  assert.deepEqual(step.state.$accessibility, [5]);
  has(step.tree, "4 / 5 overall · weakest: Hierarchy (3)", "Ready to ship");

  step = await click(source, step.state, (tree) => clickable(tree, "Ship it · 1").props.onClick());
  has(step.tree, "Ship it · 2", "4 votes · split");

  await clickable(step.tree, "Send note").props.onClick();
  assert.equal(step.actions.length, 0, "an empty note is not sent");
  const noted = render(source, { state: { ...step.state, $note: "Tighten the spacing above the total." } });
  await clickable(noted.tree, "Send note").props.onClick();
  assert.equal(noted.actions[0].humanFriendlyMessage, "Reviewer note for the designer");
  assert.deepEqual(noted.actions[0].params.context, { note: "Tighten the spacing above the total.", overall: 4, weakest: "Hierarchy" });

  has(render(program("design-critique + contrast")).tree, "Check dark-on-light contrast");
  has(render(program("design-critique + contrast"), { state: step.state }).tree, "Contrast looks fine");
  has(render(program("design-critique + criterion")).tree, "Consistency · matches the system", "3.2 / 5 overall · weakest: Accessibility (2)");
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

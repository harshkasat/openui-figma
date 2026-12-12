// The shipped widget (dist/code.js) with a fake `figma`: example chips ask the server for their
// recording by catalog id, typed prompts do not, and a slow answer shows a plain waiting state.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const lines = (file) => read(`../server/recordings/${file}`).trimEnd().split("\n");
const { recordings } = JSON.parse(read("../server/recordings/catalog.json"));
const demo = recordings.find((recording) => recording.id === "planning-poker");
const [followUp] = demo.followUps;

/** The widget running in its own context, answered by `respond` (see test/fake-figma.js). */
function startWidget(respond) {
  const context = vm.createContext({ console });
  vm.runInContext(read("./fake-figma.js"), context);
  context.respond = respond;
  vm.runInContext('var __html__ = ""; var figma = new FakeFigma(respond);', context);
  vm.runInContext(read("../dist/code.js"), context);
  const { figma, FakeFigma } = context;
  return {
    figma,
    texts: () => FakeFigma.texts(figma.render()),
    click: (label) => FakeFigma.button(figma.render(), label).props.onClick(),
    async type(characters) {
      const [input] = FakeFigma.findAll(figma.render(), (node) => node.type === "Input");
      input.props.onTextEditEnd({ characters });
      await Promise.all(figma.tasks);
    },
  };
}

test("chips ask for their recording by id; typed prompts and typed follow-ups do not", async () => {
  const widget = startWidget(({ body }) => {
    if (body.recording === demo.id) return { source: "replay", lines: lines(demo.file) };
    if (body.recording) return { mode: "patch", source: "replay", lines: lines(followUp.file) };
    return { mode: "patch", source: "live", lines: ['header = CardHeader("Typed change")'] };
  });
  const { requests } = widget.figma;

  await widget.click(demo.label);
  assert.equal(requests[0].body.recording, demo.id);
  assert.equal(requests[0].body.message, demo.prompt);
  assert.equal(requests[0].body.messages.length, 0, "an example chip starts from scratch");
  assert.ok(widget.texts().includes("Replay"), "the answer is labelled as a recording");
  assert.ok(widget.texts().includes(followUp.label), "the demo's follow-up chips are offered");
  const program = widget.figma.syncedState.get("source");

  await widget.click(followUp.label);
  assert.equal(requests[1].body.recording, `${demo.id}/${followUp.id}`);
  assert.equal(requests[1].body.messages.at(-1).content, program, "the program on screen is sent");
  assert.ok(widget.texts().includes("Replay"));
  const patched = widget.figma.syncedState.get("source");
  assert.notEqual(patched, program, "the recorded patch was merged");

  await widget.type("make it anonymous");
  assert.equal(requests[2].body.message, "make it anonymous");
  assert.equal("recording" in requests[2].body, false, "a typed follow-up goes to the model");
  assert.equal(requests[2].body.messages.at(-1).content, patched, "with the recording as the program on screen");
  assert.ok(widget.texts().includes("Live"), "the model's answer is labelled Live");
  assert.ok(widget.texts().includes("Typed change"));

  await widget.type("a brand new request");
  assert.equal("recording" in requests[3].body, false);
});

test("while the server has not answered, the widget says it is asking the model", async () => {
  const widget = startWidget(() => []);
  const { figma } = widget;
  const seen = {};
  // Play the hidden iframe by hand: two waiting beats, then the answer.
  figma.ui.postMessage = () => {
    seen.beforeAnswer = widget.texts();
    figma.ui.onmessage({ type: "waiting" });
    seen.waiting = widget.texts();
    const firstBeat = figma.syncedState.get("streamBeat");
    figma.ui.onmessage({ type: "waiting" });
    seen.beatMoved = figma.syncedState.get("streamBeat") >= firstBeat;
    seen.stillWaiting = widget.texts();
    figma.ui.onmessage({ type: "meta", meta: { mode: "full", source: "live" } });
    figma.ui.onmessage({ type: "lines", lines: ["root = Stack([t])"] });
    seen.streaming = widget.texts();
    figma.ui.onmessage({ type: "lines", lines: ['t = TextContent("Done")'] });
    figma.ui.onmessage({ type: "done" });
  };

  await widget.type("planning poker for these 6 tickets");
  const waitingText = "Asking the model… this can take up to a minute";
  assert.ok(seen.beforeAnswer.includes("streaming…"));
  assert.ok(seen.waiting.includes(waitingText), `got: ${seen.waiting.join(" | ")}`);
  assert.ok(seen.stillWaiting.includes(waitingText));
  assert.ok(seen.beatMoved, "each waiting beat marks the stream as alive");
  assert.ok(seen.streaming.includes("streaming…") && !seen.streaming.includes(waitingText));
  assert.ok(widget.texts().includes("ready"));
  assert.ok(widget.texts().includes("Done"));
  assert.equal(figma.syncedState.get("isWaiting"), false);
});

test("a request that fails while waiting clears the waiting state and shows the server's message", async () => {
  const widget = startWidget(() => []);
  const { figma } = widget;
  figma.ui.postMessage = () => {
    figma.ui.onmessage({ type: "waiting" });
    figma.ui.onmessage({ type: "error", message: "The live model took too long to answer." });
  };
  await widget.type("something slow");
  assert.equal(figma.syncedState.get("isWaiting"), false);
  assert.equal(figma.syncedState.get("isStreaming"), false);
  assert.ok(widget.texts().some((text) => text.includes("took too long")));
});

// The system prompt the live server sends: built from the widget's real component library
// (dist/lib.mjs) plus the rules for the shared-board surface. No key, no network.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoardSurfaceInstructions } from "../server/BoardSurfaceInstructions.mjs";
import { ModelConversation } from "../server/ModelConversation.mjs";
import { SystemPromptBuilder } from "../server/SystemPromptBuilder.mjs";
import { SpecUnavailableError, WidgetLibrarySpec } from "../server/WidgetLibrarySpec.mjs";

const spec = await new WidgetLibrarySpec().load();
const builder = new SystemPromptBuilder();

test("the spec comes from the built widget library and leaves no figma global behind", () => {
  assert.equal(spec.root, "Stack");
  for (const name of ["Stack", "Card", "Button", "Slider", "BarChart", "Tabs", "Form"]) {
    assert.ok(spec.components[name]?.signature.startsWith(`${name}(`), `${name} has a signature`);
  }
  assert.equal(globalThis.figma, undefined);
});

test("a missing build is reported as spec_unavailable, without the path in the public message", async () => {
  const missing = new WidgetLibrarySpec(new URL("./no-such-lib.mjs", import.meta.url));
  const error = await missing.load().then(
    () => assert.fail("expected a rejection"),
    (reason) => reason,
  );
  assert.ok(error instanceof SpecUnavailableError);
  assert.equal(error.httpStatus, 503);
  assert.doesNotMatch(error.message, /no-such-lib/);
});

test("a first request gets the library's signatures, $variables and the board rules, without edit mode", () => {
  const prompt = builder.build(spec, { isFollowUp: false });
  assert.match(prompt, /root = Stack\(/);
  assert.ok(prompt.includes(spec.components.Slider.signature), "the Slider signature is in the prompt");
  assert.match(prompt, /@Set\(/, "bindings are on");
  assert.doesNotMatch(prompt, /## Edit Mode/);
  assert.doesNotMatch(prompt, /Query\(/, "no tool workflow is taught: the widget cannot run it");
  for (const rule of new BoardSurfaceInstructions().rules({ isFollowUp: false })) {
    assert.ok(prompt.includes(rule), `rule is in the prompt: ${rule.slice(0, 40)}`);
  }
  assert.match(prompt, /several people/);
  assert.match(prompt, /\$variables/);
  assert.match(prompt, /about 400 wide/);
  assert.match(prompt, /no drag and no hover/);
  assert.match(prompt, /Use only the components/);
});

test("a follow-up gets edit mode and the rule to change only what was asked", () => {
  const prompt = builder.build(spec, { isFollowUp: true });
  assert.match(prompt, /## Edit Mode/);
  assert.match(prompt, /This is a follow-up\./);
  assert.match(prompt, /output only the statements that change or are new/);
});

test("history is folded so the last assistant turn is the whole current program", () => {
  const program = 'root = Stack([a, b])\na = TextContent("one")\nb = TextContent("two")';
  const conversation = new ModelConversation({
    message: "and now red",
    history: [
      { role: "user", content: "two texts" },
      { role: "assistant", content: program },
      { role: "user", content: "rename the second" },
      { role: "assistant", content: 'b = TextContent("2")' }, // a raw patch
    ],
  });
  assert.equal(conversation.isFollowUp, true);
  const messages = conversation.toModelMessages();
  assert.deepEqual(
    messages.map((message) => message.role),
    ["user", "assistant", "user", "assistant", "user"],
  );
  assert.equal(messages[3].content, 'root = Stack([a, b])\na = TextContent("one")\nb = TextContent("2")');
  assert.equal(messages[4].content, "and now red");
});

test("what an @ToAssistant click carried is attached to the user turn", () => {
  const conversation = new ModelConversation({
    message: "Voting finished",
    context: [{ tabs: 3, spaces: 1 }],
    formState: undefined,
    history: [],
  });
  assert.equal(conversation.isFollowUp, false);
  const [turn] = conversation.toModelMessages();
  assert.match(turn.content, /^Voting finished\n/);
  assert.match(turn.content, /"tabs":3/);
});

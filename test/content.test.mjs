// Renders every component of src/components/content through the real parse-and-map path with a
// fake `figma`, and asserts the widget node tree. The bundle is built here (in memory) from
// src/, so this file does not depend on dist/ or on the default registry including the slice.
// Run: node --test test/content.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";
import "./fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();
// Primitives the shared fake does not list yet.
Object.assign(figma.widget, { Image: "Image", Span: "Span" });

const bundle = await build({
  stdin: {
    contents:
      'export * from "./src/index";\n' +
      'export { contentComponents, StandardText } from "./src/components/content";\n' +
      'export { MarkdownParser } from "./src/components/content/Markdown";\n' +
      'export { IconCatalog } from "./src/components/content/IconCatalog";',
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
const { NodeMapper, RenderSession, createDefaultRegistry, contentComponents, MarkdownParser, IconCatalog } =
  await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64"));

const registry = createDefaultRegistry().register(...contentComponents);

// A recorded answer written against the standard library's signatures (root is the base Stack).
const PROGRAM = `root = Stack([header, intro, notes, saved, tip, steps, snippet, rule, tags, status, facts, hero, shot, gallery, author, banner, owner, price, sections, picks, actions, more, followUps])
$showSaved = true
header = CardHeader("Launch checklist", "Everything left before Friday")
intro = TextContent("We are **two tasks** away. See the [runbook](https://example.com/runbook).", "large")
notes = MarkDownRenderer("## Notes\\n- Freeze merges on *Thursday*\\n- Tag \`v2.0.0\`\\n\\n> Rollback takes five minutes.", "sunk")
saved = Callout("success", "Saved", "Your checklist is **stored**.", $showSaved)
tip = TextCallout("warning", "Heads up", "Staging is read-only today.")
steps = Steps([s1, s2])
s1 = StepsItem("Freeze", "Stop merging to \`main\`.")
s2 = StepsItem("Tag", "Create the release tag.")
snippet = CodeBlock("bash", "git tag v2.0.0\\ngit push --tags")
rule = Separator()
tags = TagBlock(["backend", "release", "urgent"], "sm")
status = Tag("On track", Icon("circle-check"), "md", "success")
facts = EntityList([{left: "Owner", right: "Ada"}, {left: "Open tasks", right: "2", rightVariant: "number"}], "default", {left: "Field", right: "Value"}, {left: "Total", right: "2"})
hero = Image("Team at the launch board", "https://picsum.photos/seed/launch/800/500")
shot = ImageBlock("https://picsum.photos/seed/board/800/500", "Board")
gallery = ImageGallery([{src: "https://picsum.photos/seed/a/400/300", alt: "First", details: "Before"}, {src: "https://picsum.photos/seed/b/400/300", alt: "Second"}, {src: "https://picsum.photos/seed/c/400/300"}])
author = ImageText("https://picsum.photos/seed/ada/80/80", "Ada", "Ada Lovelace", "Release captain", true)
banner = ImageTextLarge("https://picsum.photos/seed/banner/800/300", "Banner", "Version 2.0", "Ships Friday")
owner = IconText(Icon("no-such-icon", "people"), "info", "m", "Platform team", "4 engineers")
price = BoldText("number", "$1,200", "+12% vs last launch", "metric", "lg")
sections = SectionBlock([sec1, sec2])
sec1 = SectionItem("risks", "Risks", [TextContent("Database migration is slow.")])
sec2 = SectionItem("next", "Next", [TextContent("Announce on Monday.")])
picks = ListBlock([pick1, pick2], "number")
pick1 = ListItem("Ship Friday", "Recommended", null, "Choose", @ToAssistant("Ship on Friday", {day: "fri"}))
pick2 = ListItem("Wait a week", "Safer")
actions = Buttons([Button("Approve", @ToAssistant("Approved")), Button("Later", null, "secondary")])
more = IconButton("Open runbook", Icon("external-link"), @OpenUrl("https://example.com/runbook"), "tertiary", "small", "circle")
followUps = FollowUpBlock([FollowUpItem("What is still blocking the launch?"), FollowUpItem("Draft the announcement")])
`;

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

/** The text of a Text node, with styled spans flattened. */
const textOf = (node) =>
  node.children.map((child) => (typeof child === "object" ? textOf(child) : String(child))).join("");
const texts = (tree) => FakeFigma.findAll(tree, (n) => n.type === "Text").map(textOf);
const all = (tree, type) => FakeFigma.findAll(tree, (n) => n.type === type);
/** The clickable node containing `label`. */
function clickable(tree, label) {
  const [match] = FakeFigma.findAll(
    tree,
    (n) => typeof n.props.onClick === "function" && texts(n).includes(label),
  ).reverse();
  assert.ok(match, `nothing clickable contains "${label}"`);
  return match;
}

test("the whole program renders without errors and every component draws its content", () => {
  const { tree, session, states } = render(PROGRAM);
  assert.deepEqual(session.errors, []);
  assert.equal(states.length, 0, "rendering must not write state");
  assert.equal(tree.children.length, 23, "one node per root child");

  const drawn = texts(tree);
  for (const expected of [
    "Launch checklist", "Everything left before Friday",              // CardHeader
    "We are two tasks away. See the runbook.",                         // TextContent (markdown)
    "Notes", "Freeze merges on Thursday", "Tag v2.0.0", "Rollback takes five minutes.", // MarkDownRenderer
    "Saved", "Your checklist is stored.",                              // Callout
    "Heads up", "Staging is read-only today.",                         // TextCallout
    "1", "Freeze", "Stop merging to main.", "2", "Create the release tag.", // Steps
    "bash", "git tag v2.0.0\ngit push --tags",                         // CodeBlock
    "backend", "release", "urgent", "On track",                        // TagBlock, Tag
    "Field", "Value", "Owner", "Ada", "Open tasks", "Total",           // EntityList
    "Before",                                                          // ImageGallery details
    "Ada Lovelace", "Release captain", "Version 2.0", "Ships Friday",  // ImageText, ImageTextLarge
    "Platform team", "4 engineers",                                    // IconText
    "$1,200", "+12% vs last launch",                                   // BoldText
    "Risks", "Database migration is slow.", "Next", "Announce on Monday.", // SectionBlock
    "Ship Friday", "Recommended", "Choose", "Wait a week", "Safer",    // ListBlock
    "Approve", "Later",                                                // Buttons
    "What is still blocking the launch?", "Draft the announcement",    // FollowUpBlock
  ]) {
    assert.ok(drawn.includes(expected), `missing text "${expected}"`);
  }
});

test("markdown becomes styled spans, links and blocks", () => {
  const { tree } = render(PROGRAM);
  const spans = all(tree, "Span");
  const bold = spans.find((s) => textOf(s) === "two tasks");
  assert.equal(bold.props.fontWeight, 700);
  const link = spans.find((s) => textOf(s) === "runbook");
  assert.equal(link.props.href, "https://example.com/runbook");
  assert.equal(spans.find((s) => textOf(s) === "Thursday").props.italic, true);
  assert.equal(spans.find((s) => textOf(s) === "v2.0.0").props.fontFamily, "Roboto Mono");

  const parser = new MarkdownParser();
  assert.deepEqual(parser.parse("# Title\n\ntext\nmore\n1. one\n  - nested\n---\n```js\nlet a\n").map((b) => b.kind), [
    "heading", "paragraph", "item", "item", "rule", "code",
  ]);
  assert.deepEqual(parser.inline("a **b"), [{ text: "a **b" }], "an unclosed marker stays literal");
  assert.equal(parser.inline("[x](javascript:alert(1))")[0].href, undefined, "only web links are clickable");
});

test("images use the Image primitive only for whole URLs, with a fixed size", () => {
  const { tree } = render(PROGRAM);
  const images = all(tree, "Image");
  assert.equal(images.length, 7, "Image, ImageBlock, 3 gallery tiles, ImageText, ImageTextLarge");
  for (const image of images) {
    assert.match(image.props.src.src, /^https:\/\/picsum\.photos\//);
    assert.equal(typeof image.props.height, "number");
  }
  assert.equal(images[0].props.tooltip, "Team at the launch board");

  const partial = render('root = Stack([a, b])\na = Image("Chart of signups")\nb = ImageBlock("https://pic")\n');
  assert.equal(all(partial.tree, "Image").length, 0);
  assert.ok(texts(partial.tree).includes("Chart of signups"), "the placeholder shows the alt text");
});

test("icons resolve by name, alias, category, then a default, and never embed model text", () => {
  const catalog = new IconCatalog();
  assert.equal(catalog.resolve("circle-check"), "circle-check");
  assert.equal(catalog.resolve("check-circle"), "circle-check");
  assert.equal(catalog.resolve("no-such-icon", "people"), "users");
  assert.equal(catalog.resolve('"><script>', "constructor"), "circle-dot");
  assert.ok(!catalog.svg('"><script>', "", 16, "#000000").includes("script"));
  const { tree } = render(PROGRAM);
  assert.ok(all(tree, "SVG").every((svg) => svg.props.src.startsWith("<svg ")));
});

test("actions go through the base action mechanism", async () => {
  const { tree, actions } = render(PROGRAM);

  await clickable(tree, "Ship Friday").props.onClick();
  assert.equal(actions[0].type, "continue_conversation");
  assert.equal(actions[0].humanFriendlyMessage, "Ship on Friday");
  assert.deepEqual(actions[0].params.context, { day: "fri" });
  assert.equal(
    FakeFigma.findAll(tree, (n) => n.props.onClick && texts(n).includes("Wait a week")).length,
    0,
    "a ListItem without an action is not clickable",
  );

  await clickable(tree, "Draft the announcement").props.onClick();
  assert.equal(actions[1].type, "continue_conversation");
  assert.equal(actions[1].humanFriendlyMessage, "Draft the announcement");

  await clickable(tree, "Approve").props.onClick();
  assert.equal(actions[2].humanFriendlyMessage, "Approved");

  const [iconButton] = FakeFigma.findAll(tree, (n) => n.props.tooltip === "Open runbook");
  await iconButton.props.onClick();
  assert.equal(actions[3].type, "open_url");
  assert.equal(actions[3].params.url, "https://example.com/runbook");
});

test("a Callout bound to a $variable shows while it is true and a click dismisses it", () => {
  const shown = render(PROGRAM);
  const callout = clickable(shown.tree, "Saved");
  callout.props.onClick();
  assert.equal(shown.states.at(-1).$showSaved, false);

  const hidden = render(PROGRAM, { state: shown.states.at(-1) });
  assert.ok(!texts(hidden.tree).includes("Saved"));
  assert.ok(texts(hidden.tree).includes("Heads up"), "an unbound callout stays");
});

test("every prefix of the program renders while streaming, line by line and mid-line", () => {
  const lines = PROGRAM.trimEnd().split("\n");
  let previousCount = 0;
  lines.forEach((_, index) => {
    const { tree } = render(lines.slice(0, index + 1).join("\n") + "\n", { isStreaming: true });
    const count = FakeFigma.findAll(tree, () => true).length;
    assert.ok(count >= previousCount, `line ${index + 1} removed nodes`);
    previousCount = count;
  });
  assert.equal(FakeFigma.findAll(render(PROGRAM).tree, () => true).length, previousCount);

  // Cut anywhere, even inside a string or a call: a component must never throw. NodeMapper
  // catches a throwing component and logs it, so a logged error is a failure here.
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  try {
    for (let end = 1; end < PROGRAM.length; end += 7) render(PROGRAM.slice(0, end), { isStreaming: true });
  } finally {
    console.error = original;
  }
  assert.deepEqual(logged.filter((line) => line.includes("failed to render")), []);
});

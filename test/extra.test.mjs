// The components of src/components/extra through the real parse-and-map path with the fake
// `figma`. Builds its own bundle in memory, so it does not depend on dist/ or on the default
// registry already including the folder. Run: node --test test/extra.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";
import "./fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();
// Primitives the shared fake does not list yet.
Object.assign(figma.widget, { Image: "Image", Span: "Span", Ellipse: "Ellipse", Line: "Line" });

const bundle = await build({
  stdin: {
    contents:
      'export * from "./src/index";\n' +
      'export { extraComponents } from "./src/components/extra";\n' +
      'export { CalendarMonth } from "./src/components/extra/CalendarMonth";',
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
const { NodeMapper, RenderSession, createDefaultRegistry, extraComponents, CalendarMonth } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].text).toString("base64")
);

const registry = createDefaultRegistry().register(...extraComponents);

// NodeMapper turns a throwing component into console.error + null, so errors are collected here.
const componentErrors = [];
console.error = (...args) => void componentErrors.push(args.map(String).join(" "));

/** Render `source` the way the widget does. `state` and `viewState` are what Figma would have synced. */
function render(source, { state = {}, viewState = {}, isStreaming = false } = {}) {
  componentErrors.length = 0;
  const report = { states: [], viewStates: [], actions: [] };
  const session = new RenderSession({
    library: registry.library,
    source,
    isStreaming,
    state,
    viewState,
    onStateUpdate: (next) => report.states.push(JSON.parse(JSON.stringify(next))),
    onViewStateUpdate: (next) => report.viewStates.push(JSON.parse(JSON.stringify(next))),
    onAction: (event) => void report.actions.push(event),
  });
  const tree = new NodeMapper(registry, session).render(session.root);
  assert.deepEqual(componentErrors, [], "a component threw while rendering");
  return { tree, session, texts: FakeFigma.texts(tree), ...report };
}

const clickable = (tree, label) => FakeFigma.button(tree, label);

// Recorded answers written for the standard library (`openuiLibrary`).
const recordings = {
  cards: `root = Stack([note, snippets, overview, context, composite, visual])
note = Text("number", "1,284", "+4.2% this week", "metric", "md")
snippets = SnippetCardBlock([sn1, sn2, sn3], "grid", true, @ToAssistant("Tell me more about this fact"))
sn1 = SnippetCardItem("owner", IconText(Icon("user"), "info", "m", "Owner", "Release captain"), Text("text", "Ada"))
sn2 = SnippetCardItem("due", IconText(Icon("calendar"), "neutral", "m", "Due"), BoldText("text", "Friday"))
sn3 = SnippetCardItem("risk", ImageText("https://picsum.photos/seed/risk/80/80", "Risk", "Risk level"), Text("text", "Low"))
overview = OverviewCardBlock([ov1, ov2], "grid")
ov1 = OverviewCardItem("mrr", Text("text", "MRR"), MetricIndicatorInline("$48.2K", "vs last month", {direction: "up", value: 12}))
ov2 = OverviewCardItem("churn", IconText(Icon("trending-down"), "danger", "m", "Churn"), MetricIndicatorInline("2.1%", null, {direction: "down", value: 0.4}))
context = ContextCardBlock([cx1, cx2, cx3], "carousel", true, @ToAssistant("Open this topic"), "s")
cx1 = ContextCardItem("billing", "Billing", "Invoices move to the first of the month.", "gray")
cx2 = ContextCardItem("api", Tag("API", null, "sm", "info"), "v1 is retired in March.")
cx3 = ContextCardItem("docs", "Docs", "New quickstart is live.", null, "https://picsum.photos/seed/docs/400/200", "Docs screenshot")
composite = CompositeCardBlock([cp1, cp2], "grid")
cp1 = CompositeCardItem("team", IconText(Icon("users"), "neutral", "m", "Team plan", "Up to 20 seats"), [Text("text", "Shared projects and roles"), TagBlock(["SSO", "Audit log"]), EntityList([{left: "Seats", right: "20", rightVariant: "number"}])], {price: BoldText("number", "$49", "per month"), button: Button("Choose Team", @ToAssistant("I pick the Team plan"))})
cp2 = CompositeCardItem("solo", Text("text", "Solo plan"), [BoldText("text", "For one person")], {price: MetricIndicatorWithStrikethrough("$9", "per month", "$12")})
visual = VisualCardBlock([vs1, vs2], "grid", true, @ToAssistant("Show this place"))
vs1 = VisualCardItem(BoldText("text", "Lisbon", "3 nights"), "lis", "https://picsum.photos/seed/lisbon/400/300", Tag("Popular", null, "sm", "success"), "Lisbon rooftops")
vs2 = VisualCardItem(BoldText("text", "Porto", "2 nights"), "opo")
`,
  inputs: `root = Stack([form, slides, table])
$when = null
form = Form("trip", Buttons([Button("Plan it", @ToAssistant("Plan my trip"))]), [interests, pace, dates])
interests = FormControl("Interests", Chips("interests", "multiple", [ChipItem("food", "Food"), ChipItem("hike", "Hiking", Icon("mountain")), ChipItem("museum", "Museums", null, true)], {required: true}, ["food"]))
pace = FormControl("Pace", OptionCards("pace", "single", [OptionCard("slow", "Slow", "Two stops a day"), OptionCard("fast", "Fast", "See everything", Icon("zap")), OptionCard("mixed", "Mixed")]))
dates = FormControl("Dates", DatePicker("dates", "range", {required: true}, $when))
slides = Carousel([[TextContent("Day 1: Alfama")], [TextContent("Day 2: Sintra")], [TextContent("Day 3: Belém")]], "sunk")
table = EditableTable("budget", [{type: "text", key: "item", header: "Item"}, {type: "number", key: "cost", header: "Cost"}, {type: "select", key: "status", header: "Status", options: [{value: "open", label: "Open"}, {value: "paid", label: "Paid"}]}], [{id: "r1", values: ["Flights", 320, "open"]}, {id: "r2", values: ["Hotel", 540, "paid"]}])
`,
};

test("every component keeps the standard library's name and positional signature", () => {
  const prompt = registry.prompt();
  const block = (layouts) => `layout?: ${layouts}, responsive?: boolean, action?: ActionExpression, gap?: number | string)`;
  for (const signature of [
    'Text(variant?: "text" | "number", value: string, subtext?: string, subtextVariant?: "text" | "number" | "metric", size?: "xs" | "sm" | "md" | "lg")',
    "SnippetCardItem(id?: string, lhs: IconText | ImageText, rhs?: Text | BoldText)",
    `SnippetCardBlock(items: SnippetCardItem[], ${block('"grid"')}`,
    "OverviewCardItem(id?: string, top: IconText | ImageText | Text, bottom?: MetricIndicatorInline)",
    `OverviewCardBlock(items: OverviewCardItem[], ${block('"grid" | "carousel"')}`,
    'ContextCardItem(id?: string, title: string | Tag, body?: string, bgColor?: "gray", bgImageSrc?: string, bgImageAlt?: string)',
    `ContextCardBlock(items: ContextCardItem[], ${block('"grid" | "carousel"')}`,
    "CompositeCardItem(id?: string, header?: IconText | ImageText | ImageTextLarge | Text | Image, body?: (Text | BoldText | MetricIndicatorInline | IconText | Image | AreaChart | BarChart | LineChart | ListBlock | TagBlock | EntityList)[], footer?: {price?: BoldText | MetricIndicatorWithStrikethrough, button?: Button})",
    `CompositeCardBlock(items: CompositeCardItem[], ${block('"grid" | "carousel"')}`,
    "VisualCardItem(body: BoldText, id?: string, bgImageSrc?: string, tag?: Tag, bgImageAlt?: string)",
    `VisualCardBlock(items: VisualCardItem[], ${block('"grid" | "carousel"')}`,
    "ChipItem(value: string, label: string, icon?: Icon, disabled?: boolean)",
    'Chips(name: string, type?: "single" | "multiple", items?: ChipItem[], rules?: ',
    "OptionCard(value: string, title: string, subtitle?: string, topContent?: Icon | Image, disabled?: boolean)",
    'OptionCards(name: string, type?: "single" | "multiple", items?: OptionCard[], rules?: ',
    'DatePicker(name: string, mode?: "single" | "range", rules?: ',
    "Carousel(children: (TextContent | MarkDownRenderer | CardHeader | Callout | TextCallout | CodeBlock | Image | ImageBlock | ImageGallery | Separator | HorizontalBarChart | RadarChart | PieChart | RadialChart | SingleStackedBarChart | ScatterChart | AreaChart | BarChart | LineChart | Table | TagBlock | Form | Buttons | IconButton | Steps | InlineHeader | EntityList | EditableTable | SnippetCardBlock | OverviewCardBlock | ContextCardBlock | CompositeCardBlock | VisualCardBlock)[][]",
    'EditableTable(name?: string, columns?: {type: "text" | "number" | "date-single" | "select" | "url", key?: string, header?: string, width?: number, options?: {value: string, label: string}[]}[], data?: {id: string, values: (string | number)[]}[])',
  ]) {
    if (!prompt.includes(signature)) {
      const name = signature.slice(0, signature.indexOf("("));
      const actual = prompt.split("\n").find((line) => line.startsWith(`${name}(`));
      assert.fail(`signature differs for ${name}:\n  expected ${signature}\n  actual   ${actual}`);
    }
  }
});

test("the cards recording renders every card family", () => {
  const { texts, tree, session } = render(recordings.cards);
  assert.deepEqual(session.errors, []);
  for (const expected of [
    "1,284", "+4.2% this week", "Owner", "Release captain", "Ada", "Friday", "Risk level", "Low",
    "MRR", "$48.2K", "+12%", "Churn", "-0.4%", "Billing", "Invoices move to the first of the month.",
    "API", "v1 is retired in March.", "1 / 2", "Team plan", "Shared projects and roles", "SSO", "Seats",
    "$49", "Choose Team", "Solo plan", "$12", "Lisbon", "3 nights", "Popular", "Porto",
  ]) {
    assert.ok(texts.includes(expected), `missing "${expected}" in ${JSON.stringify(texts)}`);
  }
  assert.ok(!texts.includes("New quickstart is live."), "the third context card is on the next carousel page");
  assert.equal(FakeFigma.findAll(tree, (n) => n.type === "Image").length >= 2, true, "card images are drawn");
});

test("clicking a card runs the block action with the clicked item's details", async () => {
  const { tree, actions } = render(recordings.cards);
  await clickable(tree, "Lisbon").props.onClick();
  assert.equal(actions.length, 1);
  assert.equal(actions[0].type, "continue_conversation");
  assert.equal(actions[0].humanFriendlyMessage, "Show this place");
  const context = JSON.stringify(actions[0].params);
  assert.match(context, /Selected item/);
  assert.match(context, /itemIndex\\*":0/);
  assert.match(context, /Lisbon/);

  const streaming = render(recordings.cards, { isStreaming: true });
  assert.throws(() => clickable(streaming.tree, "Lisbon"), "cards are not clickable while streaming");
});

test("a card carousel pages through synced view state", () => {
  const first = render(recordings.cards);
  clickable(first.tree, "›").props.onClick();
  const second = render(recordings.cards, { viewState: first.viewStates.at(-1) });
  assert.ok(second.texts.includes("New quickstart is live.") && second.texts.includes("2 / 2"));
  assert.ok(!second.texts.includes("Billing"));
});

test("Chips and OptionCards store their selection under the field name", () => {
  const first = render(recordings.inputs);
  assert.deepEqual(first.session.errors, []);
  assert.equal(first.states.length, 0, "rendering must not write state");
  const chip = (tree, label) => FakeFigma.findAll(tree, (n) => n.props?.cornerRadius === 14 && FakeFigma.texts(n).includes(label))[0];
  assert.equal(chip(first.tree, "Food").props.fill, "#5B5BD6", "defaultValue is selected");
  assert.equal(chip(first.tree, "Museums").props.onClick, undefined, "a disabled chip cannot be clicked");

  chip(first.tree, "Hiking").props.onClick();
  const picked = first.states.at(-1);
  assert.match(JSON.stringify(picked), /"interests":\{[^}]*"value":\["food","hike"\]|"interests":\["food","hike"\]/);

  const second = render(recordings.inputs, { state: picked });
  assert.equal(chip(second.tree, "Hiking").props.fill, "#5B5BD6");
  clickable(second.tree, "Fast").props.onClick();
  assert.match(JSON.stringify(second.states.at(-1)), /"pace":(\{[^}]*"value":)?"fast"/);
  const third = render(recordings.inputs, { state: second.states.at(-1) });
  assert.equal(clickable(third.tree, "Fast").props.strokeWidth, 2);
  assert.equal(clickable(third.tree, "Slow").props.strokeWidth, 1);
});

test("DatePicker opens a month grid and writes a range to its $variable", () => {
  let view = {};
  let state = {};
  const step = (act) => {
    const shown = render(recordings.inputs, { state, viewState: view });
    act(shown);
    view = shown.viewStates.at(-1) ?? view;
    state = shown.states.at(-1) ?? state;
  };
  step((shown) => clickable(shown.tree, "Pick a date range").props.onClick());
  // Jump to a fixed month so the test does not depend on today's date.
  const key = Object.keys(view).find((k) => k.endsWith(":open"));
  view = { ...view, [key.replace(/open$/, "month")]: "2026-03" };
  step((shown) => {
    assert.ok(shown.texts.includes("March 2026") && shown.texts.includes("Su") && shown.texts.includes("31"));
    clickable(shown.tree, "17").props.onClick();
  });
  assert.deepEqual(state.$when, { from: "2026-03-17" });
  step((shown) => clickable(shown.tree, "9").props.onClick());
  assert.deepEqual(state.$when, { from: "2026-03-09", to: "2026-03-17" }, "an earlier second click becomes the start");
  step((shown) => {
    assert.ok(shown.texts.includes("2026-03-09 – 2026-03-17"));
    assert.ok(!shown.texts.includes("March 2026"), "the calendar closes after the range is complete");
  });
  step((shown) => clickable(shown.tree, "2026-03-09 – 2026-03-17").props.onClick());
  step((shown) => clickable(shown.tree, "›").props.onClick());
  step((shown) => assert.ok(shown.texts.includes("April 2026")));
});

test("CalendarMonth lays out weeks and crosses year ends", () => {
  const march = new CalendarMonth(2026, 2);
  assert.deepEqual(march.weeks()[0], [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(march.weeks().flat().filter(Boolean).length, 31);
  assert.deepEqual(new CalendarMonth(2024, 1).weeks().flat().filter(Boolean).at(-1), 29);
  assert.equal(new CalendarMonth(2026, 0).shift(-1).key, "2025-12");
  assert.equal(new CalendarMonth(2026, 11).shift(1).title, "January 2027");
  assert.equal(CalendarMonth.of("2026-13-01", march).key, "2026-03");
});

test("Carousel shows one slide at a time", () => {
  const first = render(recordings.inputs);
  assert.ok(first.texts.includes("Day 1: Alfama") && !first.texts.includes("Day 2: Sintra") && first.texts.includes("1 / 3"));
  const next = FakeFigma.findAll(first.tree, (n) => typeof n.props?.onClick === "function" && FakeFigma.texts(n).join("") === "›").at(-1);
  next.props.onClick();
  const second = render(recordings.inputs, { viewState: first.viewStates.at(-1) });
  assert.ok(second.texts.includes("Day 2: Sintra") && second.texts.includes("2 / 3"));
});

test("EditableTable edits cells as a draft and saves them under the table's name", async () => {
  const first = render(recordings.inputs);
  const inputs = FakeFigma.findAll(first.tree, (n) => n.type === "Input");
  assert.deepEqual(inputs.map((n) => n.props.value), ["Flights", "320", "Hotel", "540"]);
  assert.ok(first.texts.includes("Item") && first.texts.includes("Open") && first.texts.includes("Paid"));
  assert.ok(!first.texts.includes("Save changes"), "nothing to save before an edit");

  inputs[1].props.onTextEditEnd({ characters: "415" });
  const second = render(recordings.inputs, { viewState: first.viewStates.at(-1) });
  assert.equal(FakeFigma.findAll(second.tree, (n) => n.type === "Input")[1].props.value, "415");
  clickable(second.tree, "Open").props.onClick();
  const third = render(recordings.inputs, { viewState: second.viewStates.at(-1) });
  assert.equal(third.states.length, 0, "a draft is not form state yet");

  await clickable(third.tree, "Save changes").props.onClick();
  assert.match(
    JSON.stringify(third.states.at(-1)),
    /\{"id":"r1","values":\["Flights",415,"paid"\]\},\{"id":"r2","values":\["Hotel",540,"paid"\]\}/,
  );
  assert.equal(third.actions.length, 1, "Save changes reports to the assistant like the standard table");
});

test("every line and every character prefix of every recording renders while streaming", () => {
  for (const [name, source] of Object.entries(recordings)) {
    const lines = source.trimEnd().split("\n");
    lines.forEach((_, index) => render(lines.slice(0, index + 1).join("\n") + "\n", { isStreaming: true }));
    for (let end = 1; end <= source.length; end++) {
      try {
        render(source.slice(0, end), { isStreaming: true });
      } catch (error) {
        assert.fail(`${name} threw at character ${end}: ${error.stack}`);
      }
    }
  }
});

test("empty and malformed props draw without throwing", () => {
  for (const line of [
    "c = SnippetCardBlock([])",
    'c = ContextCardBlock([ContextCardItem(null, "Only one")], "carousel")',
    "c = CompositeCardBlock([CompositeCardItem(), CompositeCardItem()])",
    'c = VisualCardBlock([VisualCardItem(BoldText("text", "A"), null, "not a url"), VisualCardItem(BoldText("text", "B"))], "grid", true, null, 40)',
    'c = Chips("empty")',
    'c = Chips("one", "single", [ChipItem("a", "A")], null, ["a", "b"])',
    'c = OptionCards("cards")',
    'c = DatePicker("d")',
    'c = DatePicker("d", "single", null, "not a date")',
    "c = Carousel([])",
    "c = Carousel([[]])",
    "c = EditableTable()",
    'c = EditableTable("t", [{type: "text"}], [{id: "a", values: []}])',
    'c = Text("text", "plain")',
  ]) {
    render(`root = Stack([c])\n${line}\n`);
    render(`root = Stack([c])\n${line}\n`, { viewState: { "/0:open": true, "/0:page": 9, "/0:slide": 9 } });
  }
});

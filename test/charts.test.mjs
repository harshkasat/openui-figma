// Chart and data-display components (src/components/charts) through the real parse-and-map path
// with the fake `figma`. Bundles the folder itself, so it does not depend on dist/ or on the
// registry wiring. Run: node --test test/charts.test.mjs
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import "./fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();

const outfile = join(mkdtempSync(join(tmpdir(), "openui-charts-")), "charts.mjs");
await build({
  stdin: {
    contents: `
      export { ComponentRegistry, defineComponent } from "./src/core/ComponentRegistry";
      export { NodeMapper } from "./src/core/NodeMapper";
      export { RenderSession } from "./src/core/RenderSession";
      export { chartComponents } from "./src/components/charts";
      export { LinearScale } from "./src/components/charts/support/LinearScale";
      export { NumberFormat } from "./src/components/charts/support/NumberFormat";
    `,
    resolveDir: fileURLToPath(new URL("..", import.meta.url)),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  target: "es2020",
  jsxFactory: "figma.widget.h",
  jsxFragment: "figma.widget.Fragment",
  outfile,
  logLevel: "silent",
});
const { ComponentRegistry, LinearScale, NodeMapper, NumberFormat, RenderSession, chartComponents, defineComponent } =
  await import(pathToFileURL(outfile).href);
const { z } = await import("zod/v4");

// A minimal root so these tests do not depend on components other agents are editing.
const Stack = defineComponent({
  name: "Stack",
  description: "Column of children.",
  props: z.object({ children: z.array(z.any()) }),
  component: ({ props, renderNode }) => figma.widget.h("AutoLayout", {}, renderNode(props.children)),
});
const registry = new ComponentRegistry("Stack").register(Stack, ...chartComponents);

// NodeMapper turns a throwing component into console.error + null, so errors are collected here.
const componentErrors = [];
console.error = (...args) => void componentErrors.push(args.map(String).join(" "));

function render(source, { state = {}, isStreaming = false } = {}) {
  componentErrors.length = 0;
  const states = [];
  const session = new RenderSession({
    library: registry.library,
    source,
    isStreaming,
    state,
    onStateUpdate: (next) => states.push(next),
    onAction() {},
  });
  const tree = new NodeMapper(registry, session).render(session.root);
  assert.deepEqual(componentErrors, [], "a component threw while rendering");
  return { tree, session, states };
}

/** Render a finished program and return what the assertions need. */
function draw(source) {
  const { tree, session } = render(source);
  assert.deepEqual(session.errors, [], source);
  const svgs = FakeFigma.findAll(tree, (n) => n.type === "SVG").map((n) => n.props.src);
  return { tree, svg: svgs.join(""), svgs, texts: FakeFigma.texts(tree) };
}

const count = (text, pattern) => (text.match(pattern) || []).length;

/** No two chart labels on the same line may overlap, and none may leave the chart. */
function assertLabelsFit(tree) {
  for (const frame of FakeFigma.findAll(tree, (n) => n.type === "Frame")) {
    const labels = frame.children.filter((n) => n.type === "Text").map((n) => n.props);
    for (const a of labels) {
      assert.ok(a.x >= -0.5 && a.x + a.width <= frame.props.width + 0.5, `label outside chart: x=${a.x} w=${a.width}`);
      assert.ok(a.y >= -0.5 && a.y + 12 <= frame.props.height + 0.5, `label outside chart: y=${a.y}`);
    }
    // Estimated ink boxes: aligned text only fills part of its box.
    const boxes = FakeFigma.findAll(frame, (n) => n.type === "Text" && n.props.x != null).map((n) => {
      const ink = Math.min(n.props.width, n.children.join("").length * 5.8);
      const { x, width, horizontalAlignText: align } = n.props;
      const left = align === "right" ? x + width - ink : align === "center" ? x + (width - ink) / 2 : x;
      return { left, right: left + ink, y: n.props.y, text: n.children.join("") };
    });
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const overlap = Math.abs(a.y - b.y) < 11 && a.left < b.right - 0.5 && b.left < a.right - 0.5;
        assert.ok(!overlap, `labels overlap: "${a.text}" and "${b.text}"`);
      }),
    );
  }
}

// Recorded answers written for the standard library (`openuiLibrary`), one per component family.
const recordings = {
  revenue: `root = Stack([kpi, kpiOld, bars, stacked, lines, area, ranked])
kpi = MetricIndicatorInline("$48.2K", "vs last month", {direction: "up", value: 12})
kpiOld = MetricIndicatorWithStrikethrough("$48.2K", "Monthly revenue", "$43.0K", {direction: "down", value: 3.5})
months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
bars = BarChart(months, [Series("Revenue", [12400, 15800, 9900, 21050, 18700, 24300])], "grouped", "Month", "USD")
stacked = BarChart(months, [newBiz, renewals, churn], "stacked")
newBiz = Series("New business", [40, 55, 38, 61, 70, 82])
renewals = Series("Renewals", [22, 25, 31, 28, 35, 41])
churn = Series("Churn", [-8, -5, -12, -6, -9, -4])
lines = LineChart(months, [Series("Visits", [320, 410, null, 520, 480, 610]), Series("Signups", [32, 51, 44, 70, 66, 93])], "natural", "Month", "Count", 180)
area = AreaChart(months, [Series("Active users", [1200, 1350, 1500, 1480, 1720, 1900])], "step")
ranked = HorizontalBarChart(["Enterprise onboarding and migration", "Self-serve", "Partners", "Education"], [Series("Deals", [18, 42, 11, 7])], "grouped", "Closed deals")
`,
  breakdown: `root = Stack([pie, donut, radial, split, radar, scatter])
plans = ["Free", "Starter", "Team", "Enterprise"]
seats = [540, 220, 130, 45]
pie = PieChart(plans, seats)
donut = PieChart(plans, seats, "donut", "semiCircular")
radial = RadialChart(["Docs", "API", "Billing"], [72, 48, 15])
split = SingleStackedBarChart(["Passed", "Failed", "Skipped"], [182, 9, 14])
radar = RadarChart(["Speed", "Reliability", "Docs", "Price", "Support"], [Series("Us", [8, 9, 6, 7, 9]), Series("Them", [7, 6, 9, 8, 5])])
scatter = ScatterChart([paid, organic], "Spend ($)", "Signups")
paid = ScatterSeries("Paid", [Point(120, 14, 3), Point(340, 31, 8), Point(560, 44, 5)])
organic = ScatterSeries("Organic", [Point(0, 9), Point(40, 12), Point(90, 25)])
`,
  table: `root = Stack([table])
table = Table([Col("Customer", names), Col("Plan", plans), Col("MRR", mrr, "number")])
names = ["Acme", "Globex", "Initech", "Umbrella", "Hooli", "Stark", "Wayne", "Wonka", "Tyrell", "Cyberdyne", "Soylent", "Oscorp"]
plans = ["Team", "Enterprise", "Starter", "Team", "Enterprise", "Team", "Enterprise", "Starter", "Team", "Starter", "Team", "Free"]
mrr = [490, 2400, 49, 490, 3100, 490, 2800, 49, 490, 49, 490, 0]
`,
};

test("every component keeps the standard library's name and positional signature", () => {
  const prompt = registry.prompt();
  const series = "(labels: string[], series: Series[]";
  for (const signature of [
    `BarChart${series}, variant?: "grouped" | "stacked", xLabel?: string, yLabel?: string, height?: number)`,
    `LineChart${series}, variant?: "linear" | "natural" | "step", xLabel?: string, yLabel?: string, height?: number)`,
    `AreaChart${series}, variant?: "linear" | "natural" | "step", xLabel?: string, yLabel?: string, height?: number)`,
    `HorizontalBarChart${series}, variant?: "grouped" | "stacked", xLabel?: string, yLabel?: string)`,
    `RadarChart${series})`,
    'PieChart(labels: string[], values: number[], variant?: "pie" | "donut", appearance?: "circular" | "semiCircular")',
    "RadialChart(labels: string[], values: number[])",
    "SingleStackedBarChart(labels: string[], values: number[])",
    "ScatterChart(datasets: ScatterSeries[], xLabel?: string, yLabel?: string)",
    "ScatterSeries(name: string, points: Point[])",
    "Point(x: number, y: number, z?: number)",
    // The prompt prints nullable numbers as number[]; the schema itself is number | null.
    "Series(category: string, values: number[])",
    "Slice(category: string, value: number)",
    "Table(columns: Col[])",
    'Col(label: string, data: any, type?: "string" | "number" | "action")',
    'MetricIndicatorInline(value: string, subtext?: string, trend?: {direction: "up" | "down", value: number})',
    'MetricIndicatorWithStrikethrough(value: string, subtext?: string, previousValue?: string, trend?: {direction: "up" | "down", value: number})',
  ]) {
    assert.ok(prompt.includes(signature), `missing from prompt: ${signature}`);
  }
});

test("BarChart draws one bar per value, round ticks, and the value on each cap", () => {
  const { svg, texts, tree } = draw(recordings.revenue.split("\n").filter((l) => !/^(stacked|lines|area|ranked|kpi)/.test(l)).join("\n").replace("[kpi, kpiOld, bars, stacked, lines, area, ranked]", "[bars]"));
  assert.equal(count(svg, /<path /g), 6, "six bars");
  for (const expected of ["Jan", "Jun", "0", "5K", "15K", "25K", "24.3K", "Month", "USD"]) {
    assert.ok(texts.includes(expected), `missing "${expected}" in ${JSON.stringify(texts)}`);
  }
  assert.ok(texts.includes("Revenue"), "a named single series keeps its legend");
  assertLabelsFit(tree);
});

test("the revenue recording draws every cartesian chart with its marks", () => {
  const { svgs, texts, tree } = draw(recordings.revenue);
  const [bars, stacked, lines, area, ranked] = svgs;
  assert.equal(count(bars, /<path /g), 6);
  // Stacked: 18 segments, the outer one of each direction is a rounded path, the rest rects.
  assert.equal(count(stacked, /<path /g) + count(stacked, /<rect /g), 18);
  assert.equal(count(stacked, /<path /g), 12);
  // Lines: "Visits" is broken by a null into two runs, "Signups" is one; 11 dots.
  assert.equal(count(lines, /<path [^>]*stroke-width="2"/g), 3);
  assert.equal(count(lines, /<circle /g), 11);
  assert.match(lines, /C/, "natural variant uses curves");
  assert.match(lines, /height="180"/);
  // Area: one wash plus one line, stepped.
  assert.equal(count(area, /fill-opacity="0.12"/g), 1);
  assert.match(area, /H[\d.]+V/);
  assert.equal(count(ranked, /<path /g), 4);
  for (const expected of ["New business", "Renewals", "Churn", "Visits", "Signups", "Closed deals", "42", "Self-serve"]) {
    assert.ok(texts.includes(expected), `missing "${expected}"`);
  }
  assert.ok(texts.some((text) => text.startsWith("Enterprise onb") && text.endsWith("…")), "long label is cut");
  assert.ok(texts.includes("$48.2K") && texts.includes("+12%") && texts.includes("-3.5%") && texts.includes("$43.0K"));
  assertLabelsFit(tree);
});

test("the breakdown recording draws pie, donut, radial, stacked bar, radar and scatter", () => {
  const { svgs, texts, tree } = draw(recordings.breakdown);
  const [pie, donut, radial, split, radar, scatter] = svgs;
  assert.equal(count(pie, /<path /g), 4);
  assert.equal(count(donut, /<path /g), 4);
  assert.match(donut, /height="70"/, "semi-circle is half as tall");
  assert.equal(count(radial, /<path /g), 6, "a track and a bar per category");
  assert.equal(count(split, /<rect /g), 3);
  assert.equal(count(radar, /fill-opacity="0.12"/g), 2);
  assert.equal(count(radar, /<circle /g), 10);
  assert.equal(count(scatter, /<circle /g), 6);
  for (const expected of ["Free", "540 (58%)", "Enterprise", "72 (53%)", "182 (89%)", "Speed", "Support", "Us", "Them", "Paid", "Organic", "Spend ($)", "Signups"]) {
    assert.ok(texts.includes(expected), `missing "${expected}" in ${JSON.stringify(texts)}`);
  }
  assertLabelsFit(tree);
});

test("Table shows ten rows per page and pages through synced state", () => {
  const first = render(recordings.table);
  assert.deepEqual(first.session.errors, []);
  let texts = FakeFigma.texts(first.tree);
  assert.deepEqual(texts.slice(0, 6), ["Customer", "Plan", "MRR", "Acme", "Team", "490"]);
  assert.ok(texts.includes("Cyberdyne") && !texts.includes("Soylent") && texts.includes("1 / 2"));
  assert.equal(first.states.length, 0, "rendering must not write state");

  FakeFigma.button(first.tree, "›").props.onClick();
  const second = render(recordings.table, { state: first.states.at(-1) });
  texts = FakeFigma.texts(second.tree);
  assert.ok(texts.includes("Soylent") && texts.includes("Oscorp") && !texts.includes("Acme") && texts.includes("2 / 2"));
  assert.throws(() => FakeFigma.button(second.tree, "›"), "no next page on the last one");
  FakeFigma.button(second.tree, "‹").props.onClick();
  assert.ok(FakeFigma.texts(render(recordings.table, { state: second.states.at(-1) }).tree).includes("Acme"));
});

test("a component in a table cell is rendered by its own component", () => {
  const { texts } = draw(`root = Stack([t])
t = Table([Col("Metric", ["MRR"]), Col("Now", [MetricIndicatorInline("$9K", null, {direction: "up", value: 4})])])
`);
  assert.deepEqual(texts, ["Metric", "Now", "MRR", "$9K", "+4%"]);
});

test("every line and every character prefix of every recording renders while streaming", () => {
  for (const [name, source] of Object.entries(recordings)) {
    const lines = source.trimEnd().split("\n");
    lines.forEach((_, index) => {
      const { tree } = render(lines.slice(0, index + 1).join("\n") + "\n", { isStreaming: true });
      if (tree) assertLabelsFit(tree);
    });
    for (let end = 1; end <= source.length; end++) {
      try {
        render(source.slice(0, end), { isStreaming: true });
      } catch (error) {
        assert.fail(`${name} threw at character ${end}: ${error.stack}`);
      }
    }
  }
});

test("empty, single, negative, huge, long and malformed data all draw without throwing", () => {
  const cases = [
    'c = BarChart([], [])',
    'c = BarChart(["Only"], [])',
    'c = BarChart(["Only"], [Series("A", [5])])',
    'c = BarChart(["A", "B"], [Series("S", [0, 0])])',
    'c = BarChart(["A", "B", "C"], [Series("S", [-5, -12, -3])], "stacked")',
    'c = BarChart(["A", "B"], [Series("S", [1])])',
    'c = BarChart(["A", "B"], [Series("S", [null, null])])',
    'c = BarChart(["A very long category label indeed", "Another extremely long category label"], [Series("A very long series name that keeps going and going", [1500000, 2750000])])',
    `c = BarChart([${Array.from({ length: 40 }, (_, i) => `"Day ${i + 1}"`)}], [Series("S", [${Array.from({ length: 40 }, (_, i) => i * 3 - 20)}])])`,
    `c = BarChart(["A", "B"], [${Array.from({ length: 10 }, (_, i) => `Series("S${i}", [${i}, ${i + 1}])`)}])`,
    'c = LineChart(["Only"], [Series("A", [5])])',
    'c = LineChart(["A", "B", "C"], [Series("A", [null, 5, null]), Series("B", [-1, -2, -3])], "natural")',
    `c = LineChart([${Array.from({ length: 60 }, (_, i) => `"${i}"`)}], [Series("S", [${Array.from({ length: 60 }, (_, i) => Math.sin(i) * 0.004)}])], "step")`,
    'c = AreaChart(["A", "B"], [Series("A", [0.001, 0.002])], "natural", "x", "y", 9999)',
    'c = HorizontalBarChart(["A"], [])',
    'c = HorizontalBarChart(["Gain", "Loss"], [Series("Delta", [1250000, -830000])])',
    'c = HorizontalBarChart(["A", "B"], [Series("X", [3, -4]), Series("Y", [5, 6])], "stacked", "x", "y")',
    'c = RadarChart(["One"], [Series("A", [3])])',
    'c = RadarChart(["One", "Two"], [Series("A", [3, null])])',
    'c = RadarChart(["A", "B", "C"], [])',
    'c = PieChart([], [])',
    'c = PieChart(["A"], [])',
    'c = PieChart(["A"], [7], "donut")',
    'c = PieChart(["A", "B"], [0, 0])',
    'c = PieChart(["A", "B"], [-4, 6], "pie", "semiCircular")',
    `c = PieChart([${Array.from({ length: 12 }, (_, i) => `"Part ${i}"`)}], [${Array.from({ length: 12 }, (_, i) => i + 1)}])`,
    'c = RadialChart(["A", "B"], [0, 0])',
    'c = RadialChart(["A"], [5])',
    'c = SingleStackedBarChart(["A", "B"], [])',
    'c = SingleStackedBarChart(["A", "B", "C"], [1, 0, 100000])',
    'c = ScatterChart([])',
    'c = ScatterChart([ScatterSeries("Empty", [])])',
    'c = ScatterChart([ScatterSeries("One", [Point(5, 5)])])',
    'c = ScatterChart([ScatterSeries("", [Point(-5, 5, 0), Point(5, -5, 0)])], "x", "y")',
    'c = Table([])',
    'c = Table([Col("Empty", [])])',
    'c = Table([Col("A", [1, 2, 3]), Col("B", ["x"]), Col("C", null)])',
    'c = MetricIndicatorInline("12")',
    'c = MetricIndicatorWithStrikethrough("12", null, "10")',
  ];
  for (const line of cases) {
    const { tree } = render(`root = Stack([c])\n${line}\n`);
    if (tree) assertLabelsFit(tree);
    const svg = FakeFigma.findAll(tree, (n) => n.type === "SVG").map((n) => n.props.src).join("");
    assert.ok(!/NaN|Infinity|undefined/.test(svg), `bad number in SVG for: ${line}`);
  }
});

test("slices past the palette are summed into Other, and values past it never reuse a hue", () => {
  const { texts, svg } = draw(`root = Stack([c])
c = PieChart([${Array.from({ length: 12 }, (_, i) => `"Part ${i}"`)}], [${Array.from({ length: 12 }, () => 10)}])
`);
  assert.equal(count(svg, /<path /g), 8);
  assert.ok(texts.includes("Other") && texts.includes("50 (42%)"));
});

test("data from a Query in the tabular form (column names + rows) is drawn", () => {
  const { svg, texts } = draw(`root = Stack([c])
$rows = [["Mon", 100, 50], ["Tue", 200, 75]]
c = LineChart(["day", "views", "users"], $rows)
`);
  assert.equal(count(svg, /<path /g), 2);
  assert.ok(texts.includes("Mon") && texts.includes("views") && texts.includes("users"));
});

test("LinearScale gives round ticks and NumberFormat readable numbers", () => {
  assert.deepEqual(LinearScale.nice(0, 24300, 0, 100).ticks, [0, 5000, 10000, 15000, 20000, 25000]);
  assert.deepEqual(LinearScale.nice(-12, 82, 0, 100).ticks, [-20, 0, 20, 40, 60, 80, 100]);
  assert.deepEqual(LinearScale.nice(0, 0.3, 0, 100).ticks, [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(LinearScale.nice(5, 5, 0, 100).ticks.at(0), 0);
  assert.equal(LinearScale.nice(0, 10, 100, 0).position(5), 50);
  const full = NumberFormat.forMagnitude(9000);
  const compact = NumberFormat.forMagnitude(2500000);
  assert.deepEqual([full.format(1250), full.format(-0.125), full.format(3.14159)], ["1,250", "-0.125", "3.14"]);
  assert.deepEqual([compact.format(12500), compact.format(2500000), compact.format(40)], ["12.5K", "2.5M", "40"]);
});

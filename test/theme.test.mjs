// Design tokens: the same program draws differently under different tokens, every preset is a
// readable light theme, and the toolbar menu and the file-styles heuristic compute the right
// tokens. Uses dist/lib.mjs with a fake `figma`. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import "./fake-figma.js";

const { FakeFigma } = globalThis;
globalThis.figma = new FakeFigma();
const {
  Color, DEFAULT_TOKENS, FileTokenPicker, NodeMapper, RenderSession, THEME_OPTIONS, THEME_PRESETS,
  ThemeMenu, ThemeResolver, applyTokens, createDefaultRegistry,
} = await import("../dist/lib.mjs");

const registry = createDefaultRegistry();
const form = readFileSync(new URL("../server/recordings/form.openui", import.meta.url), "utf8");
const stats = readFileSync(new URL("../server/recordings/stats.openui", import.meta.url), "utf8");

/** Render `source` under `tokens`, the way the widget does at the start of a render. */
function render(source, tokens) {
  applyTokens(tokens);
  const session = new RenderSession({
    library: registry.library, source, isStreaming: false, state: {}, onStateUpdate() {}, onAction() {},
  });
  return new NodeMapper(registry, session).render(session.root);
}
const all = (tree, predicate) => FakeFigma.findAll(tree, predicate);
const button = (tree) => FakeFigma.button(tree, "Request invite");
const card = (tree) => all(tree, (n) => n.type === "AutoLayout" && n.props.effect && n.props.stroke)[0];

test("the default tokens are the first preset and give the default look", () => {
  assert.deepEqual(DEFAULT_TOKENS, THEME_PRESETS[0].tokens);
  const tree = render(form, undefined);
  assert.equal(button(tree).props.fill, DEFAULT_TOKENS.accent);
  assert.ok(all(tree, (n) => n.type === "Text").every((n) => n.props.fontFamily === "Inter"));
});

test("tokens change the produced node tree: accent, corners, density and font", () => {
  const base = render(form, DEFAULT_TOKENS);
  const tokens = { accent: "#2F7D5B", neutral: "#78716C", radius: "sharp", density: "compact", font: "Lora" };
  const themed = render(form, tokens);

  assert.deepEqual(FakeFigma.texts(themed), FakeFigma.texts(base), "the content is the same");
  assert.equal(button(base).props.fill, "#5B5BD6");
  assert.equal(button(themed).props.fill, "#2F7D5B");
  assert.ok(button(themed).props.cornerRadius < button(base).props.cornerRadius, "sharp corners");
  assert.ok(card(themed).props.cornerRadius < card(base).props.cornerRadius);
  assert.ok(card(themed).props.padding < card(base).props.padding, "compact padding");
  assert.ok(themed.props.spacing < base.props.spacing, "compact gaps");
  assert.ok(button(themed).props.padding.vertical < button(base).props.padding.vertical);
  for (const node of all(themed, (n) => n.type === "Text" || n.type === "Input")) {
    assert.equal(node.props.fontFamily, "Lora", `font on "${node.children?.join("")}"`);
  }
  const [input] = all(themed, (n) => n.type === "Input");
  assert.notEqual(input.props.inputFrameProps.stroke, all(base, (n) => n.type === "Input")[0].props.inputFrameProps.stroke, "the neutral tints the borders");

  // Tokens are per render: going back gives the first tree again.
  assert.deepEqual(JSON.stringify(render(form, DEFAULT_TOKENS)), JSON.stringify(base));
});

test("charts draw with a categorical palette derived from the accent", () => {
  const palette = (accent) => new ThemeResolver().resolve({ accent }).chartPalette;
  for (const { option } of THEME_OPTIONS.accents) {
    const colors = palette(option);
    assert.equal(colors.length, 8);
    assert.equal(colors[0], option, "the accent is the first series");
    assert.equal(new Set(colors).size, 8, "no colour repeats");
  }
  assert.notDeepEqual(palette("#2563EB"), palette("#CC4210"));

  const svg = (tokens) => all(render(stats, tokens), (n) => n.type === "SVG").map((n) => n.props.src).join("");
  assert.ok(svg({ accent: "#2F7D5B" }).includes("#2F7D5B"));
  assert.ok(!svg({ accent: "#2563EB" }).includes("#2F7D5B"));
});

test("every preset and every toolbar choice is a light theme with readable text", () => {
  const resolver = new ThemeResolver();
  const { accents, neutrals } = THEME_OPTIONS;
  const combos = [
    ...THEME_PRESETS.map((preset) => preset.tokens),
    ...accents.flatMap((accent) => neutrals.map((neutral) => ({ accent: accent.option, neutral: neutral.option }))),
  ];
  assert.ok(THEME_PRESETS.length >= 4 && THEME_PRESETS.length <= 5);
  for (const tokens of combos) {
    const theme = resolver.resolve(tokens);
    const name = JSON.stringify(tokens);
    for (const background of [theme.canvas, theme.surface, theme.sunk, theme.subtle]) {
      assert.ok(Color.luminance(background) > 0.8, `${name}: ${background} is a light background`);
      assert.ok(Color.contrast(theme.text, background) >= 7, `${name}: text on ${background}`);
      assert.ok(Color.contrast(theme.muted, background) >= 4.5, `${name}: muted text on ${background}`);
    }
    assert.ok(Color.contrast(theme.accentText, theme.surface) >= 4.5, `${name}: accent text`);
    assert.ok(Color.contrast(theme.accentText, theme.accentSoft) >= 4.5, `${name}: accent text on its tint`);
    assert.ok(Color.contrast(theme.onAccent, theme.accent) >= 4.5, `${name}: label on a primary button`);
    assert.ok(Color.contrast(theme.danger, theme.surface) >= 4.5, `${name}: error text`);
  }
});

test("an accent too light for white labels gets dark ones, and bad tokens fall back to defaults", () => {
  const theme = new ThemeResolver().resolve({ accent: "#FFD60A" });
  assert.ok(Color.contrast(theme.onAccent, theme.accent) >= 4.5);
  assert.ok(Color.contrast(theme.accentText, theme.surface) >= 4.5);
  assert.deepEqual(
    ThemeResolver.sanitize({ accent: "red", neutral: 7, radius: "blobby", density: "", font: null }),
    DEFAULT_TOKENS,
  );
});

test("the toolbar menu shows the current tokens and computes the tokens after a change", () => {
  const menu = new ThemeMenu();
  const item = (tokens, name) => menu.items(tokens).find((entry) => entry.propertyName === name);
  assert.deepEqual(
    menu.items(DEFAULT_TOKENS).map((entry) => entry.propertyName ?? entry.itemType),
    ["preset", "accent", "neutral", "radius", "density", "font", "separator", "fileStyles"],
  );
  assert.equal(item(DEFAULT_TOKENS, "preset").selectedOption, "studio");
  assert.equal(item(DEFAULT_TOKENS, "accent").itemType, "color-selector");

  const forest = menu.change(DEFAULT_TOKENS, { propertyName: "preset", propertyValue: "forest" });
  assert.deepEqual(forest, THEME_PRESETS.find((preset) => preset.id === "forest").tokens);

  const round = menu.change(forest, { propertyName: "radius", propertyValue: "round" });
  assert.deepEqual(round, { ...forest, radius: "round" });
  assert.equal(item(round, "preset").selectedOption, "custom", "an edited preset is Custom");
  assert.ok(item(round, "preset").options.some((option) => option.option === "custom"));
  assert.ok(!item(forest, "preset").options.some((option) => option.option === "custom"));

  assert.equal(menu.change(round, { propertyName: "density", propertyValue: "compact" }).density, "compact");
  assert.equal(menu.change(round, { propertyName: "font", propertyValue: "Manrope" }).font, "Manrope");
  assert.equal(menu.change(round, { propertyName: "accent", propertyValue: "#2563EB" }).accent, "#2563EB");
  assert.deepEqual(menu.change(round, { propertyName: "radius", propertyValue: "blobby" }), round);
  assert.deepEqual(menu.change(round, { propertyName: "fileStyles" }), round, "an action changes no token");

  // A value taken from the file is not in the lists: it is added, so the selection stays valid.
  const fromFile = { ...DEFAULT_TOKENS, accent: "#0055FF", neutral: "#6F6F6F", font: "DM Sans" };
  for (const name of ["accent", "neutral", "font"]) {
    const entry = item(fromFile, name);
    assert.ok(entry.options.some((option) => option.option === entry.selectedOption), name);
  }
});

test("the file-styles heuristic picks an accent, a neutral and a font from fake styles", () => {
  const picker = new FileTokenPicker();
  const picked = picker.pick({
    colors: [
      { name: "Surface/Background", hex: "#FFFFFF" },
      { name: "Text/Primary", hex: "#111827" },
      { name: "Brand/Primary 50", hex: "#EEF4FF" },
      { name: "Brand/Primary 500", hex: "#0055FF" },
      { name: "Status/Error", hex: "#E5484D" },
      { name: "Neutral/500", hex: "#6B7280" },
    ],
    fonts: [
      { name: "Display/XL", family: "Playfair Display" },
      { name: "Body/Regular", family: "DM Sans" },
      { name: "Body/Small", family: "DM Sans" },
    ],
  });
  assert.deepEqual(picked.tokens, { accent: "#0055FF", neutral: "#6B7280", font: "DM Sans" });
  assert.match(picked.summary, /Brand\/Primary 500/);

  // No helpful names: the most vivid colour is the accent and a grey is the neutral.
  const unnamed = picker.pick({
    colors: [{ name: "A", hex: "#F8FAFC" }, { name: "B", hex: "#8A8F98" }, { name: "C", hex: "#E11D74" }],
    fonts: [{ name: "Heading", family: "My Local Font" }],
  });
  assert.deepEqual(unnamed.tokens, { accent: "#E11D74", neutral: "#8A8F98" }, "a font the widget cannot draw is not taken");

  assert.equal(picker.pick({ colors: [], fonts: [] }), null, "a file with no styles gives nothing");
  assert.equal(picker.pick({ colors: [{ name: "White", hex: "#FFFFFF" }], fonts: [] }), null);
});

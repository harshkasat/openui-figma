// OpenUI 1.0 conformance, level 1 (program and validation cases), against the lang-core version
// this renderer ships. Ported from the reference runner in github.com/thesysdev/openui (MIT):
// packages/lang-core/src/__tests__/conformance.test.ts, with vitest swapped for node:test.
// Fixtures: ./fixtures (a copy of spec/fixtures/1.0 from the same repository).
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import * as z from "zod/v4";
import {
  createLibrary,
  createParser,
  createStore,
  createStreamingParser,
  defineComponent,
  evaluate,
  evaluateRoot,
  jsonToOpenUI,
  markReactive,
  mergeStatements,
  parseStructuredRules,
  validate
} from "@openuidev/lang-core";
const FIXTURES_DIR = path.resolve(
  process.env.OPENUI_FIXTURES ?? new URL("./fixtures", import.meta.url).pathname
);
const read = (...p) => fs.readFileSync(path.join(FIXTURES_DIR, ...p), "utf8");
const dirs = (...p) => fs.readdirSync(path.join(FIXTURES_DIR, ...p), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const spec = JSON.parse(read("library.json"));
const schema = spec.schema;
const FUNCTIONS = {
  Upper: ({ text }) => String(text ?? "").toUpperCase()
};
const library = {
  ...createLibrary({
    components: Object.entries(spec.components).map(([name, { signature, description }]) => {
      const bindable = new Set([...signature.matchAll(/(\w+)\??: \$binding</g)].map((m) => m[1]));
      const props = Object.keys(spec.schema.$defs[name].properties ?? {}).map((key) => {
        const s = z.any();
        if (bindable.has(key)) markReactive(s);
        return [key, s];
      });
      return defineComponent({
        name,
        description,
        props: z.object(Object.fromEntries(props)),
        component: null
      });
    }),
    root: spec.root
  }),
  toJSONSchema: () => schema
};
const functions = Object.fromEntries(
  Object.entries(spec.schema.functions ?? {}).map(([name, f]) => [
    name,
    { ...f, fn: FUNCTIONS[name] }
  ])
);
const actionParams = Object.fromEntries(
  Object.entries(schema.actions ?? {}).map(([name, a]) => [
    name,
    Object.keys(a.params.properties ?? {})
  ])
);
const json = (v) => v === void 0 ? v : JSON.parse(JSON.stringify(v));
const same = (a, b) => isDeepStrictEqual(json(a), json(b));
function summarizeAction(s, ev) {
  switch (s.type) {
    case "continue_conversation":
      return {
        action: "ToAssistant",
        args: s.context == null ? [s.message] : [s.message, s.context]
      };
    case "open_url":
      return { action: "OpenUrl", args: [s.url] };
    case "set":
      return { action: "Set", args: [s.target, ev(s.valueAST) ?? null] };
    case "reset":
      return { action: "Reset", args: s.targets };
    case "run":
      return { action: "Run", args: [s.statementId] };
    default: {
      const params = s.params ?? {};
      const keys = actionParams[s.name] ?? Object.keys(params);
      return { action: s.name, args: keys.map((k) => summarize(params[k], ev)) };
    }
  }
}
function summarize(v, ev) {
  if (v == null || typeof v !== "object") return v ?? null;
  if (Array.isArray(v)) return v.map((x) => summarize(x, ev));
  const o = v;
  if (o.type === "element") {
    const props = Object.entries(o.props).map(([k, pv]) => [k, summarize(pv, ev)]).filter(([, s]) => s !== null);
    return { type: o.typeName, props: Object.fromEntries(props) };
  }
  if (Array.isArray(o.steps))
    return { actions: o.steps.map((s) => summarizeAction(s, ev)) };
  if (o.__reactive === "assign") return { $binding: o.target };
  return Object.fromEntries(Object.entries(o).map(([k, pv]) => [k, summarize(pv, ev)]));
}
function evaluateResult(result) {
  const store = createStore();
  store.initialize(result.stateDeclarations ?? {}, {});
  const ctx = {
    getState: (name) => store.get(name) ?? null,
    resolveRef: (name) => {
      const q = result.queryStatements.find((s) => s.statementId === name);
      if (q) return q.defaultsAST ? evaluate(q.defaultsAST, ctx) : null;
      const m = result.mutationStatements.some((s) => s.statementId === name);
      return m ? { status: "idle", data: null, error: null } : null;
    },
    functions,
    actions: schema.actions
  };
  const runtimeErrors = [];
  const tree = evaluateRoot(result, { ctx, library, store, errors: runtimeErrors });
  const errorObjects = [
    ...result.meta.errors.map((e) => ({ source: "parser", ...e, path: e.path || void 0 })),
    ...runtimeErrors
  ];
  return {
    tree,
    root: summarize(tree, (ast) => evaluate(ast, ctx)),
    errors: errorObjects.map(({ code, statementId }) => ({ code, statementId })),
    errorObjects,
    unresolved: result.meta.unresolved,
    orphans: result.meta.orphaned,
    incomplete: result.meta.incomplete,
    state: json(result.stateDeclarations ?? {})
  };
}
function claims(expected, actual) {
  const pool = [...actual];
  return [...expected].sort((a, b) => Object.keys(b).length - Object.keys(a).length).every((e) => {
    const i = pool.findIndex((a) => Object.entries(e).every(([k, v]) => same(v, a[k] ?? null)));
    return i !== -1 && pool.splice(i, 1).length === 1;
  });
}
const asSet = (xs) => Array.isArray(xs) ? [...new Set(xs)].sort() : xs;
const COMPARE = {
  root: same,
  errors: (w, g) => w.length === g.length && claims(w, g),
  unresolved: (w, g) => same(asSet(w), asSet(g)),
  orphans: (w, g) => same(asSet(w), asSet(g)),
  incomplete: same,
  state: same,
  statements: same,
  errorObjects: (w, g) => claims(w, g)
};
const OPTIONAL = ["state", "statements", "errorObjects"];
function check(id, expected, result, statements) {
  const actual = { ...evaluateResult(result), statements };
  const diffs = Object.entries(COMPARE).filter(([k, ok]) => (k in expected || !OPTIONAL.includes(k)) && !ok(expected[k], actual[k])).map(
    ([k]) => `${k}: expected ${JSON.stringify(expected[k])}, got ${JSON.stringify(actual[k])}`
  );
  if (id.includes("-roundtrip-") && actual.tree) {
    const text = jsonToOpenUI(actual.tree, library);
    const again = evaluateResult(parse(text)).root;
    if (!same(again, expected.root))
      diffs.push(`roundtrip: ${JSON.stringify(text)} parses to ${JSON.stringify(again)}`);
  }
  return diffs;
}
const parse = (text) => createParser(schema, spec.root).parse(text);
function runProgram(id, files) {
  const expected = JSON.parse(files["expected.json"]);
  if (files["chunks.json"]) {
    const chunks = JSON.parse(files["chunks.json"]);
    const parser = createStreamingParser(schema, spec.root);
    chunks.forEach((chunk, i) => parser.push(chunk, i === chunks.length - 1));
    return [
      ...check(id, expected, parser.getResult(true)).map((d) => `streamed ${d}`),
      ...check(id, expected, parse(chunks.join(""))).map((d) => `batch ${d}`)
    ];
  }
  const patch = files["patch.oui"];
  if (patch === void 0) return check(id, expected, parse(files["input.oui"]));
  const merged = mergeStatements(files["input.oui"], patch);
  const statements = merged.split("\n").flatMap((l) => /^(\$?\w+)\s*=(?!=)/.exec(l)?.[1] ?? []);
  return check(id, expected, parse(merged), statements);
}
function runValidation(files) {
  const { cases } = JSON.parse(files["validation.json"]);
  return cases.flatMap(({ rules, value, valid }, i) => {
    const error = validate(value, parseStructuredRules(rules));
    if (error === void 0 === valid) return [];
    return [
      `case ${i} ${JSON.stringify(rules)} ${JSON.stringify(value)}: got ${JSON.stringify(error)}`
    ];
  });
}
const results = {};
describe("OpenUI conformance fixtures", () => {
  for (const area of dirs()) {
    for (const name of dirs(area)) {
      const id = `${area}/${name}`;
      it(id, () => {
        const files = Object.fromEntries(
          fs.readdirSync(path.join(FIXTURES_DIR, id)).map((f) => [f, read(id, f)])
        );
        const diffs = files["validation.json"] ? runValidation(files) : runProgram(id, files);
        results[id] = diffs.length ? { status: "fail", diffs } : { status: "pass" };
        if (diffs.length) assert.fail(`${id}
  ${diffs.join("\n  ")}`);
      });
    }
  }
  after(() => {
    const passed = Object.values(results).filter((r) => r.status === "pass").length;
    console.log(`OpenUI conformance, program + validation cases: ${passed} of ${Object.keys(results).length} pass`);
    const report = process.env.OPENUI_CONFORMANCE_REPORT;
    if (report) fs.writeFileSync(report, JSON.stringify(results, null, 2) + "\n");
  });
});

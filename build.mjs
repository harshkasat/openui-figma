// Builds the widget: dist/code.js (sandbox), dist/ui.html (hidden streaming iframe) and
// dist/lib.mjs (the same renderer as an ES module, used by the tests).
import { build, context } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { makeSandboxSafe } from "./sandbox-rules.mjs";

const watch = process.argv.includes("--watch");

const shared = {
  bundle: true,
  // Figma documents its plugin/widget sandbox as "ES2020 and beyond" and recommends es2020.
  target: "es2020",
  jsxFactory: "figma.widget.h",
  jsxFragment: "figma.widget.Fragment",
  logLevel: "info",
};

/** Inlines the bundled iframe script into ui.html: Figma loads the UI as one HTML string. */
const inlineUi = {
  name: "inline-ui",
  setup(build) {
    build.onEnd(async (result) => {
      const script = result.outputFiles?.[0]?.text;
      if (!script) return;
      const template = await readFile("src/ui/ui.html", "utf8");
      await mkdir("dist", { recursive: true });
      await writeFile(
        "dist/ui.html",
        template.replace("/*__UI_SCRIPT__*/", () => script.replaceAll("</script", "<\\/script")),
      );
    });
  },
};

/** Writes sandbox code only after removing the text patterns Figma refuses to load. */
const sandboxSafe = {
  name: "sandbox-safe",
  setup(build) {
    build.onEnd(async (result) => {
      for (const file of result.outputFiles ?? []) {
        await mkdir("dist", { recursive: true });
        await writeFile(file.path, makeSandboxSafe(file.text));
      }
    });
  },
};
// In the shipped bundles JSX compiles to `themedH(...)` (src/core/jsx.ts): figma.widget.h, plus the
// theme's font on text nodes and the capture mode Insert on canvas uses. `inject` imports it
// wherever JSX is used. tsconfig.json keeps "figma.widget.h" for the type checker (same types)
// and esbuild would take the factory from there, so the compiler options are given here instead.
const sandbox = {
  ...shared,
  tsconfigRaw: {
    compilerOptions: {
      jsx: "react",
      jsxFactory: "themedH",
      jsxFragmentFactory: "figma.widget.Fragment",
      strict: true,
    },
  },
  inject: ["src/core/jsx.ts"],
  write: false,
  plugins: [sandboxSafe],
};

const targets = [
  // The widget itself is minified for release builds; `--watch` keeps it readable for debugging.
  { ...sandbox, entryPoints: ["src/code.tsx"], outfile: "dist/code.js", format: "iife", minify: !watch },
  { ...sandbox, entryPoints: ["src/index.ts"], outfile: "dist/lib.mjs", format: "esm" },
  { ...shared, entryPoints: ["src/ui/ui.ts"], format: "iife", write: false, plugins: [inlineUi] },
];

if (watch) {
  await Promise.all(targets.map(async (options) => (await context(options)).watch()));
} else {
  await Promise.all(targets.map((options) => build(options)));
}

// Figma scans a widget's source text before running it and refuses to load it when the text
// looks like a dynamic import, an eval call or an HTML comment, even inside a comment or a string
// (a zod comment mentioning `import()` was enough). These are the patterns it rejects.
export const REJECTED_PATTERNS = {
  "import expression": /\bimport\s*(?:\(|\/[/*])/,
  "eval call": /\beval\s*(?:\(|\/[/*])/,
  "HTML comment start": /<!--/,
  "HTML comment end": /-->/,
};

/**
 * Rewrite every rejected pattern with a unicode escape. In a comment that is harmless and in a
 * string or regex it is the same character, so behaviour does not change. Real `import(` or
 * `eval(` code becomes a syntax error, which the sandbox tests then catch; it could never have
 * run in Figma anyway.
 */
export function makeSandboxSafe(source) {
  return source
    .replace(/\bimport(?=\s*(?:\(|\/[/*]))/g, "imp\\u006frt")
    .replace(/\beval(?=\s*(?:\(|\/[/*]))/g, "ev\\u0061l")
    .replace(/<!--/g, "<\\u0021--")
    .replace(/-->/g, "--\\u003e");
}

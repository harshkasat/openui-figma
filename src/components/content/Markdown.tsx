import { theme } from "../theme";

const { AutoLayout, Rectangle, Span, Text } = figma.widget;

/** A run of text with one style. */
export interface Inline {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  code?: boolean;
  href?: string;
}

export type Block =
  | { kind: "heading"; level: number; inlines: Inline[] }
  | { kind: "paragraph"; inlines: Inline[] }
  | { kind: "item"; marker: string; depth: number; inlines: Inline[] }
  | { kind: "quote"; inlines: Inline[] }
  | { kind: "code"; language: string; code: string }
  | { kind: "rule" };

export interface TextStyle {
  fontSize: number;
  fontWeight: 400 | 600 | 700;
  fill: string;
}

// **bold** | *italic* | ~~strike~~ | `code` | [label](url) | bare url
const INLINE =
  /\*\*(.+?)\*\*|\*(\S(?:.*?\S)?)\*|~~(.+?)~~|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>)\]]+)/g;

/**
 * The markdown subset models write in chat answers: headings, paragraphs, lists, quotes, fenced
 * code, rules, and inline bold / italic / strike / code / links. Unclosed markers (text still
 * streaming) stay literal; an unclosed code fence runs to the end.
 *
 * ponytail: no tables, images or `_underscore_` emphasis; add them here if answers need them.
 */
export class MarkdownParser {
  parse(source: string): Block[] {
    const blocks: Block[] = [];
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    let paragraph: string[] = [];
    const flush = () => {
      if (paragraph.length) blocks.push({ kind: "paragraph", inlines: this.inline(paragraph.join(" ")) });
      paragraph = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = /^\s*```\s*(\S*)/.exec(line);
      if (fence) {
        flush();
        const code: string[] = [];
        while (++i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i]);
        blocks.push({ kind: "code", language: fence[1], code: code.join("\n") });
        continue;
      }
      const heading = /^\s{0,3}(#{1,6})\s+(.*)$/.exec(line);
      const item = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
      const quote = /^\s*>\s?(.*)$/.exec(line);
      if (!line.trim()) {
        flush();
      } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
        flush();
        blocks.push({ kind: "rule" });
      } else if (heading) {
        flush();
        blocks.push({ kind: "heading", level: heading[1].length, inlines: this.inline(heading[2]) });
      } else if (item) {
        flush();
        blocks.push({
          kind: "item",
          marker: /\d/.test(item[2]) ? item[2].replace(")", ".") : "•",
          depth: Math.floor(item[1].length / 2),
          inlines: this.inline(item[3]),
        });
      } else if (quote) {
        flush();
        blocks.push({ kind: "quote", inlines: this.inline(quote[1]) });
      } else {
        paragraph.push(line.trim());
      }
    }
    flush();
    return blocks;
  }

  /** Splits one line into styled runs; nested markers inherit the outer style. */
  inline(text: string, style: Omit<Inline, "text"> = {}): Inline[] {
    const runs: Inline[] = [];
    const pattern = new RegExp(INLINE.source, "g");
    let last = 0;
    for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      if (match.index > last) runs.push({ ...style, text: text.slice(last, match.index) });
      if (match[1] != null) runs.push(...this.inline(match[1], { ...style, bold: true }));
      else if (match[2] != null) runs.push(...this.inline(match[2], { ...style, italic: true }));
      else if (match[3] != null) runs.push(...this.inline(match[3], { ...style, strike: true }));
      else if (match[4] != null) runs.push({ ...style, code: true, text: match[4] });
      else if (match[5] != null) runs.push(...this.inline(match[5], { ...style, href: safeHref(match[6]) }));
      else runs.push({ ...style, href: match[7], text: match[7] });
      last = pattern.lastIndex;
    }
    if (last < text.length) runs.push({ ...style, text: text.slice(last) });
    return runs;
  }
}

/** Only web and mail links become clickable. */
function safeHref(url: string): string | undefined {
  return /^(https?:\/\/|mailto:)/i.test(url) ? url : undefined;
}

const MONO = "Roboto Mono";
const HEADING_SIZES = [20, 18, 16, 15, 14, 14];
const parser = new MarkdownParser();

function span(run: Inline) {
  if (!(run.bold || run.italic || run.strike || run.code || run.href)) return run.text;
  const style: WidgetJSX.SpanProps = {};
  if (run.bold) style.fontWeight = 700;
  if (run.italic) style.italic = true;
  if (run.strike) style.textDecoration = "strikethrough";
  if (run.code) style.fontFamily = MONO;
  if (run.href) {
    style.href = run.href;
    style.fill = theme.accent;
    style.textDecoration = "underline";
  }
  return <Span {...style}>{run.text}</Span>;
}

/** A fenced or standalone block of code. */
export function codeView(code: string, language: string, key?: number) {
  return (
    <AutoLayout
      key={key}
      direction="vertical"
      spacing={6}
      padding={10}
      cornerRadius={theme.radius}
      fill={theme.subtle}
      width="fill-parent"
    >
      {language ? (
        <Text fontSize={10} fontWeight={600} fill={theme.muted} textCase="upper">
          {language}
        </Text>
      ) : null}
      <Text fontFamily={MONO} fontSize={12} lineHeight={18} fill={theme.text} width="fill-parent">
        {code}
      </Text>
    </AutoLayout>
  );
}

function blockView(block: Block, style: TextStyle, key: number) {
  switch (block.kind) {
    case "code":
      return codeView(block.code, block.language, key);
    case "rule":
      return <Rectangle key={key} width="fill-parent" height={1} fill={theme.border} />;
    case "heading":
      return (
        <Text key={key} fontSize={HEADING_SIZES[block.level - 1]} fontWeight={700} fill={theme.text} width="fill-parent">
          {block.inlines.map(span)}
        </Text>
      );
    case "item":
      return (
        <AutoLayout key={key} spacing={6} padding={{ left: block.depth * 14 }} width="fill-parent">
          <Text {...style} fill={theme.muted} width={18} horizontalAlignText="right">
            {block.marker}
          </Text>
          <Text {...style} width="fill-parent">
            {block.inlines.map(span)}
          </Text>
        </AutoLayout>
      );
    case "quote":
      return (
        <AutoLayout key={key} spacing={8} width="fill-parent">
          <Rectangle width={3} height="fill-parent" cornerRadius={2} fill={theme.border} />
          <Text {...style} italic fill={theme.muted} width="fill-parent">
            {block.inlines.map(span)}
          </Text>
        </AutoLayout>
      );
    default:
      return (
        <Text key={key} {...style} width="fill-parent">
          {block.inlines.map(span)}
        </Text>
      );
  }
}

/** Draws markdown text in the given base style. Nothing for empty text. */
export function markdownView(source: string, style: TextStyle) {
  const blocks = parser.parse(source);
  if (blocks.length === 0) return null;
  return (
    <AutoLayout direction="vertical" spacing={6} width="fill-parent">
      {blocks.map((block, index) => blockView(block, style, index))}
    </AutoLayout>
  );
}

# Content components

The non-interactive layout and content components of OpenUI's standard library
(`openuiLibrary` / `openuiChatLibrary` in `@openuidev/react-ui`, `packages/react-ui/src/genui-lib`,
read at commit `d347e54`). Names, prop names, prop order and prop types follow the standard Zod
schemas, because OpenUI Lang arguments are positional.

```ts
import { contentComponents } from "./components/content";
createDefaultRegistry().register(...contentComponents);
```

Run the tests: `node --test test/content.test.mjs` (builds its own bundle; does not need `dist/`).

## Ported (in `contentComponents`)

| Component | Signature (standard library) | File | Gap against the standard library |
| --- | --- | --- | --- |
| `CardHeader` | `(title?, subtitle?)` | Typography | none |
| `InlineHeader` | `(heading, description?)` | Typography | none |
| `TextContent` | `(text, size?)` | Typography | markdown subset, see below; no `[n]` source citations |
| `MarkDownRenderer` | `(textMarkdown, variant?)` | Typography | markdown subset |
| `CodeBlock` | `(language, codeString)` | Typography | no syntax colouring, no copy button |
| `Separator` | `(orientation?, decorative?)` | Typography | `decorative` has no meaning in a widget |
| `BoldText` | `(variant, value, subtext?, subtextVariant, size)` | Typography | `variant: "number"` has no tabular figures |
| `Callout` | `(variant, title, description, visible?)` | Callout | no 3 s auto-dismiss (no timers in render): a click sets a bound `$visible` to false. `error` is drawn red (standard draws it as warning) |
| `TextCallout` | `(variant?, title?, description?)` | Callout | none |
| `Image` | `(alt, src?)` | Media | fixed height 180, cropped to fill |
| `ImageBlock` | `(src, alt?)` | Media | fixed height 200; no loading state |
| `ImageGallery` | `(images: {src, alt?, details?}[])` | Media | two per row, no modal preview |
| `ImageText` | `(src, alt?, title, subtitle?, bold, layout, imageSize?)` | Media | none |
| `ImageTextLarge` | `(src, alt?, title, subtitle?, bold)` | Media | none |
| `Icon` | `(name, category?)` | Icon | 55 built-in lucide-style icons (`IconCatalog.ts`); other names fall back to the category icon, then a dot |
| `IconText` | `(icon, iconVariant, iconSize, title, subtitle?, bold, layout)` | Icon | none |
| `IconButton` | `(name, icon, action?, variant?, size?, shape?)` | Icon | not disabled while streaming (same as base `Button`) |
| `Tag` | `(text, icon?, size?, variant?)` | Icon | none |
| `TagBlock` | `(tags, size?)` | Icon | none |
| `Steps`, `StepsItem` | `(items)`, `(title, details)` | Lists | `details` is markdown text only |
| `ListBlock`, `ListItem` | `(items, variant?, size?)`, `(title, subtitle?, image?, actionLabel?, action?)` | Lists | none |
| `EntityList` | `(rows, size, header?, footer?)` | Lists | the schema's `refine` (no header/footer when small) is not declared; the renderer just ignores them when small |
| `Buttons` | `(buttons, direction?)` | Lists | none |
| `FollowUpBlock`, `FollowUpItem` (chat library only) | `(items)`, `(text)` | Lists | none; a click sends the text to the assistant |
| `SectionBlock`, `SectionItem` (chat library only) | `(sections, isFoldable?)`, `(value, trigger, content)` | Lists | always open: folding needs UI state (core slice). `content` is `any[]`, not the typed union |

Exported but **not** in `contentComponents`: `StandardText`, the standard `Text(variant, value,
subtext?, subtextVariant, size)`. When this slice was written the base registered its own
`Text(text, variant)`, which this one would have replaced. The base `Text` has since been removed,
so `StandardText` can be registered once someone has checked that no recording still uses the old
signature; it shares `BoldText`'s renderer but has no test of its own.

The default registry registers this slice after the base components, so this folder's
`CardHeader`, `TextContent`, `Callout` and `Separator` replace the base files of the same name,
and then re-registers the base `Buttons`, `FollowUpBlock` and `FollowUpItem` over the ones here.

Actions (`ListItem`, `IconButton`, `FollowUpItem`) go through `ui.triggerAction(label, action)`
exactly like `Button.tsx`.

### Markdown subset (`Markdown.tsx`)

Headings, paragraphs, bullet and numbered lists (nested by indent), block quotes, fenced code,
rules; inline `**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `[label](url)` and bare URLs (as
real links through `Span href`; only `http(s):` and `mailto:`). Not covered: tables, images,
`_underscore_` emphasis. Unclosed markers stay literal while text streams.

### Images

Widgets show images only through the `Image` primitive (or an image paint) with a URL or data URI,
and need a fixed width and height, so pictures are cropped to fill a fixed box. A source is passed
to `Image` only when it is a whole `http(s)` URL or a `data:image/...;base64` URI; otherwise a
placeholder with the alt text is drawn. Not verified in the Figma app: `manifest.json` has
`networkAccess.allowedDomains: ["none"]`; Figma's docs apply that list to `createImageAsync`, so
remote image hosts very likely have to be added there (for example `https://picsum.photos`) before
remote images load. Data URIs need no network.

## Not reached (in this slice, not ported)

`SnippetCardBlock` / `SnippetCardItem`, `ContextCardBlock` / `ContextCardItem`,
`CompositeCardBlock` / `CompositeCardItem`, `VisualCardBlock` / `VisualCardItem`,
`OverviewCardBlock` / `OverviewCardItem` (KPI cards; could also be the charts slice).

## Standard library: every component and its slice

`openuiLibrary` (root `Stack`):

| Component | Purpose | Slice |
| --- | --- | --- |
| `Stack` | Flex container (direction, gap, align, justify, wrap) | base (differs, see report) |
| `Card` | Styled container with flex props | base (differs) |
| `CardHeader` | Title and subtitle | content: done |
| `TextContent` | Markdown text block with size | content: done |
| `MarkDownRenderer` | Markdown with container variant | content: done |
| `Callout` | Banner with reactive `visible` | content: done |
| `TextCallout` | Tinted text callout | content: done |
| `Image` | Image with alt | content: done |
| `ImageBlock` | Image block | content: done |
| `ImageGallery` | Grid of images | content: done |
| `CodeBlock` | Code block | content: done |
| `InlineHeader` | Compact heading + description | content: done |
| `Separator` | Divider | content: done |
| `Steps`, `StepsItem` | Numbered step guide | content: done |
| `TagBlock`, `Tag` | Tags / badges | content: done |
| `Icon` | Lucide icon by name | content: done |
| `EntityList` | Two-column key/value rows | content: done |
| `ListBlock`, `ListItem` | Numbered or image list, optional action | content: done |
| `Buttons` | Row/column of `Button` | content: done |
| `IconButton` | Icon-only button with action | content: done |
| `BoldText` | Bold value line with subtext | content: done |
| `IconText` | Icon badge + title/subtitle | content: done |
| `ImageText` | Thumbnail + title/subtitle | content: done |
| `ImageTextLarge` | Banner image + title/subtitle | content: done |
| `Text` | Plain value line with subtext | content: `StandardText`, exported but unregistered and untested |
| `SnippetCardBlock`, `SnippetCardItem` | Grid of label/value cards | content: not reached |
| `ContextCardBlock`, `ContextCardItem` | Grid of tinted summary cards | content: not reached |
| `CompositeCardBlock`, `CompositeCardItem` | Grid of rich cards (header, body, footer) | content: not reached |
| `VisualCardBlock`, `VisualCardItem` | Grid of photo-first cards | content: not reached |
| `OverviewCardBlock`, `OverviewCardItem` | Grid of KPI cards | unassigned (content or charts) |
| `MetricIndicatorInline`, `MetricIndicatorWithStrikethrough` | Metric value with trend | charts (stat tiles) |
| `Button` | Button with action | base (differs) |
| `Table`, `Col` | Column-oriented table | charts |
| `EditableTable` | Table with inline editing | charts / core (holds input state) |
| `BarChart`, `LineChart`, `AreaChart`, `RadarChart`, `HorizontalBarChart`, `Series` | 2D charts | charts |
| `PieChart`, `RadialChart`, `SingleStackedBarChart`, `Slice` | 1D charts | charts |
| `ScatterChart`, `ScatterSeries`, `Point` | Scatter chart | charts |
| `Form`, `FormControl`, `Label` | Form, field wrapper, field label | core |
| `Input`, `TextArea` | Text fields | core |
| `Select`, `SelectItem` | Dropdown | core |
| `DatePicker` | Date field | core |
| `Slider` | Range field | core |
| `CheckBoxGroup`, `CheckBoxItem` | Checkboxes | core |
| `RadioGroup`, `RadioItem` | Radio buttons | core |
| `SwitchGroup`, `SwitchItem` | Switches | core |
| `Chips`, `ChipItem` | Selectable pills | core |
| `OptionCards`, `OptionCard` | Selectable cards | core |
| `Tabs`, `TabItem` | Tabbed container | core |
| `Accordion`, `AccordionItem` | Collapsible sections | core |
| `Carousel` | Horizontal slides | core |
| `Modal` | Dialog bound to a `$boolean` | core |

Only in `openuiChatLibrary` (root `Card(children, sources?)`):

| Component | Purpose | Slice |
| --- | --- | --- |
| `FollowUpBlock`, `FollowUpItem` | Follow-up suggestions | content: done |
| `SectionBlock`, `SectionItem` | Foldable titled sections | content: done (always open) |

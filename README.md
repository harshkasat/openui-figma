# openui-figma

**Describe a screen, play with it, then insert it as editable layers in your design system.**

The first multiplayer [OpenUI](https://www.openui.com) renderer: it draws OpenUI Lang as a live,
interactive Figma / FigJam widget, so the whole team sees and clicks the same AI-built UI in one
file. A model (or the replay server) streams OpenUI Lang; the widget draws it line by line;
buttons, forms, tabs and `$variables` work for everyone because all state is Figma synced state.

## Watch it

![The film as a silent preview, at 1.5x speed](docs/preview.gif)

This preview is silent and sped up. The full 52-second film with voice-over is [docs/openui-figma-promo.mp4](docs/openui-figma-promo.mp4): open it and choose "View raw" to play or download it.

## Screenshots

From the real Figma desktop app.

| Insert on canvas | A live model answer |
| --- | --- |
| ![The widget beside the editable frame it inserted](docs/figma-insert-on-canvas.jpg) | ![A decision matrix the model built, after a typed follow-up](docs/figma-live-answer.jpg) |
| The widget (left) and the real, editable auto-layout frame it placed on the canvas (right). | The model built this board from a prompt, then added a fourth vendor from a typed follow-up. |

| The pricing demo on a FigJam board | Restyled from the toolbar |
| --- | --- |
| ![The pricing demo drawn by the widget](docs/figma-pricing-demo.jpg) | ![The same UI with a different accent, corners and font](docs/film-tokens.jpg) |
| A switch and a slider reprice three plans with no model call. | The same UI after changing the accent, corners and font (frame from the film). |

## For designers

- **It wears your design system.** Every component draws from five design tokens (accent,
  neutral, corners, density, font). Change them from the widget's toolbar and the UI on screen
  restyles at once, for everyone in the file. Five light presets are built in.
- **Use this file's styles.** One toolbar action reads the file's local paint styles, colour
  variables and text styles and takes the accent, neutral and font from them.
- **Insert on canvas.** One click places the UI next to the widget as real frames with auto
  layout, text layers and vector charts, in the current tokens and the current state (open tab,
  slider values, typed text, votes).
- **Remix.** Ask the model for another layout of the same content.
- **Handoff.** Copy the OpenUI Lang program on screen. The same program renders with OpenUI's
  React, Vue, Svelte, SwiftUI and Compose renderers.

### Design tokens and presets

Select the widget; Figma shows its toolbar (the property menu):

| Control | Choices |
| --- | --- |
| Theme | Studio (default), Mono, Bloom, Forest, Editorial. "Custom" appears once a token differs from every preset |
| Accent colour | Iris, Blue, Teal, Forest, Ember, Rose, Ink (plus the file's own, after "Use this file's styles") |
| Neutral tone | Slate, Gray, Stone, Sage: the hue that tints text, borders and backgrounds |
| Corners | Sharp, Soft, Round |
| Density | Comfortable, Compact |
| Font | Inter, IBM Plex Sans, Manrope, Poppins, Space Grotesk, Lora |

The tokens are one synced value (`tokens`). `ThemeResolver` (`src/theme/`) derives the whole
theme from them: the neutral ramp, an accent that stays readable as text and under a button
label (a light accent gets dark labels), radii, spacing, and the categorical chart palette, which
starts at the accent and steps around the hue wheel. The widget resolves them once at the start
of each render (`applyTokens`), and all 86 components read the result from
`src/components/theme.ts`, so no component knows about tokens. There is no dark theme: every
preset and every toolbar combination is checked in the tests to be light and to keep text at
4.5:1 or better.

### Use this file's styles

Toolbar → **Use this file's styles**. The widget reads the file's local paint styles, colour
variables (first mode) and text styles, then picks:

- **accent**: the most vivid mid-tone colour, preferring a style named like `primary`, `brand`
  or `accent` (names such as `text`, `background`, `border`, `on-…` are skipped);
- **neutral**: a grey, preferring one named `neutral`, `gray`, `slate`, `stone` or `zinc`;
- **font**: the family of the text style named like `body`, else the most used family, when it is
  a Google font with the four weights the components use (the widget cannot draw local fonts).

A message says what was taken. When the file has no local styles (usual on a FigJam board) the
message says so and nothing changes. The heuristic is `FileTokenPicker` in
`src/theme/FileStyles.ts`.

### Insert on canvas

With a UI on screen, click **Insert on canvas** under it (or the toolbar action of the same
name). The widget renders the UI once more with the same components, tokens and state, captures
that JSX as data, removes what layers cannot have (click handlers, hover styles; a text field
becomes its frame with a text layer holding the typed value or the placeholder), names each layer
after its component ("Card", "Button / Request invite", "BarChart") and hands it to
`figma.createNodeFromJSXAsync`. The frame is named from the prompt, placed to the right of the
widget, selected and scrolled into view; a second insert goes beside the first.

Limits: it is a snapshot of the current state, so interactions do not carry over to the layers;
layers are plain frames, text and vectors, not instances of the file's components, and colours
are not linked to the file's styles or variables; it needs a Figma design file (in FigJam the
action is not offered); it is not offered while an answer is streaming.

### Remix and Handoff

- **Remix** (a chip in the "Then" row) sends a follow-up that asks for a clearly different layout
  of the same content. The model answers in edit mode, so state is kept. The chip appears only
  when there is a model: the server's `GET /status` says it is live, or the last answer was Live.
- **Handoff** (toolbar) opens a small window with the OpenUI Lang program on screen and a copy
  button. It is the same iframe document as the hidden streaming iframe, in a second mode
  (`src/ui/`); starting a request while it is open closes it.

Parsing, streaming and evaluation are done by the official `@openuidev/lang-core`. This project is
the Figma renderer around it, with components named and shaped like OpenUI's standard library
(`openuiLibrary`), so a program written for the standard prompt renders here.

## Run the replay demo

Needs Node 20+ and the Figma desktop app. No model and no API key.

```sh
npm install        # install scripts are disabled in .npmrc (see "Notes")
npm run build      # writes dist/code.js and dist/ui.html
npm run serve      # replay server on http://localhost:8787 — keep it running
```

Then in the Figma desktop app:

1. Open any Figma design file or FigJam board.
2. Menu → **Widgets → Development → Import widget from manifest…** and pick `manifest.json` from
   this folder.
3. Menu → **Widgets → Development → OpenUI** to place the widget on the canvas.
4. Click **Poll**, **Stats** or **Form** (or type a prompt containing one of those words and press
   Enter). The answer streams in line by line.
5. Try it:
   - Poll: `+1 Tabs` (`@Set`), `Reset` (`@Reset`), `Send result` (`@ToAssistant` goes back to the
     server, which answers with a new UI showing what it received).
   - Stats: switch tabs. The open tab is synced, so a second person in the file sees it change.
   - Form: click `Request invite` with empty fields to see validation, then fill it in (text
     inputs, dropdown, click-to-set slider, checkboxes) and submit.

While developing, `npm run watch` rebuilds (unminified) on save; re-run the widget to pick it up.

## Showcase demos and follow-ups

The chips after "Try" (or "New", once a UI is on screen) start a UI from scratch: **Decision matrix**, **Sprint retro**,
**Planning poker**, Poll, Stats and Form (all from `server/recordings/catalog.json`). When a
showcase demo is on screen, "Then" chips offer its recorded follow-ups (for example "Add a fourth
vendor"). A follow-up, typed or clicked, changes only part of the UI: the server answers with a
patch, the current UI stays on screen while it streams, and the patch is merged with lang-core's
`mergeStatements` when the stream ends. Votes, slider positions and other state survive the edit.

## Live model

The same server runs live when it has a key for the [OpenUI Gateway](https://www.openui.com/docs/gateway):

```sh
cp .env.example .env   # then set THESYS_API_KEY in .env (the file is git-ignored)
npm run build          # the server reads the component list from dist/lib.mjs
npm run serve          # prints "live, model ..." when the key was found, "replay" otherwise
```

With a key, whatever you **type** goes to a model: a first request builds a UI from this widget's
components, and typing again changes only what you asked for (the server asks in OpenUI's edit
mode and the widget merges the patch, so votes and slider positions stay). The **example chips**
and the "Then" chips of a demo always play their recording, instantly, live or not. Each answer
is labelled **Live** or **Replay** next to the title (from the `X-OpenUI-Source` header).

- The default model is `google/gemini-4-hydrogen-free`, a free Gateway model, so a key without
  credits works. Change it with `OPENUI_MODEL` (a paid model such as `openai/gpt-5` is refused
  with "usage limit" on a key without credits). All settings are in `.env.example`.
- A first live answer is slow to start: 20 to 75 seconds before the first line was measured with
  the free model; a follow-up took about 6 seconds. While waiting the widget shows "Asking the
  model… this can take up to a minute". The server gives up after 120 seconds
  (`CHAT_UPSTREAM_TIMEOUT_MS`).
- The system prompt is built by lang-core's `generateSystemPrompt` from the registry's
  components, plus rules for this surface in `server/BoardSurfaceInstructions.mjs` (a shared
  board several people click at once, `$variables` so parts update each other, about 400 wide,
  no drag or hover).
- The server is safe to let others reach: per-IP rate limit, message caps, and errors that never
  contain the key or the Gateway's own text. Requests, responses and error codes are in
  `server/PROTOCOL.md`.

The server address is one constant, `SERVER_URL` in `src/config.ts`. A published widget needs a
hosted server there (`HOST=0.0.0.0`, and `TRUST_PROXY=1` behind a proxy), and the same origin in
`manifest.json` under `networkAccess.allowedDomains` (today only `devAllowedDomains` lists
`http://localhost:8787`).

Status of the live path: verified with real Gateway calls through this server (a first request
and a follow-up in edit mode, with the free model) and in the Figma app. Other models are
untested. The tests use a local stand-in for the Gateway and never call a model.

## Check it without Figma

```sh
npm test           # builds, then runs everything in test/
npm run typecheck
```

- `test/render.test.mjs`: recorded programs through the real parse-and-map path; `@Set`,
  `@Reset`, `@ToAssistant`, form validation, select, slider click offset, tabs, the generated
  prompt's signatures, every streaming prefix, a custom component, the replay server's stream.
- `test/sandbox.test.mjs`: the shipped `dist/code.js` in a bare `vm` context (every global lookup
  traced) and inside QuickJS, driving a whole session with a fake `figma`.
- `test/conformance/`: the official OpenUI 1.0 fixtures (see "Conformance").
- `test/theme.test.mjs`: tokens change the node tree, every preset and toolbar combination is
  light and readable, the toolbar menu, and the file-styles heuristic with fake styles.
- `test/widget-designer.test.mjs`: the shipped widget with a fake `figma`: toolbar changes,
  "Use this file's styles", Insert on canvas (clean named layers, placement, streaming, FigJam,
  cleanup on failure), Handoff and Remix.
- `test/charts.test.mjs`, `test/content.test.mjs`, `test/extra.test.mjs`,
  `test/recordings.test.mjs`, `test/server-*.test.mjs`: components, demos and server.

## Component coverage

All 82 components of the standard library (`openuiLibrary`) are registered, with the standard
names, prop names and positional order, plus four chat extras.

| Group | Components |
| --- | --- |
| Layout | Stack, Tabs, TabItem, Accordion, AccordionItem, Steps, StepsItem, Carousel, Separator, Modal |
| Content | Card, CardHeader, TextContent, MarkDownRenderer, Callout, TextCallout, Image, ImageBlock, ImageGallery, CodeBlock, InlineHeader |
| Tables | Table, Col, EditableTable |
| Charts | BarChart, LineChart, AreaChart, RadarChart, HorizontalBarChart, Series, PieChart, RadialChart, SingleStackedBarChart, Slice, ScatterChart, ScatterSeries, Point |
| Forms | Form, FormControl, Label, Input, TextArea, Select, SelectItem, DatePicker, Slider, CheckBoxGroup, CheckBoxItem, RadioGroup, RadioItem, SwitchGroup, SwitchItem, Chips, ChipItem, OptionCards, OptionCard |
| Buttons | Button, Buttons, IconButton |
| Data display | TagBlock, Tag, Icon, EntityList, ListBlock, ListItem |
| Card building blocks | Text, BoldText, IconText, ImageText, ImageTextLarge, MetricIndicatorInline, MetricIndicatorWithStrikethrough |
| Card blocks | Snippet, Overview, Context, Composite and Visual card blocks and their items |
| Chat extras | FollowUpBlock, FollowUpItem, SectionBlock, SectionItem |

Language features: `$variables`, `$binding` props, `@Set`, `@Reset`, `@ToAssistant`, `@OpenUrl`,
`@Run`, `Action([...])`, custom actions, `Query`, `Mutation`, the built-in data functions and form
validation rules. One lang-core runtime is kept per program, and Query / Mutation results are also
written to synced state, so they survive re-renders and are drawn for everyone.

## Conformance

The official fixtures (a copy of `spec/fixtures/1.0` from github.com/thesysdev/openui, in
`test/conformance/fixtures`) run inside `npm test`, and the counts are printed:

| Level | Cases | Pass | How it is run |
| --- | --- | --- | --- |
| 1. Program and validation | 59 (58 program, 1 validation) | 59 | The reference runner, ported to `node:test`, against the `@openuidev/lang-core` 1.3.0 this renderer ships |
| 2. Interaction | 12 | 12 | Through this renderer: the program is drawn with `RenderSession` + `NodeMapper`, and clicks and typing go through the widget nodes' handlers, re-rendering from saved state in between |

Level 1 exercises lang-core's parser and evaluator, not code written here. Level 2 exercises this
renderer's state, action, Query and Mutation path, outside the Figma app.

## How it works

```
replay server ──chunked HTTP──▶ ui.html (hidden iframe, real fetch)
                                  │ LineBuffer: one message per completed line
                                  ▼ postMessage
                 StreamBridge ─▶ Conversation ─▶ synced state "source" (+= line)
                                                    │ Figma re-renders
                                                    ▼
        RenderSession (lang-core parse + evaluate) ─▶ NodeMapper ─▶ widget JSX
                 ▲                                        │ onClick / onTextEditEnd
                 ├── synced "uiState"   ◀── @Set, $bindings, form fields
                 ├── synced "viewState" ◀── open tab, open dropdown, form errors
                 └── ActionRouter ◀── @ToAssistant / @OpenUrl ──▶ Conversation (next answer)
```

| Path | Role |
| --- | --- |
| `src/core/ComponentRegistry.ts` | `defineComponent` + `ComponentRegistry`: the Figma counterpart of `defineComponent` / `createLibrary` |
| `src/core/ProgramRuntime.ts` | The lang-core runtime kept per program; saves Query / Mutation results |
| `src/core/RenderSession.ts` | One render of one program |
| `src/core/ElementScope.ts` | What a component gets as `ui`: fields, validation, view state, actions |
| `src/core/NodeMapper.tsx` | Element tree → widget JSX through the registry |
| `src/components/` | Base and interactive components; `charts/`, `content/` and `extra/` hold those slices; `theme.ts` is the live theme they all read |
| `src/theme/` | `DesignTokens`, the preset catalogue, `ThemeResolver` (tokens → theme), `Color`, and `FileStyles` (reader + heuristic) |
| `src/core/jsx.ts` | The JSX factory of the bundles: `figma.widget.h` plus the theme's font, and the capture mode Insert on canvas uses |
| `src/config.ts` | `SERVER_URL` |
| `src/stream/`, `src/ui/` | `StreamBridge`, `LineBuffer`, and the iframe: hidden it does the streaming fetch, visible it is the Handoff window |
| `src/widget/` | `Conversation` (send + stream into state), `ActionRouter`, `ThemeMenu` (toolbar), `LayerTree` + `CanvasInserter` (Insert on canvas), `HandoffWindow`, `ServerStatus`, `chrome.tsx` (header, chips, empty / waiting / error states) |
| `src/code.tsx` | The demo widget |
| `server/` | The server (live or replay, `PROTOCOL.md`) and its recordings |

## Add your own component

```tsx
import { z } from "zod/v4";
import { createDefaultRegistry, defineComponent, reactive } from "./index";

const { AutoLayout, Text } = figma.widget;

const Rating = defineComponent({
  name: "Rating",
  description: "Star rating from 1 to 5. Bind `value` to a $variable.",
  props: z.object({ name: z.string(), value: reactive(z.number().optional()) }), // key order = argument order
  component: ({ props, ui }) => {
    const field = ui.stateField(props.name, props.value);
    return (
      <AutoLayout spacing={4}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Text key={star} onClick={() => field.setValue(star)}>
            {star <= (field.value ?? 0) ? "★" : "☆"}
          </Text>
        ))}
      </AutoLayout>
    );
  },
});

const registry = createDefaultRegistry().register(Rating);
registry.prompt(); // the system prompt that teaches a model these components
```

Components are plain functions (no hooks). They get `props`, `renderNode` for children, and `ui`:
`ui.stateField(name, binding)`, `ui.field(name, binding, rules)` for validated form inputs,
`ui.viewState(key, initial)` for synced UI state, and `ui.triggerAction(label, action)`.

## Honest limits

- **No drag.** Widgets only get clicks, so the slider is click-to-set and nothing can be dragged.
- **The UI lives inside the widget.** It is drawn by the widget, not as editable Figma layers.
- **No overlays or timers.** A Select opens inline, a Modal is a panel in the flow, and a Callout
  is dismissed by a click instead of after 3 seconds. Password inputs cannot mask typing.
- **Widget code runs only on the client that clicked.** A stream stops if that person closes the
  file; the "streaming…" label is cleared on the next interaction 20 seconds or more after the
  last line arrived.
- **Light themes only.** There is no dark theme, by choice.
- **No focus or hover-to-reveal.** Widgets get no focus events, so an input shows an accent
  border only while its list is open, and a danger border when validation fails.
- **Fonts are Google fonts.** The widget `Text` node cannot draw a designer's local fonts, so
  "Use this file's styles" keeps the current font when the file's is not on its list.
- **Two widgets with different tokens** in one file rely on Figma rendering one widget at a
  time (the theme is resolved per render in one shared module).
- **The slider track is 300 wide** whatever the card width, because a click is turned into a
  value from its position on a track of known width.
- **The new design features are verified outside Figma only.** The toolbar, the tokens, "Use
  this file's styles", Insert on canvas, Handoff, Remix, the `GET /status` check and the new look
  are checked with a fake `figma`, a bare JS context and QuickJS, and by drawing the node tree as
  HTML. In the Figma app they still need a first look: the fonts of the presets, the shadows, the
  dashed empty state, and what `createNodeFromJSXAsync` accepts are the likeliest surprises.

## Troubleshooting

- **The UI looks wrong or empty after updating:** restart `npm run serve`. The server reads its
  recordings at start, and recordings and components changed together.
- **"SyntaxError: possible import expression rejected":** Figma scans a widget's source text and
  refuses it when it contains `import(`, `eval(`, `<!--` or `-->`, even in a comment or string.
  `build.mjs` rewrites those patterns in every build (`sandbox-rules.mjs`) and
  `test/sandbox.test.mjs` fails if one is left in `dist/`. If you bundle this code yourself, run
  `makeSandboxSafe` over your output too.
- **"Stream from … failed":** the replay server is not running or not reachable from the widget's
  iframe.

## Left out

- **Tools for `Query` / `Mutation` in the demo widget.** The renderer runs them (the conformance
  cases pass with a tool map passed as `tools`), but the demo widget passes no tools and the
  server exposes none, so a generated program that uses `Query` shows its default values.
- **Linking inserted layers to the file's styles, variables or components.** Insert on canvas
  writes plain values.
- **Border, radius and spacing from the file.** "Use this file's styles" takes colours and a font.
- **A dark theme**, and per-component overrides: the five tokens are the whole surface.
- **Auto-refreshing queries** (`Query(..., refreshSeconds)`): a widget only runs while someone
  interacts with it.
- **Packaging as an installable npm library** (`package.json` is still `private`; `dist/lib.mjs`
  is built and sandbox-safe but needs a `figma` global at import time).

## Notes

- **Build target** is ES2020, the target Figma recommends for its sandbox; the release bundle is
  minified.
- **One synced-state write per completed line**, not per token, to keep multiplayer traffic low.
- **`.npmrc` sets `ignore-scripts=true`** because `@openuidev/lang-core` sends install telemetry
  from a postinstall script. Its runtime telemetry is opt-in and stays off.
- The `id` in `manifest.json` is a development placeholder; Figma assigns the real one on first
  publish.

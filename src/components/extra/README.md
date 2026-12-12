# Extra components

The standard-library components (`openuiLibrary` in `@openuidev/react-ui`,
`packages/react-ui/src/genui-lib`) that were still missing. Names, prop names, prop order and
types are copied from the standard Zod schemas.

```ts
import { extraComponents } from "./components/extra";
registry.register(...extraComponents);
```

| Component | Standard counterpart | Gap |
| --- | --- | --- |
| `Text` | `Text` | Drawn by the content folder's renderer; own schema object (see below). |
| `SnippetCardBlock`, `SnippetCardItem` | same | Label above value instead of side by side; no tooltips. |
| `OverviewCardBlock`, `OverviewCardItem` | same | None known. |
| `ContextCardBlock`, `ContextCardItem` | same | Body is plain text, not markdown. `bgImageSrc` is drawn as a picture at the top of the card, not behind it. |
| `CompositeCardBlock`, `CompositeCardItem` | same | A block whose cards contain a chart shows one card per row (charts are 320 wide). |
| `VisualCardBlock`, `VisualCardItem` | same | Picture on top with tag and text below, not text over the picture. |
| `Chips`, `ChipItem` | same | `defaultValue` shows as selected but is only written to state on the first click. |
| `OptionCards`, `OptionCard` | same | Same as Chips. Two cards per row. |
| `DatePicker` | same | Inline month grid (no popover). Stores `YYYY-MM-DD` text, or `{from, to}` in range mode; the standard stores `Date` objects, which synced state cannot hold. |
| `Carousel` | same | One slide at a time with previous / next; no swipe. |
| `EditableTable` | same | Every text, number, date and url cell is an `Input`; a select cell moves to its next option on click. No row add/delete, no column widths. |

Shared behaviour:

- All card blocks: `layout: "carousel"` shows one row of cards with previous / next. `responsive`
  is accepted and ignored (the widget has one width). Cards are two per row.
- A click on a card runs the block's `action` with the item's details appended to the
  `@ToAssistant` context ("Selected item: {...}"), as in the standard library. Not clickable while
  streaming.
- Selection, date and table values go through `ui.field(...)`, so `$variables`, form payloads and
  `rules` work. Open panels, carousel pages, the calendar month and the table draft are
  `ui.viewState(...)`.
- `EditableTable` keeps edits as a draft; "Save changes" writes the rows to the field named after
  the table (form name = table name, as in the standard library) and triggers the save action.

`Text` has its own schema object here because `content/Typography.tsx` gives `BoldText` and
`StandardText` the same one, which makes a `Text | BoldText` slot print as `BoldText | BoldText`.

Tests: `node --test test/extra.test.mjs`.

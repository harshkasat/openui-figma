# Recordings

Recorded OpenUI Lang answers the replay server streams, and `catalog.json`, which describes them.

## `catalog.json`

```jsonc
{
  "recordings": [
    {
      "id": "retro",                    // stable name
      "file": "retro.openui",           // a whole program, in this folder
      "label": "Sprint retro",          // short text for an example chip in the widget
      "prompt": "Run our sprint retro", // what the chip sends; always matches this recording
      "keywords": ["retro", "retrospective"],
      "followUps": [
        {
          "id": "anonymous",
          "file": "retro.anonymous.openui", // a patch, not a whole program
          "label": "Make it anonymous",
          "prompt": "Make it anonymous",
          "keywords": ["anonymous", "hide names"]
        }
      ]
    }
  ]
}
```

Matching a prompt (the rule `test/recordings.test.mjs` checks the catalog against):

1. Lower-case the prompt. A keyword matches when the prompt contains it as a substring.
2. If a recording is on screen, try its `followUps` first, in order; the first with a matching
   keyword wins. Follow-ups of other recordings are never considered.
3. Otherwise take the first entry of `recordings`, in order, with a matching keyword.
4. Nothing matches: the server's own fallback.

A follow-up file is a patch in OpenUI's incremental-editing format: only the statements that are
new or changed. Apply it once its stream has ended with lang-core's
`mergeStatements(programOnScreen, patch)`: same name replaces, new name adds, anything no longer
reachable from `root` is dropped, `$variables` are kept. The follow-ups of one recording are
independent of each other and can be applied in any order, one after another.
`$variable` values the people on the board already set (votes, weights) survive a patch, because
they live in the widget's state, not in the program.

## The showcase demos

Everything below recomputes inside the widget from `$variables`; no model call is involved until a
button with `@ToAssistant` is clicked.

| Recording | What is wired together | Follow-ups |
| --- | --- | --- |
| `decision-matrix` | Three weight sliders (`$wPrice`, `$wSupport`, `$wSpeed`) feed `scored` (`@Each` over `ratings`), `ranked` (`@Sort`), the leader callout, the ranking list, the bar chart and the button that sends the winner | `fourth-vendor` replaces `ratings` (one data line: every score, the ranking and the chart pick it up); `radar` adds a tab with a `RadarChart` |
| `retro` | One `notes` list with a vote `$variable` per note; the three tabs are `@Filter`s of it, the summary line is `@Sum` / `@Count`, the chart is the first three of `@Sort` | `anonymous` drops the names from the tables; `add-note` adds a ninth note with its own vote variable |
| `planning-poker` | Each estimate button updates a ticket's sum, count, lowest and highest in one `Action([...])`; the `$reveal` switch decides whether averages and spread or only the number of estimates are drawn | `chart` adds a chart that appears once revealed; `add-ticket` adds a fourth ticket |

Limits of the language that shaped them:

- There is no built-in that appends to a list, so a retro note cannot be added without the
  assistant: "Add note" sends the typed text with `@ToAssistant`, and the `add-note` follow-up is
  the recorded answer (its note text is fixed, it does not echo what was typed).
- For the same reason planning poker keeps running totals per ticket (sum, count, lowest, highest)
  instead of a list of estimates, and does not know who has already voted.
- `@Each` has no index, so the ranking has no position numbers.

`poll`, `stats` and `form` are the day-1 examples and have no follow-ups.

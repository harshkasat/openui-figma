# Charts and data display

Ports of the chart and data-display components of OpenUI's standard library (`openuiLibrary` in
`@openuidev/react-ui`, `packages/react-ui/src/genui-lib`). Names, prop names, prop order and prop
types are copied from the standard Zod schemas, so a program written for the standard library
draws here unchanged.

```ts
import { chartComponents } from "./components/charts";
registry.register(...chartComponents);
```

## Components

| Component | Standard-library counterpart | Gap |
| --- | --- | --- |
| `BarChart` | `BarChart` (`Charts/BarChartCondensed.ts`) | No hover tooltip. With one series the value is printed on each bar instead. |
| `LineChart` | `LineChart` (`Charts/LineChartCondensed.ts`) | No hover crosshair. Dots are drawn up to 12 points per series. |
| `AreaChart` | `AreaChart` (`Charts/AreaChartCondensed.ts`) | No hover crosshair. Areas overlap as light washes, they are not stacked. |
| `HorizontalBarChart` | `HorizontalBarChart` | No hover tooltip, no scrolling: the chart grows with the number of rows. |
| `RadarChart` | `RadarChart` | A missing value is drawn at the centre. |
| `PieChart` | `PieChart` | No hover: value and share are in the legend. Negative values count as 0. |
| `RadialChart` | `RadialChart` | Same as PieChart. The largest value sweeps three quarters of the circle. |
| `SingleStackedBarChart` | `SingleStackedBarChart` | Same as PieChart. |
| `ScatterChart` | `ScatterChart` | No hover tooltip. `z` sets the dot size. |
| `Series`, `Slice`, `Point`, `ScatterSeries` | same names | Data-only, as in the standard library. |
| `Table`, `Col` | `Table`, `Col` | Paging (10 rows) is kept in synced state under `<statementId>.page`, so it is shared by everyone. Columns are equal width. |
| `MetricIndicatorInline`, `MetricIndicatorWithStrikethrough` | same names | None known. |

Shared behaviour:

- More than 8 series: series past the 8-colour palette are drawn in one neutral grey. More than 8
  slices in a pie, radial or single stacked bar chart: the rest is summed into "Other".
- The legend toggles of the standard library (click to hide a series) are not ported.
- The tabular form of the standard library (`LineChart(data.columns, data.rows)`) is supported.
- `height` is clamped to 120–480; charts are 320 wide (the width of a Card in the demo widget).

## Not ported

- `EditableTable`: inline cell editing and a save action, not started.
- `Tag`, `TagBlock`, `EntityList`, `ListBlock`, `ListItem`, `Icon` (the standard "Data Display"
  group): not reached in the time available. `Icon` also needs the lucide icon set.
- `Slider`: needs drag.
- The standard library has no progress, gauge, stat-tile or mini-chart component in
  `openuiLibrary` (mini charts exist only as React components), so there is nothing to match.

## How it is built

- `support/ChartData.ts` reads props that may be partial, missing or of the wrong type.
- `support/LinearScale.ts`, `BandScale.ts`, `NumberFormat.ts`, `TextFit.ts`: axis maths, number
  text, estimated text widths (widgets cannot measure text).
- `support/ChartCanvas.ts` collects marks into one SVG string and text into labels. Only numbers
  and theme colours go into the SVG; text from the model is drawn as widget `Text`.
- `builders/`: one class per chart family behind `ChartBuilder`. `CartesianChartBuilder` owns the
  axes and takes its marks as a strategy (`BarMarks`, `LineMarks`).
- `support/ChartView.tsx` turns a drawing and a legend into widget nodes.
- `support/chartTheme.ts`: the categorical palette and axis tones next to the base `theme`.

Tests: `node --test test/charts.test.mjs`.

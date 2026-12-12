import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { ScatterChartBuilder } from "./builders/ScatterChartBuilder";
import { ScatterSets } from "./support/ChartData";
import { seriesColor } from "./support/chartTheme";
import { renderChart } from "./support/ChartView";
import { ScatterSeries } from "./Series";

export const ScatterChart = defineComponent({
  name: "ScatterChart",
  description: "X/Y scatter plot; use for correlations, distributions, and clustering",
  props: z.object({
    datasets: z.array(ScatterSeries.ref),
    xLabel: z.string().optional(),
    yLabel: z.string().optional(),
  }),
  component: ({ props }) => {
    const sets = ScatterSets.read(props.datasets);
    if (sets.length === 0) return null;
    const named = sets.length > 1 || sets[0].name !== "";
    const legend = named
      ? sets.map((set, index) => ({ label: set.name || `Series ${index + 1}`, color: seriesColor(index) }))
      : [];
    return renderChart(new ScatterChartBuilder(sets, props).build(), legend);
  },
});

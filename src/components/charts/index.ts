import { MetricIndicatorInline, MetricIndicatorWithStrikethrough } from "./MetricIndicator";
import { ScatterChart } from "./ScatterChart";
import { Point, ScatterSeries, Series, Slice } from "./Series";
import { AreaChart, BarChart, HorizontalBarChart, LineChart, RadarChart } from "./SeriesCharts";
import { PieChart, RadialChart, SingleStackedBarChart } from "./SliceCharts";
import { Col, Table } from "./Table";

export {
  AreaChart,
  BarChart,
  Col,
  HorizontalBarChart,
  LineChart,
  MetricIndicatorInline,
  MetricIndicatorWithStrikethrough,
  PieChart,
  Point,
  RadarChart,
  RadialChart,
  ScatterChart,
  ScatterSeries,
  Series,
  SingleStackedBarChart,
  Slice,
  Table,
};

/**
 * The chart and data-display components of OpenUI's standard library (`openuiLibrary`), with the
 * same names and positional props. Add them with `registry.register(...chartComponents)`.
 */
export const chartComponents = [
  BarChart,
  LineChart,
  AreaChart,
  RadarChart,
  HorizontalBarChart,
  Series,
  PieChart,
  RadialChart,
  SingleStackedBarChart,
  Slice,
  ScatterChart,
  ScatterSeries,
  Point,
  Table,
  Col,
  MetricIndicatorInline,
  MetricIndicatorWithStrikethrough,
];

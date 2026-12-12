import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { space, theme } from "../theme";
import { ChartValue } from "./support/ChartData";

const { AutoLayout, Rectangle, Text } = figma.widget;

const PAGE_SIZE = 10;

export const Col = defineComponent({
  name: "Col",
  description: "Column definition — holds label + data array",
  props: z.object({
    label: z.string(),
    data: z.any(),
    type: z.enum(["string", "number", "action"]).optional(),
  }),
  component: () => null,
});

function pagerButton(label: string, enabled: boolean, onClick: () => void) {
  return (
    <AutoLayout
      padding={{ horizontal: 8, vertical: 2 }}
      cornerRadius={theme.radiusSmall}
      fill={theme.subtle}
      opacity={enabled ? 1 : 0.4}
      hoverStyle={enabled ? { fill: theme.subtleHover } : undefined}
      onClick={enabled ? onClick : undefined}
    >
      <Text fontSize={12} fill={theme.text}>
        {label}
      </Text>
    </AutoLayout>
  );
}

export const Table = defineComponent({
  name: "Table",
  description: "Data table — column-oriented. Each Col holds its own data array.",
  props: z.object({
    columns: z.array(Col.ref),
  }),
  component: ({ props, renderNode, ui, statementId }) => {
    const columns = ChartValue.list(props.columns).flatMap((column) => {
      const col = ChartValue.props(column);
      return col
        ? [{ label: ChartValue.text(col.label), cells: ChartValue.list(col.data), numeric: col.type === "number" }]
        : [];
    });
    if (columns.length === 0) return null;

    // Columns can be of different lengths while their data is still streaming in.
    const rowCount = Math.max(...columns.map((column) => column.cells.length));
    const pageCount = Math.max(1, Math.ceil(rowCount / PAGE_SIZE));
    // The page is a field in synced state, so paging works for everyone looking at the widget.
    const pageField = ui.stateField<number | undefined>(`${statementId ?? "table"}.page`, undefined);
    const page = Math.min(Math.max(Number(pageField.value) || 0, 0), pageCount - 1);
    const firstRow = page * PAGE_SIZE;
    const rows = Array.from({ length: Math.min(PAGE_SIZE, rowCount - firstRow) }, (_, i) => firstRow + i);

    const cell = (content: FigmaDeclarativeNode, numeric: boolean, key: number) => (
      <AutoLayout
        key={key}
        width="fill-parent"
        padding={{ horizontal: 10, vertical: space(8) }}
        horizontalAlignItems={numeric ? "end" : "start"}
      >
        {content}
      </AutoLayout>
    );
    const text = (value: unknown, numeric: boolean, header = false) => (
      <Text
        fontSize={header ? 11 : 12}
        lineHeight={16}
        fontWeight={header ? 600 : 400}
        fill={header ? theme.muted : theme.text}
        width="fill-parent"
        horizontalAlignText={numeric ? "right" : "left"}
      >
        {ChartValue.text(value)}
      </Text>
    );

    return (
      <AutoLayout direction="vertical" width="fill-parent" spacing={8}>
        <AutoLayout
          direction="vertical"
          width="fill-parent"
          cornerRadius={theme.radius}
          stroke={theme.border}
          fill={theme.surface}
        >
          <AutoLayout width="fill-parent" fill={theme.sunk}>
            {columns.map((column, index) => cell(text(column.label, column.numeric, true), column.numeric, index))}
          </AutoLayout>
          {rows.map((row) => (
            <AutoLayout key={row} direction="vertical" width="fill-parent">
              <Rectangle width="fill-parent" height={1} fill={theme.border} />
              <AutoLayout width="fill-parent" verticalAlignItems="center">
                {columns.map((column, index) => {
                  const value = column.cells[row];
                  // A component in a cell (Tag, Button, ...) is drawn by its own renderer.
                  const content =
                    typeof value === "object" && value !== null ? renderNode(value) : text(value, column.numeric);
                  return cell(content, column.numeric, index);
                })}
              </AutoLayout>
            </AutoLayout>
          ))}
        </AutoLayout>
        {pageCount > 1 ? (
          <AutoLayout width="fill-parent" spacing={8} horizontalAlignItems="end" verticalAlignItems="center">
            {pagerButton("‹", page > 0, () => pageField.setValue(page - 1))}
            <Text fontSize={12} fill={theme.muted}>
              {`${page + 1} / ${pageCount}`}
            </Text>
            {pagerButton("›", page < pageCount - 1, () => pageField.setValue(page + 1))}
          </AutoLayout>
        ) : null}
      </AutoLayout>
    );
  },
});

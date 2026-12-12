import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { PropReader } from "../content/PropReader";
import { theme } from "../theme";

const { AutoLayout, Input, Rectangle, Text } = figma.widget;

type Cell = string | number;
interface Row {
  id: string;
  values: Cell[];
}

/** The table's rows as plain data: what is edited, kept as a draft and saved. */
class TableDraft {
  constructor(readonly rows: Row[]) {}

  /** Rows from the `data` prop or from stored state; anything malformed is dropped. */
  static read(value: unknown): TableDraft {
    const rows = (Array.isArray(value) ? value : []).flatMap((entry, index): Row[] => {
      const row = new PropReader(entry);
      const values = row.list("values").map((cell) => (typeof cell === "number" ? cell : String(cell)));
      return entry && typeof entry === "object" ? [{ id: row.text("id") || String(index), values }] : [];
    });
    return new TableDraft(rows);
  }

  /** A copy with one cell replaced. A number column keeps a number when the text is one. */
  withCell(rowIndex: number, column: number, text: string, numeric: boolean): TableDraft {
    const parsed = Number(text);
    const value: Cell = numeric && text.trim() !== "" && Number.isFinite(parsed) ? parsed : text;
    return new TableDraft(
      this.rows.map((row, index) => {
        if (index !== rowIndex) return row;
        const values = [...row.values];
        while (values.length < column) values.push("");
        values[column] = value;
        return { ...row, values };
      }),
    );
  }
}

export const EditableTable = defineComponent({
  name: "EditableTable",
  description:
    "Table whose cells the user can edit. columns are { type, key, header }; data rows are { id, values } in column order. The edited rows are stored under `name` on Save changes.",
  props: z.object({
    name: z.string().default(""),
    columns: z
      .array(
        z.object({
          type: z.enum(["text", "number", "date-single", "select", "url"]),
          key: z.string().default("default"),
          header: z.string().default(""),
          width: z.number().optional(),
          options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
        }),
      )
      .default([]),
    data: z
      .array(
        z.object({
          id: z.string(),
          values: z.array(z.union([z.string(), z.number()])),
        }),
      )
      .default([]),
  }),
  component: ({ props, ui }) => {
    const columns = new PropReader(props).list("columns").map((column) => new PropReader(column));
    if (columns.length === 0) return null;
    const name = String(props.name ?? "");
    // As in the standard library, the table is its own form: the field and the save action both
    // use the table's name as form name.
    const form = ui.child("table", name || "table");
    const saved = form.field<unknown>(name || "table", undefined, undefined, "EditableTable");
    // Edits are a draft in synced view state until "Save changes" writes them to the field.
    const [stored, setDraft] = ui.viewState<Row[] | null>("draft", null);
    const draft = TableDraft.read(stored ?? saved.value ?? props.data);
    const edit = (row: number, column: number, text: string) =>
      setDraft(draft.withCell(row, column, text, columns[column].text("type") === "number").rows);

    return (
      <AutoLayout direction="vertical" spacing={8} width="fill-parent">
        <AutoLayout
          direction="vertical"
          width="fill-parent"
          cornerRadius={theme.radius}
          stroke={theme.border}
          fill={theme.surface}
        >
          <AutoLayout width="fill-parent" fill={theme.subtle}>
            {columns.map((column, index) => (
              <AutoLayout key={index} width="fill-parent" padding={{ horizontal: 8, vertical: 6 }}>
                <Text fontSize={12} fontWeight={600} fill={theme.muted} width="fill-parent">
                  {column.text("header") || column.text("key")}
                </Text>
              </AutoLayout>
            ))}
          </AutoLayout>
          {draft.rows.map((row, rowIndex) => (
            <AutoLayout key={row.id} direction="vertical" width="fill-parent">
              <Rectangle width="fill-parent" height={1} fill={theme.border} />
              <AutoLayout width="fill-parent" verticalAlignItems="center">
                {columns.map((column, index) => {
                  const value = row.values[index] ?? "";
                  const options = column.list("options").map((option) => new PropReader(option));
                  if (column.text("type") === "select" && options.length > 0) {
                    // No dropdown overlay in a widget: a click moves to the next option.
                    const current = options.findIndex((option) => option.text("value") === String(value));
                    const next = options[(current + 1) % options.length];
                    return (
                      <AutoLayout
                        key={index}
                        width="fill-parent"
                        padding={{ horizontal: 8, vertical: 6 }}
                        spacing={4}
                        hoverStyle={{ fill: theme.subtle }}
                        onClick={() => edit(rowIndex, index, next.text("value"))}
                      >
                        <Text fontSize={12} fill={theme.text} width="fill-parent">
                          {current >= 0 ? options[current].text("label") || String(value) : String(value)}
                        </Text>
                        <Text fontSize={10} fill={theme.muted}>
                          ⇅
                        </Text>
                      </AutoLayout>
                    );
                  }
                  return (
                    <Input
                      key={index}
                      value={String(value)}
                      placeholder={column.text("type") === "date-single" ? "YYYY-MM-DD" : ""}
                      onTextEditEnd={(event) => edit(rowIndex, index, event.characters)}
                      fontSize={12}
                      fill={theme.text}
                      width="fill-parent"
                      inputBehavior="truncate"
                      inputFrameProps={{ padding: { horizontal: 8, vertical: 6 } }}
                    />
                  );
                })}
              </AutoLayout>
            </AutoLayout>
          ))}
        </AutoLayout>
        {stored ? (
          <AutoLayout width="fill-parent" horizontalAlignItems="end">
            <AutoLayout
              padding={{ horizontal: 10, vertical: 6 }}
              cornerRadius={theme.radius}
              fill={theme.accent}
              hoverStyle={{ fill: theme.accentHover }}
              onClick={() => {
                saved.setValue(draft.rows);
                setDraft(null);
                return form.triggerAction("Save Changes");
              }}
            >
              <Text fontSize={12} fontWeight={600} fill={theme.onAccent}>
                Save changes
              </Text>
            </AutoLayout>
          </AutoLayout>
        ) : null}
      </AutoLayout>
    );
  },
});

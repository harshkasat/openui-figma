import { reactive } from "@openuidev/lang-core/runtime";
import { z } from "zod/v4";
import { defineComponent } from "../../core/ComponentRegistry";
import { inputFrame } from "../controls";
import { rulesSchema } from "../rules";
import { theme } from "../theme";
import { CalendarMonth } from "./CalendarMonth";
import { pager } from "./Pager";

const { AutoLayout, Text } = figma.widget;

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface DateRange {
  from?: string;
  to?: string;
}

const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value);

/** The stored value as a range; a single date is a range that starts and ends on it. */
function rangeOf(value: unknown): DateRange {
  if (isDate(value)) return { from: value.slice(0, 10), to: value.slice(0, 10) };
  const range = (value && typeof value === "object" ? value : {}) as DateRange;
  return {
    from: isDate(range.from) ? range.from.slice(0, 10) : undefined,
    to: isDate(range.to) ? range.to.slice(0, 10) : undefined,
  };
}

export const DatePicker = defineComponent({
  name: "DatePicker",
  description:
    "Date field. mode 'single' stores one date as YYYY-MM-DD, 'range' stores {from, to}. Bind `value` to a $variable to read it.",
  props: z.object({
    name: z.string(),
    mode: z.enum(["single", "range"]).optional(),
    rules: rulesSchema,
    value: reactive(z.unknown().optional()),
  }),
  component: ({ props, ui }) => {
    const field = ui.field<unknown>(props.name, props.value, props.rules, "DatePicker");
    const ranged = props.mode === "range";
    const { from, to } = rangeOf(field.value);
    // Widgets have no popovers: the calendar opens inline. Open state and month are synced view state.
    const [open, setOpen] = ui.viewState("open", false);
    const [monthKey, setMonth] = ui.viewState("month", "");
    const month = CalendarMonth.of(monthKey, CalendarMonth.of(from, CalendarMonth.today()));

    const pick = (date: string) => {
      if (ui.isStreaming) return;
      if (!ranged) {
        field.setValue(date);
        setOpen(false);
      } else if (!from || to) {
        field.setValue({ from: date });
      } else {
        field.setValue(date < from ? { from: date, to: from } : { from, to: date });
        setOpen(false);
      }
    };
    const summary = !from ? "" : ranged ? `${from} – ${to ?? "…"}` : from;

    return (
      <AutoLayout direction="vertical" spacing={4} width="fill-parent">
        <AutoLayout {...inputFrame(open ? "active" : undefined)} width="fill-parent" verticalAlignItems="center" onClick={() => setOpen(!open)}>
          <Text fontSize={14} fill={summary ? theme.text : theme.muted} width="fill-parent">
            {summary || (ranged ? "Pick a date range" : "Pick a date")}
          </Text>
          <Text fontSize={12} fill={theme.muted}>
            {open ? "▴" : "▾"}
          </Text>
        </AutoLayout>
        {open ? (
          <AutoLayout
            direction="vertical"
            spacing={6}
            padding={8}
            cornerRadius={theme.radius}
            fill={theme.surface}
            stroke={theme.border}
            width="fill-parent"
          >
            {pager(month.title, () => setMonth(month.shift(-1).key), () => setMonth(month.shift(1).key))}
            <AutoLayout width="fill-parent">
              {WEEKDAYS.map((day) => (
                <Text key={day} fontSize={11} fill={theme.muted} width="fill-parent" horizontalAlignText="center">
                  {day}
                </Text>
              ))}
            </AutoLayout>
            {month.weeks().map((week, weekIndex) => (
              <AutoLayout key={weekIndex} width="fill-parent">
                {week.map((day, index) => {
                  if (day === null) return <AutoLayout key={index} width="fill-parent" height={26} />;
                  const date = month.iso(day);
                  const edge = date === from || date === to;
                  const inside = Boolean(from && to && date > from && date < to);
                  return (
                    <AutoLayout
                      key={index}
                      width="fill-parent"
                      height={26}
                      cornerRadius={theme.radiusSmall}
                      horizontalAlignItems="center"
                      verticalAlignItems="center"
                      fill={edge ? theme.accent : inside ? theme.subtle : theme.surface}
                      hoverStyle={edge ? undefined : { fill: theme.subtleHover }}
                      onClick={() => pick(date)}
                    >
                      <Text fontSize={12} fill={edge ? theme.onAccent : theme.text}>
                        {String(day)}
                      </Text>
                    </AutoLayout>
                  );
                })}
              </AutoLayout>
            ))}
          </AutoLayout>
        ) : null}
        {field.error ? (
          <Text fontSize={12} fill={theme.danger} width="fill-parent">
            {field.error}
          </Text>
        ) : null}
      </AutoLayout>
    );
  },
});

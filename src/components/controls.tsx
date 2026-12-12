// Small drawn controls shared by the selection inputs.
import { theme } from "./theme";

const { AutoLayout, Ellipse, SVG, Text } = figma.widget;

const CHECK_MARK =
  '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M2 6.5L4.8 9L10 3" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>';

export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <AutoLayout
      width={18}
      height={18}
      cornerRadius={4}
      horizontalAlignItems="center"
      verticalAlignItems="center"
      fill={checked ? theme.accent : theme.surface}
      stroke={checked ? theme.accent : theme.border}
    >
      {checked ? <SVG src={CHECK_MARK} /> : null}
    </AutoLayout>
  );
}

export function RadioMark({ checked }: { checked: boolean }) {
  return (
    <AutoLayout
      width={18}
      height={18}
      cornerRadius={9}
      horizontalAlignItems="center"
      verticalAlignItems="center"
      fill={theme.surface}
      stroke={checked ? theme.accent : theme.border}
    >
      {checked ? <Ellipse width={10} height={10} fill={theme.accent} /> : null}
    </AutoLayout>
  );
}

export function SwitchMark({ checked }: { checked: boolean }) {
  return (
    <AutoLayout
      width={34}
      height={20}
      padding={2}
      cornerRadius={10}
      horizontalAlignItems={checked ? "end" : "start"}
      verticalAlignItems="center"
      fill={checked ? theme.accent : theme.border}
    >
      <Ellipse width={16} height={16} fill="#FFFFFF" />
    </AutoLayout>
  );
}

/** A clickable row: a mark, a label and an optional description. */
export function OptionRow(props: {
  key?: string | number;
  mark: FigmaDeclarativeNode;
  label?: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <AutoLayout spacing={8} verticalAlignItems="start" width="fill-parent" onClick={props.onClick}>
      {props.mark}
      <AutoLayout direction="vertical" spacing={2} width="fill-parent">
        <Text fontSize={14} fill={theme.text} width="fill-parent">
          {String(props.label ?? "")}
        </Text>
        {props.description ? (
          <Text fontSize={12} fill={theme.muted} width="fill-parent">
            {String(props.description)}
          </Text>
        ) : null}
      </AutoLayout>
    </AutoLayout>
  );
}

/** The framed look shared by text inputs. */
export const inputFrame = {
  fill: theme.surface,
  stroke: theme.border,
  cornerRadius: theme.radius,
  padding: { horizontal: 10, vertical: 8 },
} as const;

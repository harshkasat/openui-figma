// Small drawn controls shared by the selection inputs.
import { theme } from "./theme";

const { AutoLayout, Ellipse, SVG, Text } = figma.widget;

const checkMark = (color: string) =>
  '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">' +
  `<path d="M2.5 6.5L5 9L9.5 3.5" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function CheckMark({ checked }: { checked: boolean }) {
  return (
    <AutoLayout
      width={18}
      height={18}
      cornerRadius={Math.min(theme.radiusSmall, 5)}
      horizontalAlignItems="center"
      verticalAlignItems="center"
      fill={checked ? theme.accent : theme.surface}
      stroke={checked ? theme.accent : theme.borderStrong}
    >
      {checked ? <SVG src={checkMark(theme.onAccent)} /> : null}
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
      stroke={checked ? theme.accent : theme.borderStrong}
    >
      {checked ? <Ellipse width={8} height={8} fill={theme.accent} /> : null}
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
      fill={checked ? theme.accent : theme.borderStrong}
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
    <AutoLayout spacing={10} verticalAlignItems="start" width="fill-parent" onClick={props.onClick}>
      {props.mark}
      <AutoLayout direction="vertical" spacing={2} width="fill-parent">
        <Text fontSize={13} lineHeight={18} fill={theme.text} width="fill-parent">
          {String(props.label ?? "")}
        </Text>
        {props.description ? (
          <Text fontSize={12} lineHeight={16} fill={theme.muted} width="fill-parent">
            {String(props.description)}
          </Text>
        ) : null}
      </AutoLayout>
    </AutoLayout>
  );
}

/**
 * The framed look shared by text inputs and the closed Select. `error` is a failed validation;
 * `active` is an open control (widgets get no focus events, so this is the nearest to a focus ring).
 */
export function inputFrame(state?: "error" | "active") {
  return {
    fill: theme.surface,
    stroke: state === "error" ? theme.danger : state === "active" ? theme.accent : theme.borderStrong,
    strokeWidth: state ? 1.5 : 1,
    cornerRadius: theme.radius,
    padding: theme.control,
  };
}

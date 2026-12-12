import type { ElementScope } from "../../core/ElementScope";

/**
 * The value of a Chips or OptionCards field: one string ("single") or a list ("multiple"),
 * stored under the field's name so it reaches form payloads like any other input.
 */
export class SelectionField {
  readonly selected: string[];
  private readonly single: boolean;
  private readonly field;

  constructor(
    private readonly ui: ElementScope,
    componentType: string,
    props: { name?: unknown; type?: unknown; rules?: unknown; defaultValue?: unknown },
    defaultType: "single" | "multiple",
  ) {
    this.single = (props.type ?? defaultType) === "single";
    this.field = ui.field<unknown>(String(props.name ?? ""), undefined, props.rules, componentType);
    // Until the user picks something, the program's defaultValue is what is selected.
    const stored = this.field.value ?? props.defaultValue;
    const list = (Array.isArray(stored) ? stored : [stored]).filter(
      (value): value is string => typeof value === "string" && value !== "",
    );
    this.selected = this.single ? list.slice(0, 1) : list;
  }

  get error(): string | undefined {
    return this.field.error;
  }

  has(value: string): boolean {
    return this.selected.includes(value);
  }

  /** Select or unselect `value`. Does nothing while the program is still streaming. */
  toggle(value: string): void {
    if (this.ui.isStreaming) return;
    if (this.single) {
      // Clicking the selected option clears it. "" (not undefined) so the default does not return.
      const next = this.has(value) ? "" : value;
      this.field.setValue(next, next || undefined);
      return;
    }
    const next = this.has(value) ? this.selected.filter((entry) => entry !== value) : [...this.selected, value];
    // "required" must see an empty selection as missing.
    this.field.setValue(next, next.length > 0 ? next : undefined);
  }
}

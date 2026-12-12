import {
  ACTION_STEPS,
  parseStructuredRules,
  type ActionPlan,
  type InferStateFieldValue,
  type ParsedRule,
  type StateField,
} from "@openuidev/lang-core";
import type { ActionConfig, FieldValidator } from "@openuidev/lang-core/runtime";
import type { RenderSession } from "./RenderSession";

/** A form input: its value plus the validation the enclosing Form applies to it. */
export class FormField<T> {
  constructor(
    private readonly state: StateField<T>,
    private readonly rules: ParsedRule[],
    private readonly validator: FieldValidator | undefined,
  ) {}

  get name(): string {
    return this.state.name;
  }

  get value(): T {
    return this.state.value;
  }

  /** The validation message to show, if the last check failed. */
  get error(): string | undefined {
    return this.validator?.getFieldError(this.name);
  }

  get isRequired(): boolean {
    return this.rules.some((rule) => rule.type === "required");
  }

  /** Store a new value and re-check it. `checked` is what the rules see, when it differs. */
  setValue(value: T, checked: unknown = value): void {
    this.state.setValue(value);
    if (this.rules.length > 0) this.validator?.validateField(this.name, checked, this.rules);
  }
}

/**
 * What a component receives as `ui`: the session seen from one place in the tree. Widgets have no
 * context API, so the enclosing form and a stable path travel down through this object.
 */
export class ElementScope {
  constructor(
    private readonly session: RenderSession,
    /** Position in the rendered tree; keys this element's view state. */
    readonly path: string,
    readonly formName?: string,
  ) {}

  get isStreaming(): boolean {
    return this.session.isStreaming;
  }

  /** The scope of a child; `formName` puts the child and its descendants inside that form. */
  child(segment: string | number, formName = this.formName): ElementScope {
    return new ElementScope(this.session, `${this.path}/${segment}`, formName);
  }

  /** A `$binding` or plain named field, without validation. */
  stateField<T>(name: string, binding: T): StateField<InferStateFieldValue<T>> {
    return this.session.stateField(name, binding, this.formName);
  }

  /** A form input: `stateField` plus the `rules` object ({required: true, minLength: 3, ...}). */
  field<T>(
    name: string,
    binding: T,
    rules?: unknown,
    componentType?: string,
  ): FormField<InferStateFieldValue<T>> {
    const parsed = parseStructuredRules(rules);
    const validator = this.formName ? this.session.formValidator(this.formName) : undefined;
    const state = this.session.stateField(name, binding, this.formName, componentType);
    if (validator && parsed.length > 0 && !this.isStreaming) {
      validator.registerField(name, parsed, () => state.value);
    }
    return new FormField(state, parsed, validator);
  }

  /** The validation message of the field called `name` in the enclosing form. */
  fieldError(name: string): string | undefined {
    return this.formName ? this.session.formValidator(this.formName).getFieldError(name) : undefined;
  }

  /**
   * UI state that is not part of the program (open tab, open dropdown). It is synced like
   * everything else, so every collaborator sees the same tab.
   */
  viewState<T>(key: string, initial: T): [T, (value: T) => void] {
    const id = `${this.path}:${key}`;
    const stored = this.session.getViewState(id);
    return [(stored === undefined ? initial : stored) as T, (value) => this.session.setViewState(id, value)];
  }

  /**
   * Run an action. Inside a Form, `validate: true` (a primary button) first checks every field
   * when the action talks to the assistant, a mutation or a custom action, and stops on errors.
   */
  async triggerAction(
    label: string,
    action?: ActionPlan | ActionConfig,
    options: { validate?: boolean } = {},
  ): Promise<void> {
    if (this.isStreaming) return;
    if (options.validate && this.formName && ElementScope.needsValidation(action)) {
      if (!this.session.formValidator(this.formName).validateForm()) return;
    }
    await this.session.triggerAction(label, action, this.formName);
  }

  private static needsValidation(action?: ActionPlan | ActionConfig): boolean {
    if (!action || !("steps" in action)) return true;
    return action.steps.some(
      (step) =>
        step.type === ACTION_STEPS.ToAssistant ||
        step.type === "custom_action" ||
        (step.type === ACTION_STEPS.Run && step.refType === "mutation"),
    );
  }
}

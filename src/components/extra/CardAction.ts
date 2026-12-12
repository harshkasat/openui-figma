import { ACTION_STEPS, type ActionPlan } from "@openuidev/lang-core";

/** Adds "which card was clicked" to a card block's shared action. */
export class CardAction {
  /**
   * A copy of `action` whose `@ToAssistant` steps carry the clicked item's details in their
   * context, in the standard library's wording. Other steps are left as they are.
   */
  static withItem(action: ActionPlan, item: Record<string, unknown>): ActionPlan {
    const details = Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined && value !== ""));
    if (!Array.isArray(action?.steps) || Object.keys(details).length === 0) return action;
    const suffix = `Selected item: ${JSON.stringify(details)}`;
    return {
      ...action,
      steps: action.steps.map((step) => {
        if (step.type !== ACTION_STEPS.ToAssistant) return step;
        if (step.context == null) return { ...step, context: suffix };
        const existing = typeof step.context === "string" ? step.context : JSON.stringify(step.context);
        return { ...step, context: `${existing}\n${suffix}` };
      }),
    };
  }
}

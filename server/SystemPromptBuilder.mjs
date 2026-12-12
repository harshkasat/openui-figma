import { generateSystemPrompt } from "@openuidev/lang-core";
import { BoardSurfaceInstructions } from "./BoardSurfaceInstructions.mjs";

/**
 * Builds the full system prompt locally from the widget library's spec.
 *
 * Not the Gateway's managed prompt (`cloud: true`): it ignores `editMode` and `bindings`, and
 * follow-ups need edit mode. `inlineMode` stays off because the response contract is pure
 * OpenUI Lang (no fences, no prose).
 */
export class SystemPromptBuilder {
  constructor(instructions = new BoardSurfaceInstructions()) {
    this.instructions = instructions;
  }

  /** @param turn `{ isFollowUp }`: edit mode is on only for follow-ups. */
  build(spec, turn) {
    return generateSystemPrompt({
      library: spec,
      promptOptions: {
        preamble: this.instructions.preamble,
        bindings: true, // $variables, @Set, @Reset: how parts of a widget update each other
        editMode: turn.isFollowUp, // follow-ups answer with a patch
        inlineMode: false,
        additionalRules: this.instructions.rules(turn),
      },
    });
  }
}

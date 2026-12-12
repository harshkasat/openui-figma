import { mergeStatements } from "@openuidev/lang-core";

/**
 * One chat request as the model should see it.
 *
 * In edit mode the model answers a follow-up with a patch, so a client may send earlier
 * assistant turns as patches or as already-merged programs. Folding every assistant turn into
 * the program so far gives the same result for both, and guarantees the last assistant turn the
 * model reads is the complete current UI.
 */
export class ModelConversation {
  constructor(chat) {
    this.chat = chat;
  }

  /** A follow-up is any request that already has a UI to edit. */
  get isFollowUp() {
    return this.chat.history.some((turn) => turn.role === "assistant");
  }

  /** The whole program now on screen: every assistant turn folded in order. "" when there is none. */
  get program() {
    return this.#foldedHistory().findLast((turn) => turn.role === "assistant")?.content ?? "";
  }

  /** The history with folded programs, then the new user turn. */
  toModelMessages() {
    return [...this.#foldedHistory(), { role: "user", content: this.#userTurn() }];
  }

  #foldedHistory() {
    let program = "";
    return this.chat.history.map((turn) => {
      if (turn.role !== "assistant") return turn;
      // mergeStatements returns "" when nothing parses; keep the raw text then.
      program = mergeStatements(program, turn.content) || turn.content;
      return { role: "assistant", content: program };
    });
  }

  /** What the user asked, plus what an @ToAssistant click carried (form values, context). */
  #userTurn() {
    const { message, context, formState } = this.chat;
    const attached = { context, formState };
    const hasAttachment = Object.values(attached).some((value) => value !== undefined && value !== null);
    return hasAttachment ? `${message}\n\nSent with this message from the UI:\n${JSON.stringify(attached)}` : message;
  }
}

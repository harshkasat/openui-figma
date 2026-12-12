import { ModelConversation } from "./ModelConversation.mjs";

/** Answers with a model: system prompt from the widget's library, text deltas from the Gateway. */
export class LiveAnswerer {
  /**
   * @param client Anything with `streamText(messages, signal)` returning an async iterable of text.
   * @param librarySpec Anything with `load()` resolving to the library's prompt spec.
   * @param promptBuilder Anything with `build(spec, { isFollowUp })` returning the system prompt.
   */
  constructor(client, librarySpec, promptBuilder) {
    this.client = client;
    this.librarySpec = librarySpec;
    this.promptBuilder = promptBuilder;
  }

  /** @returns `{ mode, source, chunks }`. A follow-up is asked for in edit mode, so it is a patch. */
  async answer(chat, signal) {
    const conversation = new ModelConversation(chat);
    const { isFollowUp } = conversation;
    const systemPrompt = this.promptBuilder.build(await this.librarySpec.load(), { isFollowUp });
    const messages = [{ role: "system", content: systemPrompt }, ...conversation.toModelMessages()];
    return {
      mode: isFollowUp ? "patch" : "full",
      source: "live",
      chunks: this.client.streamText(messages, signal),
    };
  }
}

import { setTimeout as delay } from "node:timers/promises";
import { ModelConversation } from "./ModelConversation.mjs";

/**
 * Answers from recordings, streamed in small delayed chunks like a model would. No model, no key.
 * A prompt no recording matches is echoed back as a small UI.
 */
export class ReplayAnswerer {
  /** @param pace `{ chunkChars, delayMs }`: how the text is cut up and how fast it is sent. */
  constructor(catalog, pace = { chunkChars: 12, delayMs: 40 }) {
    this.catalog = catalog;
    this.pace = pace;
  }

  /** @returns `{ mode, source, chunks }`, the shape every answerer returns to the chat server. */
  async answer(chat) {
    // A request that names a recording gets exactly that one; an id the catalog does not know
    // (a widget built from an older catalog) falls back to matching the message.
    const recorded =
      (chat.recording && this.catalog.byId(chat.recording)) ??
      this.catalog.answerFor(chat.message, new ModelConversation(chat).program);
    const text = recorded?.text ?? this.#echo(chat.message, chat.context ?? chat.formState);
    return { mode: recorded?.mode ?? "full", source: "replay", chunks: this.#paced(text) };
  }

  async *#paced(text) {
    const { chunkChars, delayMs } = this.pace;
    for (let index = 0; index < text.length; index += chunkChars) {
      yield text.slice(index, index + chunkChars);
      await delay(delayMs);
    }
  }

  /** Shows what the widget sent, so an @ToAssistant round trip is visible. */
  #echo(message, context) {
    // JSON string literals are valid OpenUI Lang string literals.
    const lines = [
      "root = Stack([card])",
      "card = Card([header, said, details, demos])",
      'header = CardHeader("Replay server", "No model is running: this is a recorded answer.")',
      `said = TextContent(${JSON.stringify(`You said: ${message}`)})`,
      `details = TextContent(${JSON.stringify(`Received: ${JSON.stringify(context ?? null)}`)}, "small")`,
      "demos = Buttons([pollDemo, statsDemo, formDemo])",
      'pollDemo = Button("Poll", @ToAssistant("Show me a poll"), "secondary")',
      'statsDemo = Button("Stats", @ToAssistant("Show me stats"), "secondary")',
      'formDemo = Button("Form", @ToAssistant("Show me a form"), "secondary")',
    ];
    return lines.join("\n") + "\n";
  }
}

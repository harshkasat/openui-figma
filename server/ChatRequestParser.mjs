import { PublicError } from "./PublicError.mjs";

/** A request the client got wrong. */
export class ChatRequestError extends PublicError {
  constructor(code, message, httpStatus = 400) {
    super(code, message, httpStatus);
  }
}

/**
 * Validates the untrusted body of POST /chat and enforces the caps.
 * Returns `{ message, recording, context, formState, history }`; `history` is the turns before
 * `message`, `recording` the catalog id the request asks to be played (optional).
 */
export class ChatRequestParser {
  constructor(maxMessages, maxMessageChars) {
    this.maxMessages = maxMessages;
    this.maxMessageChars = maxMessageChars;
  }

  parse(text) {
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      throw new ChatRequestError("invalid_request", "Body must be JSON.");
    }
    if (typeof body?.message !== "string") {
      throw new ChatRequestError("invalid_request", 'Expected {"message": string}.');
    }
    this.#checkLength(body.message);
    if (body.recording !== undefined && (typeof body.recording !== "string" || body.recording.length > 200)) {
      throw new ChatRequestError("invalid_request", '"recording" must be a catalog id.');
    }
    return {
      message: body.message,
      recording: body.recording || undefined,
      context: body.context,
      formState: body.formState,
      history: this.#parseHistory(body.messages),
    };
  }

  #parseHistory(messages) {
    if (messages === undefined || messages === null) return [];
    if (!Array.isArray(messages)) {
      throw new ChatRequestError("invalid_request", '"messages" must be an array of earlier turns.');
    }
    if (messages.length > this.maxMessages) {
      throw new ChatRequestError(
        "too_many_messages",
        `This conversation is longer than ${this.maxMessages} messages. Start a new one.`,
      );
    }
    return messages.map((turn) => {
      const { role, content } = turn ?? {};
      if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content.trim()) {
        throw new ChatRequestError(
          "invalid_request",
          'Each of "messages" must be { role: "user" | "assistant", content: non-empty string }.',
        );
      }
      this.#checkLength(content);
      return { role, content };
    });
  }

  #checkLength(text) {
    if (text.length > this.maxMessageChars) {
      throw new ChatRequestError("message_too_long", `A message is longer than ${this.maxMessageChars} characters.`);
    }
  }
}

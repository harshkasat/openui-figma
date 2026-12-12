import { mergeStatements } from "@openuidev/lang-core";
import type { StreamBridge } from "../stream/StreamBridge";
import type { StreamMeta } from "../stream/protocol";

/** Where a conversation reads and writes: the widget's synced state. */
export interface ConversationState {
  /** The program on screen and the request that produced it (the history sent to the server). */
  readonly source: string;
  readonly prompt: string;
  setPrompt(prompt: string): void;
  setSource(source: string): void;
  setIsStreaming(isStreaming: boolean): void;
  /** True while a request is out and the server has not started answering (a model thinking). */
  setIsWaiting(isWaiting: boolean): void;
  /** Called with the time of each batch, so a stream whose client vanished can be detected. */
  setStreamBeat(time: number): void;
  setError(message: string): void;
  /** Whether the last answer came from a model ("live") or a recording ("replay"). */
  setAnswerSource(source: StreamMeta["source"]): void;
  /** A whole new program is coming: forget the old program's state. */
  startProgram(): void;
}

/**
 * Sends a message to the server and streams the OpenUI Lang answer into state
 * (server/PROTOCOL.md). A `full` answer replaces the UI line by line. A `patch` answer keeps the
 * current UI and its state on screen and is merged in when the stream has ended.
 */
export class Conversation {
  constructor(
    private readonly bridge: StreamBridge,
    private readonly url: string,
    private readonly state: ConversationState,
  ) {}

  /** Ask for a change to the UI on screen (or a first UI, when there is none). */
  send(message: string, extra: Record<string, unknown> = {}): Promise<void> {
    return this.request(message, extra, this.state.source.trim() !== "");
  }

  /**
   * Play a recorded answer from the server's catalog: what an example chip does. The server
   * answers from the recording at once, even when it has a model (PROTOCOL.md, `recording`).
   * @param recording `"<recording id>"` starts that demo; `"<recording id>/<follow-up id>"`
   *   changes the UI on screen with that demo's recorded patch.
   * @param prompt The words the chip stands for: shown as the prompt and kept as history.
   */
  play(recording: string, prompt: string): Promise<void> {
    const isFollowUp = recording.includes("/") && this.state.source.trim() !== "";
    return this.request(prompt, { recording }, isFollowUp);
  }

  private async request(message: string, extra: Record<string, unknown>, followUp: boolean) {
    const current = this.state.source;
    // One assistant turn holding the current program is all the history the server needs.
    const messages = followUp
      ? [
          { role: "user", content: this.state.prompt },
          { role: "assistant", content: current },
        ]
      : [];
    let mode: StreamMeta["mode"] | null = null;
    let received = "";
    let isWaiting = false;
    // Written only when it changes: every synced write redraws the widget for everyone.
    const setIsWaiting = (next: boolean) => {
      if (next !== isWaiting) this.state.setIsWaiting((isWaiting = next));
    };
    const begin = (meta: StreamMeta) => {
      setIsWaiting(false);
      mode = meta.mode;
      this.state.setAnswerSource(meta.source);
      if (mode === "full") {
        this.state.startProgram();
        this.state.setSource("");
      }
    };

    this.state.setError("");
    this.state.setIsStreaming(true);
    this.state.setStreamBeat(Date.now());
    try {
      await this.bridge.stream(
        { url: this.url, body: { ...extra, message, messages } },
        {
          // No answer yet. The beat keeps other clients from taking this stream for a dead one.
          onWaiting: () => {
            setIsWaiting(true);
            this.state.setStreamBeat(Date.now());
          },
          onMeta: begin,
          onLines: (lines) => {
            // A server that sends no headers is treated as sending whole programs.
            if (mode === null) begin({ mode: "full", source: "replay" });
            received += lines.join("\n") + "\n";
            // Each batch of completed lines is one synced write: collaborators see it build up.
            if (mode === "full") this.state.setSource(received);
            this.state.setStreamBeat(Date.now());
          },
        },
      );
      // Only a patch that arrived completely is merged; a broken one leaves the UI as it was.
      if (mode === "patch") this.state.setSource(mergeStatements(current, received));
      this.state.setPrompt(message);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.state.setError(`Request to ${this.url} failed: ${reason}`);
    } finally {
      setIsWaiting(false);
      this.state.setIsStreaming(false);
    }
  }
}

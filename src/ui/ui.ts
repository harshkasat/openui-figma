// Runs inside the hidden iframe (a real browser context): streams the response and posts each
// completed line to the widget.
import { LineBuffer } from "../stream/LineBuffer";
import type { StreamRequest, UiToWidgetMessage, WidgetToUiMessage } from "../stream/protocol";

/** A recording answers at once; an answer that takes longer than this is a model thinking. */
const WAITING_AFTER_MS = 1500;
/** How often the widget is told the request is still alive (it treats 20 s of silence as dead). */
const WAITING_BEAT_MS = 10_000;

class StreamClient {
  constructor(private readonly post: (message: UiToWidgetMessage) => void) {}

  async run(request: StreamRequest): Promise<void> {
    const stopWaitingBeat = this.startWaitingBeat();
    try {
      // No timeout here: the server ends a request that takes too long (504, PROTOCOL.md).
      const response = await fetch(request.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request.body),
      });
      stopWaitingBeat();
      if (!response.ok || !response.body) throw new Error(await StreamClient.errorText(response));
      this.post({
        type: "meta",
        meta: {
          mode: response.headers.get("X-OpenUI-Mode") === "patch" ? "patch" : "full",
          source: response.headers.get("X-OpenUI-Source") === "live" ? "live" : "replay",
        },
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const buffer = new LineBuffer();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        this.postLines(buffer.push(decoder.decode(value, { stream: true })));
      }
      this.postLines(buffer.flush());
      this.post({ type: "done" });
    } catch (error) {
      this.post({ type: "error", message: error instanceof Error ? error.message : String(error) });
    } finally {
      stopWaitingBeat();
    }
  }

  /** Posts `waiting` until the returned function is called (when the answer starts or fails). */
  private startWaitingBeat(): () => void {
    let timer = setTimeout(() => {
      this.post({ type: "waiting" });
      timer = setInterval(() => this.post({ type: "waiting" }), WAITING_BEAT_MS);
    }, WAITING_AFTER_MS);
    // clearTimeout also stops an interval: timers share one id space in browsers.
    return () => clearTimeout(timer);
  }

  /** The server's own error message (server/PROTOCOL.md), or the status when there is none. */
  private static async errorText(response: Response): Promise<string> {
    const body = await response.json().catch(() => null);
    return body?.error?.message ?? `Server answered ${response.status}`;
  }

  /** One message per network chunk: lines that arrive together cause a single redraw. */
  private postLines(lines: string[]): void {
    if (lines.length > 0) this.post({ type: "lines", lines });
  }
}

const post = (message: UiToWidgetMessage) => parent.postMessage({ pluginMessage: message }, "*");
const client = new StreamClient(post);

window.onmessage = (event: MessageEvent) => {
  const message = event.data?.pluginMessage as WidgetToUiMessage | undefined;
  if (message?.type === "start") void client.run(message.request);
};

post({ type: "ready" });

import type { StreamMeta, StreamRequest, UiToWidgetMessage, WidgetToUiMessage } from "./protocol";

export interface StreamHandlers {
  /** Called, possibly several times, while the server has not started answering. */
  onWaiting?(): void;
  /** Called once before the first line with what the server says the answer is. */
  onMeta?(meta: StreamMeta): void;
  /** Called with each batch of completed lines. */
  onLines(lines: string[]): void;
}

/**
 * The widget side of streaming. Figma's sandbox `fetch` cannot stream, so a hidden iframe
 * (ui.html) reads the response with the browser's fetch and posts completed lines back.
 */
export class StreamBridge {
  /** A stream started in this sandbox is still running. */
  busy = false;
  private queue: Promise<unknown> = Promise.resolve();

  /**
   * @param html The iframe document: `__html__` in a widget.
   * @param beforeOpen Called before the iframe is taken for a stream (e.g. to let go of a window).
   */
  constructor(
    private readonly html: string,
    private readonly beforeOpen?: () => void,
  ) {}

  /**
   * Stream one request; the promise settles when the response ends. Hand the promise to Figma
   * (return it from the event handler, or `waitForTask`) so the widget stays alive until then.
   * There is one iframe, so requests run one after another.
   */
  stream(request: StreamRequest, handlers: StreamHandlers): Promise<void> {
    const run = () => this.open(request, handlers);
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private open(request: StreamRequest, handlers: StreamHandlers): Promise<void> {
    this.busy = true;
    this.beforeOpen?.();
    return new Promise<void>((resolve, reject) => {
      figma.showUI(this.html, { visible: false });
      figma.ui.onmessage = (message: UiToWidgetMessage) => {
        switch (message.type) {
          case "ready": {
            // The iframe announces itself, so the request is never posted before it listens.
            const start: WidgetToUiMessage = { type: "start", request };
            figma.ui.postMessage(start);
            break;
          }
          case "waiting":
            handlers.onWaiting?.();
            break;
          case "meta":
            handlers.onMeta?.(message.meta);
            break;
          case "lines":
            handlers.onLines(message.lines);
            break;
          case "done":
            figma.ui.close();
            resolve();
            break;
          case "error":
            figma.ui.close();
            reject(new Error(message.message));
            break;
        }
      };
    }).finally(() => {
      this.busy = false;
    });
  }
}

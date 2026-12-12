import type { UiToWidgetMessage, WidgetToUiMessage } from "../stream/protocol";

/**
 * The Handoff window: the plugin iframe, visible, showing the OpenUI Lang program on screen with
 * a copy button. It is the same document as the hidden streaming iframe (ui.html) in another
 * mode, and a widget has one iframe, so a stream that starts takes the window over (`dismiss`).
 */
export class HandoffWindow {
  private finish: (() => void) | null = null;

  /** @param html The iframe document: `__html__` in a widget. */
  constructor(private readonly html: string) {}

  /**
   * Show `program`. The promise settles when the window is closed with its Done button or taken
   * over; return it from the event handler so the widget stays alive while the window is open.
   */
  open(program: string): Promise<void> {
    this.dismiss();
    return new Promise<void>((resolve) => {
      this.finish = resolve;
      figma.showUI(this.html, { visible: true, width: 460, height: 540, title: "Handoff: OpenUI Lang" });
      figma.ui.onmessage = (message: UiToWidgetMessage) => {
        if (message.type === "ready") {
          const show: WidgetToUiMessage = { type: "handoff", program };
          figma.ui.postMessage(show);
        }
        if (message.type === "close") {
          figma.ui.close();
          this.dismiss();
        }
      };
    });
  }

  /** Stop waiting on an open window (something else is about to use the iframe). */
  dismiss(): void {
    this.finish?.();
    this.finish = null;
  }
}

/** Asks the server whether it has a live model (`GET /status`, server/PROTOCOL.md). */
export class ServerStatus {
  constructor(private readonly url: string) {}

  /** False when the server is in replay mode, unreachable, or this sandbox has no `fetch`. */
  async isLive(): Promise<boolean> {
    if (typeof fetch !== "function") return false;
    try {
      const response = await fetch(this.url);
      const status = (await response.json()) as { live?: unknown };
      return status?.live === true;
    } catch {
      return false;
    }
  }
}

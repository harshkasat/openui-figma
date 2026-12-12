import { ChatRequestError } from "./ChatRequestParser.mjs";
import { PublicError } from "./PublicError.mjs";

// Figma loads the widget iframe with a null origin, so every origin must be allowed.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Expose-Headers": "X-OpenUI-Mode, X-OpenUI-Source, Retry-After",
  "Access-Control-Allow-Private-Network": "true",
};

/**
 * The HTTP side (see PROTOCOL.md): routes, CORS, caps, rate limit, and writing an answer's
 * chunks to the response as they arrive. Where the answer comes from is the answerer's business.
 */
export class ChatServer {
  /**
   * @param deps.answerer `answer(chat, signal)` resolving to `{ mode, source, chunks }`
   *   (LiveAnswerer or ReplayAnswerer).
   * @param deps.status What GET /status returns.
   */
  constructor({ answerer, requestParser, rateLimiter, status, maxBodyBytes, trustProxy = false }) {
    this.answerer = answerer;
    this.requestParser = requestParser;
    this.rateLimiter = rateLimiter;
    this.status = status;
    this.maxBodyBytes = maxBodyBytes;
    this.trustProxy = trustProxy;
  }

  /** The listener for `http.createServer`. */
  handle = async (request, response) => {
    for (const [name, value] of Object.entries(CORS_HEADERS)) response.setHeader(name, value);
    const path = new URL(request.url ?? "/", "http://localhost").pathname;

    if (request.method === "OPTIONS") return void response.writeHead(204).end();
    if (request.method === "GET" && path === "/status") return this.#sendJson(response, 200, this.status);
    if (request.method === "POST" && path === "/chat") return this.#chat(request, response);
    this.#sendError(response, new PublicError("not_found", "Use POST /chat or GET /status.", 404));
  };

  async #chat(request, response) {
    // Set when the browser goes away before the answer is complete: stops the upstream read.
    const clientGone = new AbortController();
    response.on("close", () => {
      if (!response.writableFinished) clientGone.abort();
    });

    let chunks;
    try {
      const limit = this.rateLimiter.take(this.#clientIp(request));
      if (!limit.allowed) {
        response.setHeader("Retry-After", String(limit.retryAfterSeconds));
        throw new PublicError("rate_limited", "Too many requests. Wait a moment and try again.", 429);
      }
      const chat = this.requestParser.parse(await this.#readBody(request));
      console.log(`> ${chat.message.slice(0, 120)}`);

      const answer = await this.answerer.answer(chat, clientGone.signal);
      chunks = answer.chunks[Symbol.asyncIterator]();
      // Wait for the first chunk before committing to 200, so a refusal reaches the browser as
      // an error status and not as an empty answer.
      const first = await chunks.next();
      if (first.done) throw new PublicError("gateway_error", "The answer was empty.", 502);

      response.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
        "X-OpenUI-Mode": answer.mode,
        "X-OpenUI-Source": answer.source,
      });
      response.write(first.value);
    } catch (error) {
      await chunks?.return?.().catch(() => undefined);
      if (!clientGone.signal.aborted) this.#sendError(response, error);
      return;
    }

    try {
      // One write per chunk, so each leaves as it arrives.
      for (let next = await chunks.next(); !next.done; next = await chunks.next()) {
        if (clientGone.signal.aborted) break;
        response.write(next.value);
      }
      response.end();
    } catch (error) {
      // The status is already sent: cut the connection so the client sees a failed stream.
      if (!clientGone.signal.aborted) console.error(`[chat] stream failed: ${describe(error)}`);
      response.destroy();
    } finally {
      await chunks.return?.().catch(() => undefined);
    }
  }

  async #readBody(request) {
    const parts = [];
    let bytes = 0;
    for await (const chunk of request) {
      bytes += chunk.length;
      if (bytes > this.maxBodyBytes) throw new ChatRequestError("body_too_large", "Request body too large.", 413);
      parts.push(chunk);
    }
    return Buffer.concat(parts).toString("utf8");
  }

  /**
   * ponytail: behind a proxy every caller shares the proxy's address unless TRUST_PROXY=1, and
   * with it a direct caller can spoof x-forwarded-for. Good enough for a per-IP courtesy limit.
   */
  #clientIp(request) {
    const forwarded = this.trustProxy ? String(request.headers["x-forwarded-for"] ?? "") : "";
    return forwarded.split(",")[0].trim() || request.socket.remoteAddress || "unknown";
  }

  #sendError(response, error) {
    if (error instanceof PublicError) {
      return this.#sendJson(response, error.httpStatus, { error: { code: error.code, message: error.message } });
    }
    console.error(`[chat] unexpected failure: ${describe(error)}`);
    this.#sendJson(response, 500, { error: { code: "server_error", message: "The server failed to answer." } });
  }

  #sendJson(response, status, body) {
    response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify(body) + "\n");
  }
}

/** Error name and message only: never an object that might carry request headers. */
function describe(error) {
  return error instanceof Error ? `${error.name}: ${error.message}` : typeof error;
}

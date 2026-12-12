import { PublicError } from "./PublicError.mjs";

// The Gateway's error `type` values that mean "billing or quota", whatever the HTTP status.
const LIMIT_TYPES = new Set([
  "limit_exceeded",
  "promotion_blocked",
  "insufficient_balance",
  "org_blocked",
  "org_inactive",
  "enrollment_incomplete",
  "ERR_QUOTA_EXCEEDED",
  "ERR_BILLING_THRESHOLD_EXCEEDED",
  "ERR_FREE_MODEL_LIMIT",
]);
const AUTH_TYPES = new Set(["invalid_api_key", "authentication_error", "permission_error"]);

const PUBLIC = {
  gateway_auth: [502, "The live model rejected this server's key. The server owner needs to fix it."],
  gateway_limit: [503, "The live model has reached its usage limit. Try again later."],
  gateway_unreachable: [502, "The live model could not be reached."],
  gateway_timeout: [504, "The live model took too long to answer."],
  gateway_error: [502, "The live model failed to answer."],
};

/** An upstream failure reduced to what is safe to show. The upstream's own text never travels in it. */
export class GatewayError extends PublicError {
  constructor(code) {
    const [httpStatus, message] = PUBLIC[code];
    super(code, message, httpStatus);
  }

  /** Decide by the Gateway's error `type` first: every billing refusal arrives as a 429. */
  static fromUpstream(status, type) {
    if (AUTH_TYPES.has(type) || status === 401 || status === 403) return new GatewayError("gateway_auth");
    if (LIMIT_TYPES.has(type) || status === 429) return new GatewayError("gateway_limit");
    return new GatewayError("gateway_error");
  }
}

/**
 * Streaming chat completions against the OpenUI Gateway (OpenAI-compatible).
 *
 * The interface the chat route depends on is one method, so a stub can replace this class:
 * `streamText(messages, signal)` returns an async iterable of text deltas and throws GatewayError.
 */
export class OpenUIGatewayClient {
  /** @param options `{ apiKey, baseUrl, model, timeoutMs }` */
  constructor(options, fetchFn = fetch) {
    this.options = options;
    this.fetchFn = fetchFn;
  }

  /** @param signal Aborts the upstream request, for example when the browser goes away. */
  async *streamText(messages, signal) {
    const timeout = AbortSignal.timeout(this.options.timeoutMs);
    try {
      const response = await this.#request(messages, AbortSignal.any([signal, timeout]));
      if (!response.ok || !response.body) {
        const body = await response.text().catch(() => "");
        throw this.#upstreamError(response.status, parseJson(body)?.error);
      }
      for await (const data of sseData(response.body)) {
        if (data === "[DONE]") return;
        const chunk = parseJson(data);
        // The Gateway can refuse a streaming request inside the stream.
        if (chunk?.error) throw this.#upstreamError(undefined, chunk.error);
        const text = chunk?.choices?.[0]?.delta?.content;
        if (typeof text === "string" && text) yield text;
      }
    } catch (error) {
      throw this.#asGatewayError(error, signal, timeout);
    }
  }

  #request(messages, signal) {
    return this.fetchFn(`${this.options.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.options.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ model: this.options.model, messages, stream: true }),
      signal,
    });
  }

  /** Keeps GatewayErrors and the caller's own abort; everything else becomes a safe category. */
  #asGatewayError(error, callerSignal, timeout) {
    if (error instanceof GatewayError || callerSignal.aborted) return error;
    if (timeout.aborted) return new GatewayError("gateway_timeout");
    // fetch reports a connection it could not make, or lost, as a TypeError.
    console.error(`[gateway] request failed: ${error?.name ?? typeof error}`);
    return new GatewayError(error instanceof TypeError ? "gateway_unreachable" : "gateway_error");
  }

  /** Logs the Gateway's own explanation for the server owner; the browser gets only the category. */
  #upstreamError(httpStatus, error) {
    const status = httpStatus ?? (typeof error?.code === "number" ? error.code : undefined);
    const type = typeof error?.type === "string" ? error.type : undefined;
    const message = typeof error?.message === "string" ? this.#redact(error.message) : "(no message)";
    console.error(`[gateway] upstream error status=${status ?? "?"} type=${type ?? "?"}: ${message}`);
    return GatewayError.fromUpstream(status, type);
  }

  #redact(text) {
    return text
      .split(this.options.apiKey)
      .join("[key]")
      .replace(/\b[sp]k-[\w-]+/g, "[key]")
      .slice(0, 500);
  }
}

/** Untrusted upstream JSON, read defensively. */
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Yields the payload of each `data:` line; cancels the upstream read when the consumer stops. */
async function* sseData(body) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("data:")) yield line.slice(5).trim();
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

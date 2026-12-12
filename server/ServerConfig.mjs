/** Everything the server reads from the environment, with defaults. */
export class ServerConfig {
  static DEFAULT_BASE_URL = "https://api.thesys.dev/v1";
  /**
   * A free Gateway model (https://www.openui.com/cloud/gateway/models), so a new key works with
   * no credits. The Gateway docs' own example, "openai/gpt-5", is refused without credits.
   */
  static DEFAULT_MODEL = "google/gemini-4-hydrogen-free";

  constructor(env) {
    this.apiKey = env.THESYS_API_KEY?.trim() || undefined;
    this.model = env.OPENUI_MODEL?.trim() || ServerConfig.DEFAULT_MODEL;
    this.baseUrl = (env.OPENUI_BASE_URL?.trim() || ServerConfig.DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.port = positiveInt(env.PORT, 8787);
    this.host = env.HOST?.trim() || "127.0.0.1";
    this.trustProxy = env.TRUST_PROXY === "1";
    this.maxBodyBytes = positiveInt(env.CHAT_MAX_BODY_BYTES, 512 * 1024);
    this.maxMessages = positiveInt(env.CHAT_MAX_MESSAGES, 24);
    this.maxMessageChars = positiveInt(env.CHAT_MAX_MESSAGE_CHARS, 16_000);
    this.rateLimitMax = positiveInt(env.CHAT_RATE_LIMIT_MAX, 30);
    this.rateLimitWindowMs = positiveInt(env.CHAT_RATE_LIMIT_WINDOW_MS, 60_000);
    this.upstreamTimeoutMs = positiveInt(env.CHAT_UPSTREAM_TIMEOUT_MS, 120_000);
    Object.freeze(this);
  }

  static fromEnv(env = process.env) {
    return new ServerConfig(env);
  }

  /** True only when a Gateway key is configured. */
  get isLive() {
    return this.apiKey !== undefined;
  }
}

function positiveInt(raw, fallback) {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

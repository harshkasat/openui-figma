import { createServer } from "node:http";
import { ChatRequestParser } from "./ChatRequestParser.mjs";
import { ChatServer } from "./ChatServer.mjs";
import { LiveAnswerer } from "./LiveAnswerer.mjs";
import { OpenUIGatewayClient } from "./OpenUIGatewayClient.mjs";
import { RateLimiter } from "./RateLimiter.mjs";
import { RecordingCatalog } from "./RecordingCatalog.mjs";
import { RecordingFirstAnswerer } from "./RecordingFirstAnswerer.mjs";
import { ReplayAnswerer } from "./ReplayAnswerer.mjs";
import { SystemPromptBuilder } from "./SystemPromptBuilder.mjs";
import { WidgetLibrarySpec } from "./WidgetLibrarySpec.mjs";

/**
 * Composition root: builds the HTTP server for a config. With a key the answers come from the
 * Gateway (except requests that name a recording), without one from the recordings. `parts` replaces a dependency (tests pass stubs).
 * @returns an `http.Server` that is not listening yet.
 */
export function createChatServer(config, parts = {}) {
  const recorded = new ReplayAnswerer(parts.catalog ?? new RecordingCatalog(), parts.pace);
  const answerer = config.isLive
    ? new RecordingFirstAnswerer(
        recorded,
        new LiveAnswerer(
          parts.client ??
            new OpenUIGatewayClient({
              apiKey: config.apiKey,
              baseUrl: config.baseUrl,
              model: config.model,
              timeoutMs: config.upstreamTimeoutMs,
            }),
          parts.librarySpec ?? new WidgetLibrarySpec(),
          new SystemPromptBuilder(),
        ),
      )
    : recorded;

  const chatServer = new ChatServer({
    answerer,
    requestParser: new ChatRequestParser(config.maxMessages, config.maxMessageChars),
    rateLimiter: new RateLimiter(config.rateLimitMax, config.rateLimitWindowMs),
    status: config.isLive ? { live: true, model: config.model } : { live: false },
    maxBodyBytes: config.maxBodyBytes,
    trustProxy: config.trustProxy,
  });
  return createServer(chatServer.handle);
}

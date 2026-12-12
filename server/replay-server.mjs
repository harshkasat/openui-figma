// The widget's server (see PROTOCOL.md). Usage: npm run serve
// - No key: replays recorded OpenUI Lang answers, streamed in small chunks like a model would.
// - THESYS_API_KEY set (environment, or a .env file in the project root): asks a model through
//   the OpenUI Gateway, with a system prompt built from the widget's component library.
import { fileURLToPath } from "node:url";
import { createChatServer } from "./container.mjs";
import { ServerConfig } from "./ServerConfig.mjs";
import { WidgetLibrarySpec } from "./WidgetLibrarySpec.mjs";

/** The settings for this process. Variables already in the environment win over the .env file. */
function readEnvironment() {
  // Under `node --test` the server always replays: a test run must never call (or bill) a model.
  if (process.env.NODE_TEST_CONTEXT) return { ...process.env, THESYS_API_KEY: "" };
  try {
    process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
  } catch {
    // No .env file (or a Node older than 20.12): the environment alone decides.
  }
  return process.env;
}

const config = ServerConfig.fromEnv(readEnvironment());
const librarySpec = new WidgetLibrarySpec();
// Fail early and visibly when live mode cannot build its prompt (the error is logged by load()).
if (config.isLive) librarySpec.load().catch(() => undefined);

createChatServer(config, { librarySpec }).listen(config.port, config.host, () => {
  const mode = config.isLive ? `live, model ${config.model}` : "replay, no key";
  console.log(`OpenUI server (${mode}) on http://localhost:${config.port}/chat`);
});

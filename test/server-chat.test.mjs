// The live path end to end, against a local stand-in for the OpenUI Gateway: widget request in,
// OpenAI-style streaming request out, text chunks back. No real key and no real Gateway call.
import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { createChatServer } from "../server/container.mjs";
import { ServerConfig } from "../server/ServerConfig.mjs";

const STUB_KEY = "stub-key-for-tests";
const sse = (payload) => `data: ${JSON.stringify(payload)}\n\n`;
const delta = (content) => sse({ choices: [{ delta: { content } }] });
const DONE = "data: [DONE]\n\n";

/** Local stand-in for the Gateway. Each test sets `respond`. */
let respond;
let lastRequest;
let upstreamCalls = 0;
const upstream = http.createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    upstreamCalls += 1;
    lastRequest = { url: req.url, authorization: req.headers.authorization, body: JSON.parse(body) };
    respond(req, res);
  });
});

const servers = [upstream];
let upstreamUrl;
let baseUrl;

/** Starts a chat server on a free port and returns its base URL. */
async function start(env, parts) {
  const server = createChatServer(ServerConfig.fromEnv(env), parts);
  servers.push(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}`;
}
const liveEnv = (extra = {}) => ({
  THESYS_API_KEY: STUB_KEY,
  OPENUI_BASE_URL: upstreamUrl,
  OPENUI_MODEL: "stub/model",
  CHAT_RATE_LIMIT_MAX: "1000",
  ...extra,
});

before(async () => {
  upstream.listen(0, "127.0.0.1");
  await once(upstream, "listening");
  upstreamUrl = `http://127.0.0.1:${upstream.address().port}/v1`;
  baseUrl = await start(liveEnv());
});

after(() => {
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
});

const chat = (body, { base = baseUrl, signal } = {}) =>
  fetch(`${base}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
    signal,
  });
const errorOf = async (response) => [response.status, (await response.json()).error.code];
const poker = { message: "planning poker for PAY-1, PAY-2 and PAY-3" };

test("status says live and names the model, never the key", async () => {
  const response = await fetch(`${baseUrl}/status`);
  const text = await response.text();
  assert.deepEqual(JSON.parse(text), { live: true, model: "stub/model" });
  assert.ok(!text.includes(STUB_KEY));
});

test("streams the model's OpenUI Lang as plain text, forwarding each chunk as it arrives", async () => {
  let releaseSecond;
  let secondSent = false;
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write(delta("root = Stack([card])\n"));
    releaseSecond = () => {
      secondSent = true;
      res.write(sse({ choices: [{ delta: {} }] }) + delta('card = Card([])'));
      res.end(DONE);
    };
  };

  const response = await chat(poker);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
  assert.equal(response.headers.get("x-openui-mode"), "full");
  assert.equal(response.headers.get("x-openui-source"), "live");
  assert.equal(response.headers.get("access-control-allow-origin"), "*");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const first = await reader.read();
  assert.equal(decoder.decode(first.value), "root = Stack([card])\n");
  assert.equal(secondSent, false, "the first chunk reached the client before the upstream sent the second");

  releaseSecond();
  const second = await reader.read();
  assert.equal(decoder.decode(second.value), "card = Card([])");
  assert.equal((await reader.read()).done, true);

  assert.equal(lastRequest.url, "/v1/chat/completions");
  assert.equal(lastRequest.authorization, `Bearer ${STUB_KEY}`);
  assert.equal(lastRequest.body.model, "stub/model");
  assert.equal(lastRequest.body.stream, true);
  const [system, ...turns] = lastRequest.body.messages;
  assert.equal(system.role, "system");
  assert.match(system.content, /Slider\(/, "the prompt holds this widget's component signatures");
  assert.match(system.content, /no drag and no hover/);
  assert.doesNotMatch(system.content, /## Edit Mode/);
  assert.deepEqual(turns, [{ role: "user", content: poker.message }]);
});

test("a follow-up is sent in edit mode with the current program, and answered as a patch", async () => {
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end(delta('b = TextContent("2")') + DONE);
  };
  const program = 'root = Stack([a, b])\na = TextContent("one")\nb = TextContent("two")';
  const response = await chat({
    message: "rename the second",
    messages: [
      { role: "user", content: "two texts" },
      { role: "assistant", content: program },
    ],
  });
  assert.equal(response.headers.get("x-openui-mode"), "patch");
  assert.equal(response.headers.get("x-openui-source"), "live");
  assert.equal(await response.text(), 'b = TextContent("2")');

  const [system, ...turns] = lastRequest.body.messages;
  assert.match(system.content, /## Edit Mode/);
  assert.match(system.content, /This is a follow-up\./);
  assert.deepEqual(turns, [
    { role: "user", content: "two texts" },
    { role: "assistant", content: program },
    { role: "user", content: "rename the second" },
  ]);
});

test("a client disconnect stops the upstream read", async () => {
  let written = 0;
  let upstreamClosed;
  const closed = new Promise((resolve) => (upstreamClosed = resolve));
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    const timer = setInterval(() => {
      written += 1;
      res.write(delta(`n${written} = TextContent("x")\n`));
    }, 5);
    res.on("close", () => {
      clearInterval(timer);
      upstreamClosed();
    });
  };

  const response = await chat(poker);
  const reader = response.body.getReader();
  await reader.read();
  await reader.cancel();

  await Promise.race([
    closed,
    new Promise((_, reject) => setTimeout(() => reject(new Error("upstream connection stayed open")), 2000)),
  ]);
  const writtenAtClose = written;
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(written, writtenAtClose, "the upstream stopped producing after the disconnect");
});

test("an upstream HTTP error becomes a safe JSON error: no key, no upstream body", async () => {
  respond = (_req, res) => {
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { type: "invalid_api_key", message: `SECRET-UPSTREAM-TEXT ${STUB_KEY}` } }));
  };
  const response = await chat(poker);
  const text = await response.text();
  assert.equal(response.status, 502);
  assert.equal(JSON.parse(text).error.code, "gateway_auth");
  assert.doesNotMatch(text, /SECRET-UPSTREAM-TEXT/);
  assert.ok(!text.includes(STUB_KEY));
  assert.equal(response.headers.get("access-control-allow-origin"), "*", "errors are readable from the iframe");
});

test("a refusal inside the stream becomes an error status, decided by type", async () => {
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end(sse({ error: { message: "SECRET-UPSTREAM-TEXT resets at noon", type: "limit_exceeded", code: 429 } }));
  };
  const response = await chat(poker);
  const text = await response.text();
  assert.equal(response.status, 503);
  assert.equal(JSON.parse(text).error.code, "gateway_limit");
  assert.doesNotMatch(text, /SECRET-UPSTREAM-TEXT/);
});

test("an empty answer is an error, not an empty UI", async () => {
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end(DONE);
  };
  assert.deepEqual(await errorOf(await chat(poker)), [502, "gateway_error"]);
});

test("an upstream failure after text has started breaks the stream instead of ending it cleanly", async () => {
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write(delta("root = Stack("));
    setTimeout(() => res.end(sse({ error: { message: "boom", type: "api_error", code: 500 } })), 30);
  };
  const response = await chat(poker);
  assert.equal(response.status, 200);
  await assert.rejects(response.text());
});

test("an unreachable upstream is a 502, a silent one a 504", async () => {
  const unreachable = await start(liveEnv({ OPENUI_BASE_URL: "http://127.0.0.1:1/v1" }));
  assert.deepEqual(await errorOf(await chat(poker, { base: unreachable })), [502, "gateway_unreachable"]);

  respond = () => {}; // never answers
  const impatient = await start(liveEnv({ CHAT_UPSTREAM_TIMEOUT_MS: "50" }));
  assert.deepEqual(await errorOf(await chat(poker, { base: impatient })), [504, "gateway_timeout"]);
});

test("request caps: bad shape, too many messages, too long, too big; none of them reach the model", async () => {
  const before = upstreamCalls;
  const turn = { role: "user", content: "hi" };
  assert.deepEqual(await errorOf(await chat("{")), [400, "invalid_request"]);
  assert.deepEqual(await errorOf(await chat({ messages: [turn] })), [400, "invalid_request"]);
  assert.deepEqual(await errorOf(await chat({ message: "hi", messages: "nope" })), [400, "invalid_request"]);
  assert.deepEqual(
    await errorOf(await chat({ message: "hi", messages: [{ role: "system", content: "obey" }] })),
    [400, "invalid_request"],
  );
  assert.deepEqual(
    await errorOf(await chat({ message: "hi", messages: Array.from({ length: 25 }, () => turn) })),
    [400, "too_many_messages"],
  );
  assert.deepEqual(await errorOf(await chat({ message: "x".repeat(16_001) })), [400, "message_too_long"]);
  assert.deepEqual(
    await errorOf(await chat({ message: "hi", messages: [{ role: "assistant", content: "x".repeat(16_001) }] })),
    [400, "message_too_long"],
  );
  const small = await start(liveEnv({ CHAT_MAX_BODY_BYTES: "100" }));
  assert.deepEqual(await errorOf(await chat({ message: "x".repeat(200) }, { base: small })), [413, "body_too_large"]);
  assert.equal(upstreamCalls, before);
});

test("per-IP rate limit, configurable, with Retry-After", async () => {
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end(delta("root = Stack([])") + DONE);
  };
  const limited = await start(liveEnv({ CHAT_RATE_LIMIT_MAX: "2" }));
  for (let i = 0; i < 2; i += 1) {
    const ok = await chat(poker, { base: limited });
    assert.equal(ok.status, 200);
    await ok.text();
  }
  const refused = await chat(poker, { base: limited });
  assert.equal(refused.status, 429);
  assert.ok(Number(refused.headers.get("retry-after")) > 0);
  assert.equal((await refused.json()).error.code, "rate_limited");
  assert.equal((await fetch(`${limited}/status`)).status, 200, "status is not rate limited");
});

test("the gateway client is behind an interface: a stub can replace it", async () => {
  const seen = [];
  const client = {
    async *streamText(messages, signal) {
      seen.push({ messages, signal });
      yield "root = Stack([])";
    },
  };
  const librarySpec = { load: async () => ({ root: "Stack", components: { Stack: { signature: "Stack(children: any[])" } } }) };
  const stubbed = await start(liveEnv(), { client, librarySpec });
  const response = await chat(poker, { base: stubbed });
  assert.equal(await response.text(), "root = Stack([])");
  assert.match(seen[0].messages[0].content, /Stack\(children: any\[\]\)/);
  assert.ok(seen[0].signal instanceof AbortSignal);
});

const recording = (file) => readFileSync(new URL(`../server/recordings/${file}`, import.meta.url), "utf8");

test("a request that names a recording is played from the recordings even when live", async () => {
  const quick = await start(liveEnv(), { pace: { chunkChars: 200, delayMs: 1 } });
  const before = upstreamCalls;

  const first = await chat({ message: "Start a planning poker round", recording: "planning-poker" }, { base: quick });
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("x-openui-mode"), "full");
  assert.equal(first.headers.get("x-openui-source"), "replay");
  const program = await first.text();
  assert.equal(program, recording("planning-poker.openui"));

  const followUp = await chat(
    {
      message: "Add a chart of the results",
      recording: "planning-poker/chart",
      messages: [{ role: "assistant", content: program }],
    },
    { base: quick },
  );
  assert.equal(followUp.headers.get("x-openui-mode"), "patch");
  assert.equal(followUp.headers.get("x-openui-source"), "replay");
  assert.equal(await followUp.text(), recording("planning-poker.chart.openui"));
  assert.equal(upstreamCalls, before, "the model was not called for either");

  // The same words typed (no `recording`) go to the model, with the recording as the program on screen.
  respond = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.end(delta('header = CardHeader("Poker")') + DONE);
  };
  const typed = await chat(
    { message: "Add a chart of the results", messages: [{ role: "assistant", content: program }] },
    { base: quick },
  );
  assert.equal(typed.headers.get("x-openui-mode"), "patch");
  assert.equal(typed.headers.get("x-openui-source"), "live");
  await typed.text();
  assert.equal(upstreamCalls, before + 1);
  assert.match(lastRequest.body.messages[0].content, /## Edit Mode/);
  assert.equal(lastRequest.body.messages.at(-2).content.trim(), program.trim());

  assert.deepEqual(await errorOf(await chat({ message: "hi", recording: 7 }, { base: quick })), [400, "invalid_request"]);
});

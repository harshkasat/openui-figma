// The replay path (no key): recordings by keyword, the echo answer, recorded follow-up patches
// from recordings/catalog.json, and the old matching when there is no catalog.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createServer as createNetServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { after, before, test } from "node:test";
import { mergeStatements } from "@openuidev/lang-core";
import { createChatServer } from "../server/container.mjs";
import { RecordingCatalog } from "../server/RecordingCatalog.mjs";
import { ServerConfig } from "../server/ServerConfig.mjs";

const recordingsUrl = new URL("../server/recordings/", import.meta.url);
const recording = (file) => readFileSync(new URL(file, recordingsUrl), "utf8");
const hasCatalog = existsSync(new URL("catalog.json", recordingsUrl));

let server;
let baseUrl;

before(async () => {
  // No key. The limit is raised because these tests send more than 30 requests from one address.
  const config = ServerConfig.fromEnv({ CHAT_RATE_LIMIT_MAX: "10000" });
  server = createChatServer(config, { pace: { chunkChars: 12, delayMs: 1 } });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

const chat = (body) =>
  fetch(`${baseUrl}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

test("status says replay when there is no key", async () => {
  const response = await fetch(`${baseUrl}/status`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { live: false });
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
});

test("today's request ({ message } only) still streams the recording, in chunks, with CORS", async () => {
  const response = await chat({ message: "Show me stats" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.equal(response.headers.get("x-openui-mode"), "full");
  assert.equal(response.headers.get("x-openui-source"), "replay");
  assert.match(response.headers.get("access-control-expose-headers"), /X-OpenUI-Mode, X-OpenUI-Source/);

  let chunks = 0;
  let text = "";
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    chunks += 1;
    text += decoder.decode(chunk, { stream: true });
  }
  assert.ok(chunks > 5, `expected a streamed response, got ${chunks} chunk(s)`);
  assert.equal(text, recording("stats.openui"));
});

test("a prompt no recording matches is echoed back with what the widget sent", async () => {
  const response = await chat({ message: "Voting finished", context: [{ tabs: 2 }] });
  const text = await response.text();
  assert.equal(response.headers.get("x-openui-mode"), "full");
  assert.match(text, /^root = Stack\(\[card\]\)\n/);
  assert.ok(text.includes(JSON.stringify("You said: Voting finished")));
  assert.ok(text.includes("tabs"));
});

test("the preflight a null-origin iframe sends is answered", async () => {
  const response = await fetch(`${baseUrl}/chat`, {
    method: "OPTIONS",
    headers: { Origin: "null", "Access-Control-Request-Method": "POST" },
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
  assert.equal(response.headers.get("access-control-allow-headers"), "Content-Type");
});

test("bad requests and unknown paths get a JSON error", async () => {
  const notJson = await fetch(`${baseUrl}/chat`, { method: "POST", body: "{" });
  assert.equal(notJson.status, 400);
  assert.equal((await notJson.json()).error.code, "invalid_request");
  const noMessage = await chat({ prompt: "hi" });
  assert.equal(noMessage.status, 400);
  const elsewhere = await fetch(`${baseUrl}/nope`);
  assert.equal(elsewhere.status, 404);
  assert.equal((await elsewhere.json()).error.code, "not_found");
});

test("every catalog prompt gets its recording, and each follow-up a patch that merges", { skip: !hasCatalog }, async () => {
  const { recordings } = JSON.parse(recording("catalog.json"));
  for (const entry of recordings) {
    const first = await chat({ message: entry.prompt });
    assert.equal(first.headers.get("x-openui-mode"), "full", entry.id);
    const program = await first.text();
    assert.equal(program, recording(entry.file), entry.id);

    for (const followUp of entry.followUps ?? []) {
      // The program on screen is what tells the server which recording's follow-ups apply.
      const response = await chat({ message: followUp.prompt, messages: [{ role: "assistant", content: program }] });
      assert.equal(response.headers.get("x-openui-mode"), "patch", `${entry.id}/${followUp.id}`);
      assert.equal(response.headers.get("x-openui-source"), "replay");
      const patch = await response.text();
      assert.equal(patch, recording(followUp.file));
      const merged = mergeStatements(program, patch);
      assert.match(merged, /^root = /m, "the merged program still has a root");
      assert.notEqual(merged, mergeStatements(program, ""), "the patch changed the program");

      // A second follow-up still applies after the first changed the program on screen.
      for (const next of entry.followUps) {
        const again = await chat({ message: next.prompt, messages: [{ role: "assistant", content: merged }] });
        assert.equal(again.headers.get("x-openui-mode"), "patch", `${entry.id}/${followUp.id} then ${next.id}`);
        await again.text();
      }

      // The same words without history start fresh: there is nothing on screen to patch.
      const fresh = await chat({ message: followUp.prompt });
      assert.equal(fresh.headers.get("x-openui-mode"), "full");
      await fresh.text();
    }
  }
});

test("a follow-up no recorded patch matches falls back to a whole answer", { skip: !hasCatalog }, async () => {
  const { recordings } = JSON.parse(recording("catalog.json"));
  const entry = recordings.find((candidate) => (candidate.followUps ?? []).length > 0);
  const response = await chat({
    message: "zzz unrelated zzz",
    messages: [
      { role: "user", content: entry.prompt },
      { role: "assistant", content: recording(entry.file) },
    ],
  });
  assert.equal(response.headers.get("x-openui-mode"), "full");
  assert.match(await response.text(), /Replay server/);
});

test("without catalog.json the old keyword matching is used", () => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "openui-recordings-"));
  for (const name of ["poll", "stats", "form"]) {
    copyFileSync(new URL(`${name}.openui`, recordingsUrl), path.join(directory, `${name}.openui`));
  }
  const catalog = new RecordingCatalog(pathToFileURL(directory + path.sep));
  assert.deepEqual(catalog.answerFor("Let us VOTE"), { text: recording("poll.openui"), mode: "full" });
  assert.equal(catalog.answerFor("a chart of signups").text, recording("stats.openui"));
  assert.equal(catalog.answerFor("beta invite").text, recording("form.openui"));
  assert.equal(catalog.answerFor("hello"), undefined);
  assert.equal(catalog.answerFor("poll", recording("form.openui")).mode, "full");
});

test("a recording asked for by id is played whatever the message says", { skip: !hasCatalog }, async () => {
  const whole = await chat({ message: "anything", recording: "retro" });
  assert.equal(whole.headers.get("x-openui-mode"), "full");
  assert.equal(await whole.text(), recording("retro.openui"));

  const patch = await chat({ message: "anything", recording: "retro/anonymous" });
  assert.equal(patch.headers.get("x-openui-mode"), "patch");
  assert.equal(await patch.text(), recording("retro.anonymous.openui"));

  // An id the catalog does not know falls back to matching the message.
  const stale = await chat({ message: "Show me a poll", recording: "gone" });
  assert.equal(stale.headers.get("x-openui-mode"), "full");
  assert.equal(await stale.text(), recording("poll.openui"));
});

/** A port that is free right now, so parallel test runs do not collide on a fixed one. */
async function freePort() {
  const probe = createNetServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  probe.close();
  await once(probe, "close");
  return port;
}

test("started by a test run, the server never goes live even with a key in the environment", async (t) => {
  const port = await freePort();
  const child = spawn(process.execPath, ["server/replay-server.mjs"], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, PORT: String(port), THESYS_API_KEY: "stub-key-not-real" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => child.kill());
  const banner = await Promise.race([
    once(child.stdout, "data").then(([data]) => String(data)),
    once(child, "exit").then(([code]) => assert.fail(`the server exited with code ${code} before listening`)),
  ]);
  assert.match(banner, /replay/);
  const response = await fetch(`http://127.0.0.1:${port}/status`);
  assert.deepEqual(await response.json(), { live: false });
});

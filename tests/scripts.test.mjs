import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  chatUrl,
  readToken,
} from "../plugins/e2e/skills/use-e2e-cloud/scripts/test-endpoint.mjs";

const SCRIPTS = fileURLToPath(
  new URL("../plugins/e2e/skills/use-e2e-cloud/scripts/", import.meta.url),
);
const TOKEN = "made-up-token-123";

function runScript(name, args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(SCRIPTS, name), ...args]);
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (code) => resolve({ code, output }));
  });
}

function writeTemporary(name, text) {
  const path = join(mkdtempSync(join(tmpdir(), "e2e-skill-")), name);
  writeFileSync(path, text);
  return path;
}

async function withModel(status, body, run) {
  const requests = [];
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    requests.push({
      path: request.url,
      token: request.headers.authorization,
      body: JSON.parse(text),
    });
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    return {
      ...(await run(`http://127.0.0.1:${server.address().port}/v1`)),
      requests,
    };
  } finally {
    server.close();
  }
}

const tokenFile = writeTemporary(
  "token.json",
  JSON.stringify({ items: [{ auth_token: TOKEN }] }),
);
const testEndpoint = (url) =>
  runScript("test-endpoint.mjs", [
    "--url",
    url,
    "--model",
    "my-model",
    "--token-file",
    tokenFile,
  ]);

test("test-endpoint passes when the model answers", async () => {
  const reply = {
    model: "my-model",
    choices: [{ message: { content: "ready" } }],
    usage: { completion_tokens: 1 },
  };
  const { code, output, requests } = await withModel(200, reply, testEndpoint);
  assert.equal(code, 0, output);
  assert.match(output, /OK: the model answered/);
  assert.equal(requests[0].path, "/v1/chat/completions");
  assert.equal(requests[0].token, `Bearer ${TOKEN}`);
  assert.equal(requests[0].body.model, "my-model");
});

test("test-endpoint explains a refused token and never prints it", async () => {
  const { code, output } = await withModel(
    401,
    `bad token ${TOKEN}`,
    testEndpoint,
  );
  assert.equal(code, 1);
  assert.match(output, /auth token from "e2ectl token create"/);
  assert.ok(!output.includes(TOKEN));
});

test("test-endpoint fails on an empty reply and on a web page", async () => {
  const empty = await withModel(
    200,
    { choices: [{ message: { content: "" } }] },
    testEndpoint,
  );
  assert.equal(empty.code, 1);
  const page = await withModel(200, "<html></html>", testEndpoint);
  assert.equal(page.code, 1);
  assert.match(page.output, /Check the address/);
});

test("test-endpoint refuses to send a token without https", async () => {
  const { code, output } = await testEndpoint("http://models.example.com/v1");
  assert.equal(code, 2);
  assert.match(output, /https/);
});

test("test-endpoint reads both kinds of token file and completes the address", () => {
  assert.equal(readToken("plain\n"), "plain");
  assert.equal(readToken('{"items":[{"key":"factory-key"}]}'), "factory-key");
  assert.equal(chatUrl("https://a.b/v1/"), "https://a.b/v1/chat/completions");
  assert.equal(chatUrl("https://a.b"), "https://a.b/v1/chat/completions");
  assert.equal(
    chatUrl("https://a.b/v1/chat/completions"),
    "https://a.b/v1/chat/completions",
  );
});

const chat = (question, answer) =>
  JSON.stringify({
    messages: [
      { role: "user", content: question },
      { role: "assistant", content: answer },
    ],
  });
const checkDataset = (lines) =>
  runScript("check-dataset.mjs", [
    writeTemporary("train.jsonl", lines.join("\n")),
  ]);

test("check-dataset accepts a good file", async () => {
  const { code, output } = await checkDataset(
    Array.from({ length: 60 }, (_, i) => chat(`q${i}`, `a${i}`)),
  );
  assert.equal(code, 0, output);
  assert.match(output, /Examples: 60\. Format: chat/);
  assert.doesNotMatch(output, /WARNING/);
});

test("check-dataset names the bad lines and never prints the data", async () => {
  const { code, output } = await checkDataset([
    chat("private words", "ok"),
    "{broken",
    chat("private words", " "),
  ]);
  assert.equal(code, 1);
  assert.match(output, /not valid JSON\. 1 line\(s\): 2/);
  assert.match(output, /assistant message is empty\. 1 line\(s\): 3/);
  assert.ok(!output.includes("private words"));
});

test("check-dataset refuses mixed formats, warns on repeats, and handles an empty file", async () => {
  const mixed = await checkDataset([
    chat("a", "b"),
    JSON.stringify({ text: "plain" }),
  ]);
  assert.equal(mixed.code, 1);
  assert.match(mixed.output, /mixes formats/);
  const repeated = await checkDataset([chat("a", "b"), chat("a", "b")]);
  assert.match(repeated.output, /repeats an earlier line\. 1 line\(s\): 2/);
  assert.equal((await checkDataset([""])).code, 1);
});

test("check-dataset accepts the ShareGPT style, and finds an empty question", async () => {
  const turns = [
    { from: "human", value: "hi" },
    { from: "gpt", value: "hello" },
  ];
  const good = await checkDataset([JSON.stringify({ conversations: turns })]);
  assert.equal(good.code, 0, good.output);
  assert.match(good.output, /Format: conversations/);

  const bad = await checkDataset([chat("", "answer")]);
  assert.equal(bad.code, 1);
  assert.match(bad.output, /a user or assistant message is empty/);
});

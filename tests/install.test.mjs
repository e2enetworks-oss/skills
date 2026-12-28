import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const INSTALLER = readFileSync(join(REPO, "scripts/install.sh"), "utf8");
const SKILL = ".agents/skills/use-e2e-cloud/SKILL.md";

// What GitHub would send: this repo inside one top folder.
const ARCHIVE = join(
  mkdtempSync(join(tmpdir(), "e2e-archive-")),
  "skills.tar.gz",
);
execFileSync("tar", [
  "-czf",
  ARCHIVE,
  "-C",
  join(REPO, ".."),
  ...["scripts", "plugins"].map((folder) =>
    join(REPO.split("/").at(-2), folder),
  ),
]);

// Runs the installer the way "curl | bash" does, in a new empty home folder that has Cursor.
// The setup script is the real one. npm, curl and e2ectl are stand-ins that write down how
// they were called, so nothing is downloaded or installed. No terminal is attached.
async function install({
  args = [],
  home = mkdtempSync(join(tmpdir(), "e2e-install-")),
  node = `exec "${process.execPath}" "$@"`,
  npm = "exit 0",
  curl = `cat "${ARCHIVE}"`,
  script = INSTALLER,
} = {}) {
  const bin = join(home, "bin");
  const log = join(home, "calls.log");
  const temporary = join(home, "tmp");
  for (const folder of [bin, temporary, join(home, ".cursor")]) {
    mkdirSync(folder, { recursive: true });
  }
  const program = (name, body) => {
    writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  if (node) program("node", node);
  program(
    "npm",
    `if [ "$1" = prefix ]; then echo "${home}"; exit 0; fi\necho "npm $*" >> "${log}"\n${npm}`,
  );
  program("curl", `echo "curl $*" >> "${log}"\n${curl}`);
  program("e2ectl", `echo "e2ectl $*" >> "${log}"\necho 9.9.9`);

  const child = spawn("/bin/bash", ["-s", "--", ...args], {
    detached: true,
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin`, TMPDIR: temporary },
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  child.stdin.end(script);
  const code = await new Promise((resolve) => child.on("close", resolve));
  return {
    calls: existsSync(log) ? readFileSync(log, "utf8") : "",
    code,
    hasSkill: existsSync(join(home, SKILL)),
    home,
    leftovers: readdirSync(temporary),
    output,
  };
}

test("adds the skill and the MCP servers, then installs the latest e2ectl", async () => {
  const { calls, code, hasSkill, home, leftovers, output } = await install({
    args: ["--yes"],
  });
  assert.equal(code, 0, output);
  assert.equal(hasSkill, true);
  const { mcpServers } = JSON.parse(
    readFileSync(join(home, ".cursor/mcp.json"), "utf8"),
  );
  assert.deepEqual(Object.keys(mcpServers), ["e2e-docs", "e2e-pricing"]);
  assert.match(calls, /npm install --global .*@e2enetworks-oss\/e2ectl@latest/);
  assert.ok(
    output.indexOf("Added skill") < output.indexOf("Installed e2ectl 9.9.9"),
  );
  assert.match(output, /To sign in later, run: e2ectl configure/);
  assert.doesNotMatch(calls, /e2ectl configure/);
  assert.deepEqual(leftovers, []);
});

test("passes the options on", async () => {
  const { home, output } = await install({
    args: ["--agent", "antigravity", "--yes", "--no-mcp"],
  });
  assert.match(output, /Added skill/);
  assert.equal(existsSync(join(home, ".gemini/config/mcp_config.json")), false);
  assert.equal(existsSync(join(home, ".cursor/mcp.json")), false);
});

test("shows the status and removes everything again, without touching e2ectl", async () => {
  const { home } = await install({ args: ["--yes"] });
  writeFileSync(join(home, "calls.log"), "");

  const status = await install({ args: ["--status"], home });
  assert.match(
    status.output,
    /Cursor: skill \d+\.\d+\.\d+; e2e-docs added; e2e-pricing added/,
  );
  const removed = await install({ args: ["--remove", "--yes"], home });
  assert.equal(removed.code, 0, removed.output);
  assert.equal(removed.hasSkill, false);
  assert.doesNotMatch(removed.calls, /npm|e2ectl/);
});

test("only looks with --dry-run", async () => {
  const { calls, code, hasSkill, output } = await install({
    args: ["--dry-run"],
  });
  assert.equal(code, 0, output);
  assert.match(output, /Nothing was changed/);
  assert.equal(hasSkill, false);
  assert.doesNotMatch(calls, /npm/);
});

test("changes nothing without a terminal or --yes", async () => {
  const { calls, code, output } = await install();
  assert.equal(code, 1);
  assert.match(output, /Nothing was changed/);
  assert.equal(calls, "");
});

for (const [name, node] of [
  ["Node.js 20", "echo 20"],
  ["no Node.js", null],
]) {
  test(`changes nothing with ${name}, and says what to do`, async () => {
    const { calls, code, output } = await install({ args: ["--yes"], node });
    assert.equal(code, 1);
    assert.match(output, /needs Node\.js 24 or later/);
    assert.match(output, /claude plugin install e2e@e2enetworks/);
    assert.equal(calls, "");
  });
}

test("changes nothing when the skill cannot be downloaded", async () => {
  const { calls, code, hasSkill, leftovers, output } = await install({
    args: ["--yes"],
    curl: "exit 22",
  });
  assert.equal(code, 1);
  assert.match(output, /could not be downloaded/);
  assert.equal(hasSkill, false);
  assert.doesNotMatch(calls, /npm/);
  assert.deepEqual(leftovers, []);
});

test("does not install e2ectl when the agent name is wrong", async () => {
  const { calls, code, output } = await install({
    args: ["--yes", "--agent", "nope"],
  });
  assert.equal(code, 1);
  assert.match(output, /There is no agent "nope"/);
  assert.doesNotMatch(calls, /npm/);
});

test("still installs e2ectl when one agent's settings cannot be changed, and reports it", async () => {
  const home = mkdtempSync(join(tmpdir(), "e2e-install-"));
  mkdirSync(join(home, ".cursor"));
  writeFileSync(join(home, ".cursor/mcp.json"), "{ not json");
  const { calls, code, hasSkill, output } = await install({
    args: ["--yes"],
    home,
  });
  assert.equal(code, 3);
  assert.match(output, /Failed: MCP servers in Cursor/);
  assert.equal(hasSkill, true);
  assert.match(calls, /npm install/);
});

test("keeps the skill and does not suggest sudo when npm fails", async () => {
  const { code, hasSkill, output } = await install({
    args: ["--yes"],
    npm: "exit 1",
  });
  assert.equal(code, 1);
  assert.match(output, /Do not use sudo/);
  assert.equal(hasSkill, true);
});

test("does nothing when the download of the installer is cut short", async () => {
  for (const share of [0.3, 0.6, 0.95]) {
    const script = INSTALLER.slice(0, Math.floor(INSTALLER.length * share));
    const { calls, hasSkill } = await install({ args: ["--yes"], script });
    assert.equal(calls, "", `ran something at ${share}`);
    assert.equal(hasSkill, false);
  }
});

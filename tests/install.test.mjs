import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const INSTALLER = readFileSync(
  fileURLToPath(new URL("../scripts/install.sh", import.meta.url)),
  "utf8",
);

// Runs the installer the way "curl | bash" does, with fake node, npm and e2ectl programs that
// only write down how they were called. No terminal is attached, and HOME is a new empty folder.
async function install({
  args = [],
  node = 24,
  npm = "exit 0",
  setupAgent = true,
  script = INSTALLER,
} = {}) {
  const home = mkdtempSync(join(tmpdir(), "e2e-install-"));
  const bin = join(home, "bin");
  const log = join(home, "calls.log");
  mkdirSync(bin);
  const program = (name, body) => {
    writeFileSync(
      join(bin, name),
      `#!/bin/bash\necho "${name} $*" >> "${log}"\n${body}\n`,
    );
    chmodSync(join(bin, name), 0o755);
  };
  if (node) program("node", `echo ${node}`);
  program(
    "npm",
    `if [ "$1" = prefix ]; then echo "${home}"; exit 0; fi\n${npm}`,
  );
  program(
    "e2ectl",
    `case "$*" in --version) echo 9.9.9 ;; "setup agent"*) exit ${setupAgent ? 0 : 2} ;; esac`,
  );

  const child = spawn("/bin/bash", ["-s", "--", ...args], {
    detached: true,
    env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` },
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  child.stdin.end(script);
  const code = await new Promise((resolve) => child.on("close", resolve));
  const calls = existsSync(log) ? readFileSync(log, "utf8") : "";
  return { code, output, calls };
}

test("installs the latest e2ectl and sets up the agents", async () => {
  const { code, output, calls } = await install({ args: ["--yes"] });
  assert.equal(code, 0, output);
  assert.match(calls, /npm install --global .*@e2enetworks-oss\/e2ectl@latest/);
  assert.match(calls, /^e2ectl setup agent --yes$/m);
  assert.match(output, /To sign in later, run: e2ectl configure/);
  assert.doesNotMatch(calls, /e2ectl configure/);
});

test("passes other options on", async () => {
  const { calls } = await install({
    args: ["--agent", "codex", "--yes", "--no-mcp"],
  });
  assert.match(calls, /^e2ectl setup agent --yes --agent codex --no-mcp$/m);
});

test("changes nothing without a terminal or --yes", async () => {
  const { code, output, calls } = await install();
  assert.equal(code, 1);
  assert.match(output, /Nothing was changed/);
  assert.doesNotMatch(calls, /npm install|e2ectl/);
});

for (const node of [20, null]) {
  test(`changes nothing with ${node ? `Node.js ${node}` : "no Node.js"}, and says what to do`, async () => {
    const { code, output, calls } = await install({ args: ["--yes"], node });
    assert.equal(code, 1);
    assert.match(output, /needs Node\.js 24 or later/);
    assert.match(output, /claude plugin install e2e@e2enetworks/);
    assert.doesNotMatch(calls, /npm install|e2ectl/);
  });
}

test("stops when npm fails, without suggesting sudo", async () => {
  const { code, output, calls } = await install({
    args: ["--yes"],
    npm: "exit 1",
  });
  assert.equal(code, 1);
  assert.match(output, /Do not use sudo/);
  assert.doesNotMatch(calls, /setup agent/);
});

test("says so when this e2ectl has no setup agent", async () => {
  const { code, output, calls } = await install({
    args: ["--yes"],
    setupAgent: false,
  });
  assert.equal(code, 1);
  assert.match(output, /does not have "setup agent" yet/);
  assert.doesNotMatch(calls, /setup agent --yes/);
});

test("does nothing when the download is cut short", async () => {
  for (const share of [0.3, 0.6, 0.95]) {
    const script = INSTALLER.slice(0, Math.floor(INSTALLER.length * share));
    const { calls } = await install({ args: ["--yes"], script });
    assert.equal(calls, "", `ran something at ${share}`);
  }
});

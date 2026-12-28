// Runs the installer the way "curl | bash" does, in an empty home folder. npm, curl and e2ectl are
// stand-ins, so nothing is downloaded or installed.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const INSTALLER = readFileSync(join(REPO, "scripts/install.sh"), "utf8");
const SHARED = ".agents/skills/use-e2e-cloud/SKILL.md";
const CLAUDE = ".claude/skills/use-e2e-cloud/SKILL.md";

let home;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "e2e-install-"));
  mkdirSync(join(home, "bin"));
  mkdirSync(join(home, ".claude"));
  execFileSync("tar", ["-czf", `${home}/s.tgz`, "-C", REPO, "./plugins"]);
  program("node", `exec "${process.execPath}" "$@"`);
  program("curl", `cat "${home}/s.tgz"`);
  program(
    "npm",
    `echo "npm $*" >> "${home}/calls"; [ "$1" != prefix ] || echo "${home}"`,
  );
  program("e2ectl", "echo 9.9.9");
});

afterEach(() => rmSync(home, { recursive: true }));

function program(name, body) {
  writeFileSync(join(home, "bin", name), `#!/bin/bash\n${body}\n`, {
    mode: 0o755,
  });
}

function install(...options) {
  const { status, stdout, stderr } = spawnSync(
    "/bin/bash",
    ["-s", "--", "--yes", ...options],
    {
      encoding: "utf8",
      env: { HOME: home, PATH: `${home}/bin:/usr/bin:/bin` },
      input: INSTALLER,
    },
  );
  return { code: status, output: stdout + stderr };
}

const has = (path) => existsSync(join(home, path));

test("adds the skill for every agent and installs the latest e2ectl", () => {
  const { code, output } = install();
  assert.equal(code, 0, output);
  assert.ok(has(SHARED) && has(CLAUDE));
  assert.match(readFileSync(join(home, "calls"), "utf8"), /e2ectl@latest/);
  assert.match(output, /Installed e2ectl 9\.9\.9/);
});

test("replaces copies from earlier versions and keeps a backup", () => {
  const old = join(home, ".codex/skills/use-e2e-cloud");
  mkdirSync(old, { recursive: true });
  writeFileSync(join(old, "SKILL.md"), "old e2ectl skill");

  assert.equal(install().code, 0);
  assert.equal(install().code, 0, "running it again works too");

  assert.equal(existsSync(old), false);
  assert.ok(has(SHARED) && has(".e2e/backups"));
});

test("--remove takes the skill out again", () => {
  install();
  assert.equal(install("--remove").code, 0);
  assert.ok(!has(SHARED) && !has(CLAUDE));
});

test("changes nothing when Node.js is too old or the download fails", () => {
  program("curl", "exit 22");
  assert.match(install().output, /could not be downloaded/);
  program("node", "echo 20");
  assert.match(install().output, /needs Node\.js 24/);
  assert.ok(!has(SHARED) && !has(CLAUDE));
});

test("names an option it does not know", () => {
  assert.match(install("--stauts").output, /There is no option --stauts/);
});

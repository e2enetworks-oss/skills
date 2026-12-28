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
  latestCli("10.0.0");
  signedIn(false);
});

afterEach(() => rmSync(home, { recursive: true }));

function program(name, body) {
  writeFileSync(join(home, "bin", name), `#!/bin/bash\n${body}\n`, {
    mode: 0o755,
  });
}

function latestCli(version) {
  program(
    "npm",
    `echo "npm $*" >> "${home}/calls"
case "$1" in prefix) echo "${home}" ;; view) echo ${version} ;; esac`,
  );
}

// "e2ectl project list" works only with a key that E2E accepts.
function signedIn(works) {
  program(
    "e2ectl",
    `[ "$1" = --version ] && echo 9.9.9 || exit ${works ? 0 : 3}`,
  );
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

test("leaves e2ectl alone when it is the latest version", () => {
  latestCli("9.9.9");
  assert.match(install().output, /e2ectl 9\.9\.9 is already installed/);
  assert.doesNotMatch(readFileSync(join(home, "calls"), "utf8"), /install/);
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

test("an update keeps the agents that were chosen the first time", () => {
  install();
  rmSync(join(home, ".agents"), { recursive: true });
  assert.match(install().output, /Updating the E2E skill/);
  assert.ok(has(CLAUDE) && !has(SHARED));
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

test("tries the saved key instead of trusting that it is there", () => {
  mkdirSync(join(home, ".e2e"));
  writeFileSync(join(home, ".e2e/config.json"), "{}");
  assert.match(install().output, /say: Set up E2E/);

  signedIn(true);
  assert.match(install().output, /TIR: signed in/);
});

test("--status shows the skill, e2ectl and sign-in", () => {
  assert.match(install("--status").output, /The skill is not installed/);
  install();
  const { code, output } = install("--status");
  assert.equal(code, 0, output);
  assert.match(output, /Skill \d+\.\d+\.\d+ in .*\.claude\/skills/);
  assert.match(output, /e2ectl 9\.9\.9\nTIR: not signed in/);
});

test("names an option it does not know", () => {
  assert.match(install("--stauts").output, /There is no option --stauts/);
});

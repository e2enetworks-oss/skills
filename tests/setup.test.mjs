import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it, mock } from "node:test";

import {
  exists,
  moveToBackup,
  readTextIfExists,
} from "../scripts/setup/files.mjs";
import { AgentSetupService } from "../scripts/setup/service.mjs";
import { LATEST_SKILL_FOLDER, isLatestSkill } from "../scripts/setup/skill.mjs";
import { hasProgram } from "../scripts/setup/system.mjs";

const { chmod, mkdir, readFile, stat, symlink, writeFile } = fs;

// Every test gets its own empty home folder and its own list of installed programs.
let home;
let programs;
let env;

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(tmpdir(), "e2e-setup-"));
  programs = [];
  env = {};
});

afterEach(async () => {
  await fs.rm(home, { recursive: true });
});

const system = () => ({
  env,
  hasProgram: (name) => programs.includes(name),
  home,
  now: () => new Date("2026-12-28T10:30:00Z"),
});
const service = () => new AgentSetupService(system());

async function setUp(...agents) {
  const setup = service();
  return await setup.apply(await setup.planSetup(agents));
}

async function takeOut(...agents) {
  const setup = service();
  return await setup.apply(await setup.planRemove(agents));
}

async function write(relativePath, text) {
  const filePath = path.join(home, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, text);
}

const read = (relativePath) => readFile(path.join(home, relativePath), "utf8");
const isGone = async (relativePath) =>
  !(await exists(path.join(home, relativePath)));
const readFileMode = async (filePath) => (await stat(filePath)).mode & 0o777;

const SHARED = ".agents/skills/use-e2e-cloud";
const BACKUPS = ".e2e/backups/2026-12-28T10-30-00";

describe("finding agents", () => {
  it("finds an agent by its program or by its folder", async () => {
    programs = ["claude"];
    await mkdir(path.join(home, ".cursor"));

    const found = service().installedAgents();

    assert.deepEqual(
      found.map((agent) => agent.id),
      ["claude-code", "cursor"],
    );
  });

  it("refuses to go on with no agent", async () => {
    await assert.rejects(setUp(), /No coding agent was found/);
  });
});

describe("the skill", () => {
  it("is copied once for the agents that share a folder", async () => {
    programs = ["codex"];

    const steps = await setUp("codex", "cursor");

    assert.partialDeepStrictEqual(steps[0], {
      action: "add",
      agents: ["codex", "cursor"],
      status: "done",
    });
    assert.equal(await isLatestSkill(path.join(home, SHARED)), true);
    assert.equal(await isGone(".claude/skills/use-e2e-cloud"), true);
  });

  it("is replaced when it differs, and the old copy is kept", async () => {
    await write(`${SHARED}/SKILL.md`, "my own e2ectl notes");

    const steps = await setUp("cursor");

    assert.partialDeepStrictEqual(steps[0], {
      action: "update",
      status: "done",
    });
    assert.equal(await isLatestSkill(path.join(home, SHARED)), true);
    assert.equal(
      await read(`${BACKUPS}/${SHARED}/SKILL.md`),
      "my own e2ectl notes",
    );
    assert.equal(await readFileMode(path.join(home, ".e2e/backups")), 0o700);
  });

  it("moves away copies from earlier installers, under both names", async () => {
    await write(".codex/skills/use-e2e-cloud/SKILL.md", "old e2ectl");
    await write(".cursor/skills/use-e2e/SKILL.md", "older e2ectl");
    await write(".config/opencode/skills/use-e2e-cloud/SKILL.md", "old e2ectl");

    await setUp("cursor");

    assert.equal(await isGone(".codex/skills/use-e2e-cloud"), true);
    assert.equal(await isGone(".cursor/skills/use-e2e"), true);
    assert.equal(await isGone(".config/opencode/skills/use-e2e-cloud"), true);
    assert.equal(
      await read(`${BACKUPS}/.cursor/skills/use-e2e/SKILL.md`),
      "older e2ectl",
    );
  });

  it("leaves other agents' old copies when only Claude Code is set up", async () => {
    programs = ["claude"];
    await write(".codex/skills/use-e2e-cloud/SKILL.md", "old e2ectl");

    await setUp("claude-code");

    assert.equal(await isGone(".codex/skills/use-e2e-cloud"), false);
  });

  it("keeps the new copy when skills folders are linked together", async () => {
    await write(`${SHARED}/SKILL.md`, "old e2ectl");
    await mkdir(path.join(home, ".codex"));
    await symlink(
      path.join(home, ".agents/skills"),
      path.join(home, ".codex/skills"),
    );

    await setUp("cursor");

    assert.equal(await isLatestSkill(path.join(home, SHARED)), true);
  });

  it("leaves someone else's skill with the same name", async () => {
    await write(".cursor/skills/use-e2e/SKILL.md", "browser test helper");

    await setUp("cursor");

    assert.equal(
      await read(".cursor/skills/use-e2e/SKILL.md"),
      "browser test helper",
    );
  });

  it("replaces a link without touching the folder it points to", async () => {
    await write("work/skill/SKILL.md", "e2ectl skill being written");
    await mkdir(path.join(home, ".agents/skills"), { recursive: true });
    await symlink(path.join(home, "work/skill"), path.join(home, SHARED));

    await setUp("cursor");

    assert.equal(
      await read("work/skill/SKILL.md"),
      "e2ectl skill being written",
    );
    assert.equal(await isLatestSkill(path.join(home, SHARED)), true);
  });

  it("follows CLAUDE_CONFIG_DIR", async () => {
    env = { CLAUDE_CONFIG_DIR: path.join(home, "work-claude") };
    programs = ["claude"];

    await setUp("claude-code");

    assert.equal(
      await isLatestSkill(path.join(home, "work-claude/skills/use-e2e-cloud")),
      true,
    );
    assert.equal(await isGone(".claude"), true);
  });
});

describe("running it again", () => {
  it("plans no change the second time", async () => {
    await setUp("cursor", "antigravity");

    const plan = await service().planSetup(["cursor", "antigravity"]);

    assert.equal(
      plan.every((planned) => planned.apply === undefined),
      true,
    );
  });

  it("only reads while it plans", async () => {
    await write(".codex/skills/use-e2e-cloud/SKILL.md", "old e2ectl");

    await service().planSetup(["cursor"]);

    assert.equal(await isGone(".agents"), true);
    assert.equal(await isGone(".cursor"), true);
    assert.equal(await isGone(".codex/skills/use-e2e-cloud"), false);
  });
});

describe("taking it out", () => {
  it("moves the skill to the backups", async () => {
    await setUp("cursor");

    await takeOut("cursor");

    assert.equal(await isGone(SHARED), true);
    assert.equal(await isGone(`${BACKUPS}/${SHARED}/SKILL.md`), false);
  });

  it("keeps the skill while another installed agent uses it", async () => {
    await mkdir(path.join(home, ".codex"));
    await setUp("cursor");

    const [skill] = await takeOut("cursor");

    assert.partialDeepStrictEqual(skill, {
      action: "keep",
      note: "also used by Codex",
    });
    assert.equal(await isGone(SHARED), false);
  });

  it("has nothing to do when nothing is installed", async () => {
    assert.deepEqual(await takeOut("cursor"), []);
  });
});

describe("a failure", () => {
  it("does not stop the next agent", async () => {
    programs = ["claude"];
    await write(".claude/skills", "a file where the folder should be");

    const steps = await setUp("claude-code", "cursor");

    assert.deepEqual(
      steps.map((step) => step.status),
      ["failed", "done"],
    );
    assert.equal(await isLatestSkill(path.join(home, SHARED)), true);
  });
});

describe("status", () => {
  it("shows the version each agent has, or that it has none", async () => {
    programs = ["claude"];
    await mkdir(path.join(home, ".cursor"));
    await write(`${SHARED}/SKILL.md`, 'metadata:\n  version: "0.2.3"\n');

    const status = await service().status();

    assert.partialDeepStrictEqual(status.agents, [
      { agent: "claude-code", skill_version: null },
      { agent: "cursor", skill_version: "0.2.3" },
    ]);
    const latest = await readFile(
      path.join(LATEST_SKILL_FOLDER, "VERSION"),
      "utf8",
    );
    assert.equal(status.latest_skill_version, latest.trim());
  });
});

describe("moving to the backups", () => {
  function failNextRenameWith(code) {
    const realRename = fs.rename;
    const fake = mock.method(fs, "rename", realRename);
    fake.mock.mockImplementationOnce(() =>
      Promise.reject(Object.assign(new Error(code), { code })),
    );
    syncBuiltinESMExports();
  }

  afterEach(() => {
    mock.restoreAll();
    syncBuiltinESMExports();
  });

  it("copies and then removes when the backup is on another disk", async () => {
    await write("skill/SKILL.md", "old");
    failNextRenameWith("EXDEV");
    const backup = await moveToBackup(system(), path.join(home, "skill"));
    assert.equal(await readFile(path.join(backup, "SKILL.md"), "utf8"), "old");
    assert.equal(await isGone("skill"), true);
  });

  it("leaves everything in place when the move fails", async () => {
    await write("skill/SKILL.md", "old");
    failNextRenameWith("EACCES");
    await assert.rejects(
      moveToBackup(system(), path.join(home, "skill")),
      /EACCES/,
    );
    assert.equal(await read("skill/SKILL.md"), "old");
  });

  it("keeps two backups made in the same second", async () => {
    await write("skill/SKILL.md", "one");
    const first = await moveToBackup(system(), path.join(home, "skill"));
    await write("skill/SKILL.md", "two");
    const second = await moveToBackup(system(), path.join(home, "skill"));
    assert.equal(await readFile(path.join(first, "SKILL.md"), "utf8"), "one");
    assert.equal(await readFile(path.join(second, "SKILL.md"), "utf8"), "two");
  });
});

describe("the computer", () => {
  it("reports a path it cannot read instead of calling it missing", async () => {
    await assert.rejects(readTextIfExists(home), /EISDIR/);
  });

  it("finds only programs that can run", async () => {
    await write("bin/agent", "#!/bin/sh\n");
    const PATH = `/does/not/exist${path.delimiter}${path.join(home, "bin")}`;
    await chmod(path.join(home, "bin/agent"), 0o644);
    assert.equal(hasProgram("agent", { PATH }), false);
    await chmod(path.join(home, "bin/agent"), 0o755);
    assert.equal(hasProgram("agent", { PATH }), true);
  });
});

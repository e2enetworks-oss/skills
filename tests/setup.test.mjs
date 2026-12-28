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
import { createSetupSystem, hasProgram } from "../scripts/setup/system.mjs";

const { chmod, mkdir, readFile, stat, symlink, writeFile } = fs;
const DOCS_URL = "https://docs.e2enetworks.com/mcp/docs";
const PRICING_URL = "https://docs.e2enetworks.com/mcp/pricing";

// Every test gets its own empty home folder and stand-ins for the agents' programs.
let home;
let programs;
let run;
let env;

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(tmpdir(), "e2e-setup-"));
  programs = [];
  env = {};
  run = mock.fn(() => Promise.resolve(""));
});

afterEach(async () => {
  await fs.rm(home, { recursive: true });
});

const system = () => ({
  env,
  hasProgram: (name) => programs.includes(name),
  home,
  now: () => new Date("2026-12-28T10:30:00Z"),
  run,
});
const service = () => new AgentSetupService(system());

async function setUp(...agents) {
  const setup = service();
  return await setup.apply(await setup.planSetup({ agents, mcp: true }));
}

async function takeOut(...agents) {
  const setup = service();
  return await setup.apply(await setup.planRemove({ agents, mcp: true }));
}

async function write(relativePath, text) {
  const filePath = path.join(home, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, text);
}

const read = (relativePath) => readFile(path.join(home, relativePath), "utf8");
const readJson = async (relativePath) => JSON.parse(await read(relativePath));
const isGone = async (relativePath) =>
  !(await exists(path.join(home, relativePath)));
const readFileMode = async (filePath) => (await stat(filePath)).mode & 0o777;
const summary = (steps) =>
  steps.map((step) => `${step.kind} ${step.action} ${step.status}`);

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

describe("MCP servers", () => {
  it("are added with the agent's own command", async () => {
    programs = ["claude", "copilot", "opencode"];

    await setUp("claude-code", "copilot", "opencode");

    const commands = run.mock.calls.map(
      ({ arguments: [program, args] }) => `${program} ${args.join(" ")}`,
    );
    assert.deepEqual(commands, [
      `claude mcp add --transport http --scope user e2e-docs ${DOCS_URL}`,
      `claude mcp add --transport http --scope user e2e-pricing ${PRICING_URL}`,
      `opencode mcp add e2e-docs --global --url ${DOCS_URL}`,
      `opencode mcp add e2e-pricing --global --url ${PRICING_URL}`,
      `copilot mcp add --transport http e2e-docs ${DOCS_URL}`,
      `copilot mcp add --transport http e2e-pricing ${PRICING_URL}`,
    ]);
  });

  it("are added to a JSON file beside what is there, with a copy kept", async () => {
    const before = '{"theme":"dark","mcpServers":{"mine":{"command":"x"}}}';
    await write(".cursor/mcp.json", before);

    await setUp("cursor");

    assert.deepEqual(await readJson(".cursor/mcp.json"), {
      mcpServers: {
        "e2e-docs": { url: DOCS_URL },
        "e2e-pricing": { url: PRICING_URL },
        mine: { command: "x" },
      },
      theme: "dark",
    });
    assert.equal(await read(`${BACKUPS}/.cursor/mcp.json`), before);
    assert.equal(
      await readFileMode(path.join(home, BACKUPS, ".cursor/mcp.json")),
      0o600,
    );
  });

  it("use the key Antigravity expects", async () => {
    await setUp("antigravity");

    assert.deepEqual(await readJson(".gemini/config/mcp_config.json"), {
      mcpServers: {
        "e2e-docs": { serverUrl: DOCS_URL },
        "e2e-pricing": { serverUrl: PRICING_URL },
      },
    });
  });

  it("never replace a server of the user with the same name", async () => {
    const mine = '{"mcpServers":{"e2e-docs":{"url":"https://mine.example"}}}';
    await write(".cursor/mcp.json", mine);

    const [, docs] = await setUp("cursor");
    await takeOut("cursor");

    assert.partialDeepStrictEqual(docs, {
      action: "keep",
      status: "unchanged",
    });
    assert.deepEqual(await readJson(".cursor/mcp.json"), JSON.parse(mine));
  });

  it("are left out of a file that is not plain JSON, without showing it", async () => {
    await write(".cursor/mcp.json", '{ "token": "made-up-secret", ');

    const steps = await setUp("cursor");

    assert.deepEqual(summary(steps), [
      "skill add done",
      "mcp by-hand failed",
      "mcp by-hand failed",
    ]);
    assert.ok(!JSON.stringify(steps).includes("made-up-secret"));
    assert.ok((await read(".cursor/mcp.json")).includes("made-up-secret"));
  });

  it("are explained when the program is not installed", async () => {
    const steps = await setUp("codex");

    assert.partialDeepStrictEqual(steps[1], {
      action: "by-hand",
      note: `"codex" was not found. Add ${DOCS_URL} in Codex`,
      status: "unchanged",
    });
    assert.equal(run.mock.callCount(), 0);
  });

  it("ask Codex what it has, and add only what is missing", async () => {
    programs = ["codex"];
    run.mock.mockImplementation((_program, args) => {
      if (args[1] !== "get") {
        return Promise.resolve("");
      }
      return args[2] === "e2e-docs"
        ? Promise.resolve(JSON.stringify({ transport: { url: DOCS_URL } }))
        : Promise.reject(new Error("Error: No MCP server named x found."));
    });

    const steps = await setUp("codex");

    assert.deepEqual(summary(steps), [
      "skill add done",
      "mcp keep unchanged",
      "mcp add done",
    ]);
  });

  it("carry on with the next agent after one fails", async () => {
    programs = ["claude"];
    run.mock.mockImplementation(() =>
      Promise.reject(new Error("claude mcp add: not allowed")),
    );

    const steps = await setUp("claude-code", "cursor");

    assert.equal(steps.filter((step) => step.status === "failed").length, 2);
    assert.ok((await readJson(".cursor/mcp.json")).mcpServers["e2e-docs"]);
  });

  it("are found and removed in OpenCode, in both places it has used", async () => {
    programs = ["opencode"];
    await write(
      ".config/opencode/opencode.json",
      JSON.stringify({
        mcp: {
          "e2e-pricing": { url: PRICING_URL },
          servers: { "e2e-docs": { url: DOCS_URL }, mine: { url: "x" } },
        },
      }),
    );

    const added = await setUp("opencode");
    assert.deepEqual(summary(added).slice(1), [
      "mcp keep unchanged",
      "mcp keep unchanged",
    ]);

    await takeOut("opencode");
    assert.deepEqual(await readJson(".config/opencode/opencode.json"), {
      mcp: { servers: { mine: { url: "x" } } },
    });
  });
});

describe("running it again", () => {
  it("plans no change the second time", async () => {
    await setUp("cursor", "antigravity");

    const plan = await service().planSetup({
      agents: ["cursor", "antigravity"],
      mcp: true,
    });

    assert.equal(
      plan.every((planned) => planned.apply === undefined),
      true,
    );
  });

  it("only reads while it plans", async () => {
    await write(".codex/skills/use-e2e-cloud/SKILL.md", "old e2ectl");

    await service().planSetup({ agents: ["cursor"], mcp: true });

    assert.equal(await isGone(".agents"), true);
    assert.equal(await isGone(".cursor"), true);
    assert.equal(await isGone(".codex/skills/use-e2e-cloud"), false);
  });
});

describe("taking it out", () => {
  it("moves the skill to the backups and removes the servers", async () => {
    await setUp("cursor");

    await takeOut("cursor");

    assert.equal(await isGone(SHARED), true);
    assert.deepEqual(await readJson(".cursor/mcp.json"), { mcpServers: {} });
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

  it("uses the agent's own command where there is one", async () => {
    programs = ["claude", "codex", "copilot"];
    const servers = JSON.stringify({
      mcpServers: { "e2e-docs": { url: DOCS_URL } },
    });
    await write(".claude.json", servers);
    await write(".copilot/mcp-config.json", servers);
    run.mock.mockImplementation((program, args) =>
      program === "codex" && args[2] === "e2e-pricing"
        ? Promise.reject(new Error("No MCP server named that."))
        : Promise.resolve(JSON.stringify({ transport: { url: DOCS_URL } })),
    );

    await takeOut("claude-code", "codex", "copilot");

    const removals = run.mock.calls
      .map(({ arguments: [program, args] }) => `${program} ${args.join(" ")}`)
      .filter((command) => command.includes("remove"));
    assert.deepEqual(removals, [
      "claude mcp remove --scope user e2e-docs",
      "codex mcp remove e2e-docs",
      "copilot mcp remove e2e-docs",
    ]);
  });

  it("says so when the settings of an agent cannot be read", async () => {
    programs = ["codex"];
    run.mock.mockImplementation(() =>
      Promise.reject(new Error("codex: broken config")),
    );

    const steps = await takeOut("codex");

    assert.equal(steps.length, 2);
    assert.partialDeepStrictEqual(steps, [
      {
        note: "codex: broken config",
        status: "failed",
      },
      {
        note: "codex: broken config",
        status: "failed",
      },
    ]);
  });

  it("leaves the servers of an agent whose program is gone", async () => {
    assert.deepEqual(await takeOut("codex"), []);
    assert.equal(run.mock.callCount(), 0);
  });

  it("has nothing to do when nothing is installed", async () => {
    assert.deepEqual(await takeOut("cursor"), []);
  });
});

describe("status", () => {
  it("still answers when nothing is set up or settings are broken", async () => {
    await write(".cursor/mcp.json", "not json");

    const { agents } = await service().status();

    assert.equal(agents.length, 1);
    assert.partialDeepStrictEqual(agents, [
      {
        agent: "cursor",
        mcp: { "e2e-docs": "missing", "e2e-pricing": "missing" },
        skill_version: null,
      },
    ]);
  });

  it("shows the version and servers of each agent", async () => {
    await write(`${SHARED}/SKILL.md`, 'metadata:\n  version: "0.2.3"\n');
    await write(
      ".cursor/mcp.json",
      `{"mcpServers":{"e2e-docs":{"url":"${DOCS_URL}"},"e2e-pricing":{"url":"x"}}}`,
    );
    await mkdir(path.join(home, ".codex"));

    const status = await service().status();

    assert.equal(status.agents.length, 2);
    assert.partialDeepStrictEqual(status.agents, [
      {
        agent: "codex",
        mcp: { "e2e-docs": "missing", "e2e-pricing": "missing" },
      },
      {
        agent: "cursor",
        mcp: { "e2e-docs": "same", "e2e-pricing": "different" },
        skill_version: "0.2.3",
      },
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

  it("returns a program's output, or the last line of its error", async () => {
    const { run: runProgram } = createSetupSystem();
    assert.equal(
      await runProgram("node", ["--version"]),
      `${process.version}\n`,
    );
    await assert.rejects(runProgram("node", ["--not-an-option"]), /bad option/);
  });
});

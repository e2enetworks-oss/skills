import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PLUGIN = join(ROOT, "plugins/e2e");
const SKILL = join(PLUGIN, "skills/use-e2e-cloud");

const read = (path) => readFileSync(path, "utf8");
const readJson = (path) => JSON.parse(read(path));

const skillText = read(join(SKILL, "SKILL.md"));
const guides = readdirSync(join(SKILL, "references")).map((name) =>
  join(SKILL, "references", name),
);
const pages = [join(SKILL, "SKILL.md"), ...guides];
const lineCount = (path) => read(path).trimEnd().split("\n").length;

function headingAnchors(markdown) {
  return [...markdown.matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
    title
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s/g, "-"),
  );
}

test("the skill description fits the limit agents allow", () => {
  const description = skillText.match(/^description: (.+)$/m)[1];
  assert.ok(description.length <= 1024, `${description.length} characters`);
  assert.ok(
    !/: /.test(description),
    "a colon followed by a space breaks the YAML",
  );
  assert.match(skillText, /^name: use-e2e-cloud$/m);
});

test("pages stay short enough to read in one go", () => {
  assert.ok(
    lineCount(pages[0]) <= 170,
    `SKILL.md has ${lineCount(pages[0])} lines`,
  );
  for (const guide of guides)
    assert.ok(
      lineCount(guide) <= 200,
      `${guide} has ${lineCount(guide)} lines`,
    );
});

test("every link between pages leads to a real page and heading", () => {
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [file, anchor] = target.split("#");
      const path = file ? join(dirname(page), file) : page;
      assert.ok(
        existsSync(path),
        `${relative(SKILL, page)} links to missing ${target}`,
      );
      if (anchor) {
        assert.ok(
          headingAnchors(read(path)).includes(anchor),
          `${relative(SKILL, page)}: no heading ${target}`,
        );
      }
    }
  }
});

test("every guide can be reached from SKILL.md", () => {
  for (const guide of guides)
    assert.ok(skillText.includes(`](${relative(SKILL, guide)})`), guide);
});

test("no example skips the question before a delete", () => {
  for (const page of pages)
    assert.doesNotMatch(read(page), /--force\b/, relative(SKILL, page));
});

test("no example puts a password or token on the command line", () => {
  for (const page of pages) {
    assert.doesNotMatch(
      read(page),
      /--(password|token|secret-key|api-key) /,
      relative(SKILL, page),
    );
  }
});

test("pages only link to public sites", () => {
  const allowed = new Set([
    "docs.e2enetworks.com",
    "myaccount.e2enetworks.com",
    "nodejs.org",
    "raw.githubusercontent.com",
    "tir.e2enetworks.com",
    "www.e2enetworks.com",
  ]);
  for (const page of pages) {
    const text = read(page);
    for (const [, host] of text.matchAll(/https?:\/\/([\w.-]+)/g)) {
      assert.ok(allowed.has(host), `${relative(SKILL, page)} links to ${host}`);
    }
  }
});

test("the version is the same everywhere", () => {
  const version = read(join(ROOT, "VERSION")).trim();
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(read(join(SKILL, "VERSION")).trim(), version);
  assert.match(skillText, new RegExp(`^  version: "${version}"$`, "m"));
  for (const agent of ["claude", "codex", "cursor"]) {
    assert.equal(
      readJson(join(PLUGIN, `.${agent}-plugin/plugin.json`)).version,
      version,
      agent,
    );
  }
  assert.ok(
    read(join(ROOT, "CHANGELOG.md")).includes(`## [${version}]`),
    "CHANGELOG.md has no entry",
  );
});

test("AGENTS.md and CLAUDE.md both lead agents to the skill", () => {
  for (const name of ["AGENTS.md", "CLAUDE.md"])
    assert.ok(
      read(join(ROOT, name)).includes(
        "(plugins/e2e/skills/use-e2e-cloud/SKILL.md)",
      ),
      name,
    );
});

test("each marketplace and plugin file points to folders that exist", () => {
  const claude = readJson(join(ROOT, ".claude-plugin/marketplace.json"));
  const cursor = readJson(join(ROOT, ".cursor-plugin/marketplace.json"));
  const codex = readJson(join(ROOT, ".agents/plugins/marketplace.json"));
  const pluginFolders = [
    claude.plugins[0].source,
    cursor.plugins[0].source,
    codex.plugins[0].source.path,
  ];
  for (const folder of pluginFolders)
    assert.equal(join(ROOT, folder), PLUGIN, folder);

  for (const agent of ["claude", "codex", "cursor"]) {
    const { skills } = readJson(join(PLUGIN, `.${agent}-plugin/plugin.json`));
    if (skills !== undefined)
      assert.ok(existsSync(join(PLUGIN, skills, "use-e2e-cloud")), agent);
  }
});

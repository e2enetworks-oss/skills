#!/usr/bin/env node
// Checks every e2ectl command in the skill against the installed CLI's own --help:
// the command exists, its options exist, required options and ids are given, and
// fixed choices are valid.
//
// Usage: node tests/check-commands.mjs            (uses e2ectl from PATH)
//        E2ECTL=/path/to/e2ectl node tests/check-commands.mjs

import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const SKILL = fileURLToPath(
  new URL("../plugins/e2e/skills/use-e2e-cloud/", import.meta.url),
);
const CLI = process.env.E2ECTL ?? "e2ectl";
const execFileAsync = promisify(execFile);
const GLOBAL_OPTIONS = new Set(["--json", "--no-input", "--help", "--version"]);

// Splits like a shell, but keeps <placeholders> with spaces in one piece.
export function splitWords(line) {
  return (line.match(/(?:"[^"]*"|'[^']*'|<[^>]*>|[^\s"'<])+/g) ?? []).map(
    (word) => word.replace(/^(["'])(.*)\1$/, "$2"),
  );
}

export function findCommands(markdown) {
  const commands = [];
  const withoutBlocks = markdown.replace(
    /```(\w*)\n([\s\S]*?)```/g,
    (_, language, body) => {
      if (language === "bash") {
        for (const line of body.replace(/\s*\\\n\s*/g, " ").split("\n")) {
          const start = line.search(/\be2ectl\s/);
          if (start === -1 || line.trimStart().startsWith("#")) continue;
          commands.push({
            text: line.slice(start).replace(/\s+>.*$/, ""),
            complete: true,
          });
        }
      }
      return "";
    },
  );
  for (const [, code] of withoutBlocks.matchAll(/`(e2ectl [^`]+)`/g)) {
    commands.push({ text: code, complete: false });
  }
  return commands;
}

export function parseHelp(text) {
  const usage = text.match(/^Usage: (.*(?:\n\S.*)*)/m)?.[1] ?? "";
  const section = (title) =>
    text.match(
      new RegExp(
        `^${title}:\\n([\\s\\S]*?)(?=\\n\\n|\\n\\S|$(?![\\s\\S]))`,
        "m",
      ),
    )?.[1] ?? "";

  const subcommands = new Set(
    [...section("Commands").matchAll(/^ {2}([a-z][\w-]*)/gm)].map(
      (match) => match[1],
    ),
  );

  const options = new Map();
  const entries = section("Options").split(/\n(?= {2}-)/);
  for (const entry of entries) {
    const match = entry.match(
      /^ {2}(?:-\w, )?(--[\w-]+)(?: ([<[][^>\]]+[>\]](?:\.\.\.)?))?/,
    );
    if (!match) continue;
    const description = entry.replace(/\s+/g, " ");
    const choices = description.match(
      /\(choices: ([^)]*?)(?:, default: .*?)?\)/,
    )?.[1];
    options.set(match[1], {
      takesValue: Boolean(match[2]),
      takesMany: match[2]?.includes("...") ?? false,
      required: description.includes("(required)"),
      choices: choices
        ? [...choices.matchAll(/"([^"]+)"/g)].map((choice) => choice[1])
        : null,
    });
  }

  const ids = [...usage.replace(/\[options\]/, "").matchAll(/<(\w+)>/g)].map(
    (match) => match[1],
  );
  return { subcommands, options, ids };
}

async function runCli(args) {
  const { stdout } = await execFileAsync(CLI, args, {
    env: { ...process.env, NO_COLOR: "1" },
  });
  return stdout;
}

const helpCache = new Map();

function help(path) {
  const key = path.join(" ");
  if (!helpCache.has(key))
    helpCache.set(key, runCli([...path, "--help"]).then(parseHelp));
  return helpCache.get(key);
}

function valuesAfter(words, index, takesMany) {
  const rest = words.slice(index + 1);
  const nextOption = rest.findIndex((word) => word.startsWith("--"));
  const values = nextOption === -1 ? rest : rest.slice(0, nextOption);
  return takesMany ? values : values.slice(0, 1);
}

function checkOptions(words, spec, complete) {
  const problems = [];
  const given = new Set();
  const ids = [];

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (!word.startsWith("--")) {
      ids.push(word);
      continue;
    }
    if (GLOBAL_OPTIONS.has(word)) continue;

    const option = spec.options.get(word);
    if (!option) {
      problems.push(`unknown option ${word}`);
      continue;
    }
    given.add(word);
    if (!option.takesValue) continue;

    const values = valuesAfter(words, index, option.takesMany);
    index += values.length;
    if (values.length === 0) problems.push(`${word} has no value`);
    for (const value of values) {
      if (
        option.choices &&
        !value.startsWith("<") &&
        !option.choices.includes(value)
      )
        problems.push(
          `${word} does not take "${value}" (choices: ${option.choices.join(", ")})`,
        );
    }
  }

  const asksForHelp = words.includes("--help");
  if (ids.length > spec.ids.length)
    problems.push(`too many values: ${ids.join(" ")}`);
  if (complete && !asksForHelp) {
    if (ids.length < spec.ids.length)
      problems.push(`missing <${spec.ids[ids.length]}>`);
    for (const [name, option] of spec.options) {
      if (option.required && !given.has(name))
        problems.push(`missing required ${name}`);
    }
  }
  return problems;
}

export async function checkCommand({ text, complete }, readHelp = help) {
  const words = splitWords(text).slice(1);
  while (GLOBAL_OPTIONS.has(words[0])) words.shift();
  if (words.length === 0 || words[0] === "<command>") return [];

  const path = [];
  while (words.length > 0 && (await readHelp(path)).subcommands.has(words[0]))
    path.push(words.shift());

  const spec = await readHelp(path);
  if (spec.subcommands.size > 0) {
    const next = words[0];
    const isPattern = next?.startsWith("<") && !complete;
    if (next === undefined || next === "--help" || isPattern) return [];
    return [`unknown command "${[...path, next].join(" ")}"`];
  }
  return checkOptions(words, spec, complete);
}

function markdownFiles() {
  const guides = readdirSync(join(SKILL, "references")).map((name) =>
    join("references", name),
  );
  return ["SKILL.md", ...guides];
}

async function checkGuide(file) {
  const commands = findCommands(readFileSync(join(SKILL, file), "utf8"));
  const problems = [];
  for (const command of commands) {
    for (const problem of await checkCommand(command))
      problems.push(`${file}: ${problem}\n    ${command.text}`);
  }
  return { count: commands.length, problems };
}

// The guides are checked side by side, because most of the time goes into
// waiting for the CLI to start.
async function main() {
  const guides = await Promise.all(markdownFiles().map(checkGuide));
  const problems = guides.flatMap((guide) => guide.problems);
  const count = guides.reduce((total, guide) => total + guide.count, 0);
  for (const problem of problems) console.error(problem);

  const version = (await runCli(["--version"])).trim();
  console.log(
    `${count} commands checked against e2ectl ${version}. Problems: ${problems.length}.`,
  );
  if (problems.length > 0 || count === 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();

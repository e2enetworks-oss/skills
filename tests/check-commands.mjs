#!/usr/bin/env node
// Checks every e2ectl command in the skill against the installed CLI's own --help:
// the command exists, its options exist, required options and ids are given, and
// fixed choices are valid.
//
// Usage: node tests/check-commands.mjs            (uses e2ectl from PATH)
//        E2ECTL=/path/to/e2ectl node tests/check-commands.mjs

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SKILL = fileURLToPath(
  new URL("../plugins/e2e/skills/use-e2e-cloud/", import.meta.url),
);
const CLI = process.env.E2ECTL ?? "e2ectl";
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

const helpCache = new Map();

function help(path) {
  const key = path.join(" ");
  if (!helpCache.has(key)) {
    const text = execFileSync(CLI, [...path, "--help"], {
      encoding: "utf8",
      env: { ...process.env, NO_COLOR: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    helpCache.set(key, parseHelp(text));
  }
  return helpCache.get(key);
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

    index += 1;
    const value = words[index];
    if (value === undefined || value.startsWith("--")) {
      problems.push(`${word} has no value`);
    } else if (
      option.choices &&
      !value.startsWith("<") &&
      !option.choices.includes(value)
    ) {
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

export function checkCommand({ text, complete }, readHelp = help) {
  const words = splitWords(text).slice(1);
  while (GLOBAL_OPTIONS.has(words[0])) words.shift();
  if (words.length === 0 || words[0] === "<command>") return [];

  const path = [];
  while (words.length > 0 && readHelp(path).subcommands.has(words[0]))
    path.push(words.shift());

  const spec = readHelp(path);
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

function main() {
  let count = 0;
  let failures = 0;
  for (const file of markdownFiles()) {
    for (const command of findCommands(
      readFileSync(join(SKILL, file), "utf8"),
    )) {
      count += 1;
      for (const problem of checkCommand(command)) {
        failures += 1;
        console.error(`${file}: ${problem}\n    ${command.text}`);
      }
    }
  }
  const version = execFileSync(CLI, ["--version"], { encoding: "utf8" }).trim();
  console.log(
    `${count} commands checked against e2ectl ${version}. Problems: ${failures}.`,
  );
  if (failures > 0 || count === 0) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();

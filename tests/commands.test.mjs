import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkCommand,
  findCommands,
  parseHelp,
  splitWords,
} from "./check-commands.mjs";

const ROOT_HELP = `Usage: e2ectl [options] [command]

Options:
  -h, --help  display help

Commands:
  tir         TIR commands
`;
const TIR_HELP = `Usage: e2ectl tir [options] [command]

Commands:
  box [options] <boxId>  A made-up command
`;
const BOX_HELP = `Usage: e2ectl tir box [options] <boxId>

Arguments:
  boxId  An id.

Options:
  --name <name>         (required) Name.
  --size <size>         Size. (choices: "small",
                        "large", default: "small")
  --wait                Wait until ready.
  -h, --help            display help

Global Options:
  --json                JSON
`;

const HELP = { "": ROOT_HELP, tir: TIR_HELP, "tir box": BOX_HELP };
const readHelp = (path) => parseHelp(HELP[path.join(" ")]);
const check = (text, complete = true) =>
  checkCommand({ text, complete }, readHelp);

test("accepts a correct command", () => {
  assert.deepEqual(
    check('e2ectl --json tir box <box-id> --name "my box" --size large --wait'),
    [],
  );
});

test("finds an unknown command, such as the names the old skill used", () => {
  assert.deepEqual(check("e2ectl node list --alias default"), [
    'unknown command "node"',
  ]);
  assert.deepEqual(check("e2ectl tir crate list"), [
    'unknown command "tir crate"',
  ]);
});

test("finds an unknown option, a bad choice and a missing value", () => {
  assert.deepEqual(check("e2ectl tir box 1 --name a --alias b"), [
    "unknown option --alias",
    "too many values: 1 b",
  ]);
  assert.deepEqual(check("e2ectl tir box 1 --name a --size huge"), [
    '--size does not take "huge" (choices: small, large)',
  ]);
  assert.deepEqual(check("e2ectl tir box 1 --name --wait"), [
    "--name has no value",
  ]);
});

test("finds a missing id and a missing required option in a full example", () => {
  assert.deepEqual(check("e2ectl tir box"), [
    "missing <boxId>",
    "missing required --name",
  ]);
  assert.deepEqual(check("e2ectl tir box", false), []);
});

test("reads commands from code blocks and from text", () => {
  const markdown = [
    "```bash",
    "e2ectl tir box 1 \\",
    "  --name a --wait",
    "(umask 077; e2ectl --json tir box 2 --name b > file.json)",
    "```",
    "Then run `e2ectl tir box 3`.",
  ].join("\n");
  assert.deepEqual(findCommands(markdown), [
    { text: "e2ectl tir box 1 --name a --wait", complete: true },
    { text: "e2ectl --json tir box 2 --name b", complete: true },
    { text: "e2ectl tir box 3", complete: false },
  ]);
});

test("keeps quoted text and placeholders with spaces together", () => {
  assert.deepEqual(splitWords(`a "b c" <full path> --x '1 2'`), [
    "a",
    "b c",
    "<full path>",
    "--x",
    "1 2",
  ]);
});

import { execFile } from "node:child_process";
import { accessSync, constants } from "node:fs";
import os from "node:os";
import path from "node:path";

const PROGRAM_TIMEOUT_MS = 60_000;

export function createSetupSystem() {
  return {
    env: process.env,
    home: os.homedir(),
    hasProgram: (name) => hasProgram(name, process.env),
    now: () => new Date(),
    run: runProgram,
  };
}

export function hasProgram(name, env) {
  const extensions =
    process.platform === "win32"
      ? (env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";")
      : [""];

  return (env.PATH ?? "")
    .split(path.delimiter)
    .filter((folder) => folder !== "")
    .some((folder) =>
      extensions.some((extension) =>
        canRun(path.join(folder, `${name}${extension}`)),
      ),
    );
}

function canRun(filePath) {
  try {
    accessSync(filePath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

async function runProgram(program, args) {
  return await new Promise((resolve, reject) => {
    const child = execFile(
      program,
      args,
      {
        // On Windows npm installs programs as .cmd files, which only start
        // through a shell. The arguments are fixed text from agents.mjs.
        shell: process.platform === "win32",
        timeout: PROGRAM_TIMEOUT_MS,
      },
      (error, stdout, stderr) => {
        if (error === null) {
          resolve(stdout);
          return;
        }
        const reason = lastLine(stderr) ?? lastLine(stdout) ?? error.message;
        reject(new Error(`${program} ${args.join(" ")}: ${reason}`));
      },
    );
    child.stdin?.end();
  });
}

function lastLine(text) {
  return text.trim().split("\n").at(-1)?.trim() || undefined;
}

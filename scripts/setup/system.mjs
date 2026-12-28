import { accessSync, constants } from "node:fs";
import os from "node:os";
import path from "node:path";

export function createSetupSystem() {
  return {
    env: process.env,
    home: os.homedir(),
    hasProgram: (name) => hasProgram(name, process.env),
    now: () => new Date(),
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

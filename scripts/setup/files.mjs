import {
  cp,
  lstat,
  mkdir,
  readFile,
  realpath,
  rename,
  rm,
} from "node:fs/promises";
import path from "node:path";

// Backups can hold a user's own settings, so only they can read them.
const PRIVATE_FOLDER_MODE = 0o700;

export function isMissing(error) {
  return (
    error instanceof Error &&
    "code" in error &&
    (error.code === "ENOENT" || error.code === "ENOTDIR")
  );
}

export async function readTextIfExists(filePath) {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if (isMissing(error)) {
      return undefined;
    }
    throw error;
  }
}

// True for a link too, even when what it points to is gone.
export async function exists(targetPath) {
  try {
    await lstat(targetPath);
    return true;
  } catch (error) {
    if (isMissing(error)) {
      return false;
    }
    throw error;
  }
}

// Follows links. A path that does not exist yet is returned as it is.
export async function realPathOf(targetPath) {
  try {
    return await realpath(targetPath);
  } catch (error) {
    if (isMissing(error)) {
      return targetPath;
    }
    throw error;
  }
}

// Moves a file or folder into ~/.e2e/backups and returns where it went. A
// link is moved as a link; what it points to is not touched.
export async function moveToBackup(system, targetPath) {
  const backupPath = await newBackupPath(system, targetPath);
  try {
    await rename(targetPath, backupPath);
  } catch (error) {
    if (!isOtherDisk(error)) {
      throw error;
    }
    await cp(targetPath, backupPath, {
      recursive: true,
      verbatimSymlinks: true,
    });
    await rm(targetPath, { recursive: true });
  }
  return backupPath;
}

// For example ~/.e2e/backups/2026-12-28T10-30-00/.codex/skills/use-e2e-cloud
async function newBackupPath(system, targetPath) {
  const time = system.now().toISOString().slice(0, 19).replaceAll(":", "-");
  const insideHome = path.relative(system.home, targetPath);
  const name =
    insideHome.startsWith("..") || path.isAbsolute(insideHome)
      ? path.join("other", path.basename(targetPath))
      : insideHome;

  const root = path.join(system.home, ".e2e", "backups");
  let backupPath = path.join(root, time, name);
  for (let count = 2; await exists(backupPath); count += 1) {
    backupPath = path.join(root, `${time}-${count}`, name);
  }
  await mkdir(path.dirname(backupPath), {
    mode: PRIVATE_FOLDER_MODE,
    recursive: true,
  });
  return backupPath;
}

function isOtherDisk(error) {
  return error instanceof Error && "code" in error && error.code === "EXDEV";
}

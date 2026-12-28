import { existsSync } from "node:fs";
import path from "node:path";

// The folder most agents share. Claude Code only reads its own.
export function sharedSkillsFolder(system) {
  return path.join(system.home, ".agents", "skills");
}

// An agent's own folder, which some people move with an environment variable.
function folderFrom(envVar, ...defaultPath) {
  return (system) =>
    system.env[envVar]?.trim() || path.join(system.home, ...defaultPath);
}

const claudeFolder = folderFrom("CLAUDE_CONFIG_DIR", ".claude");
const codexFolder = folderFrom("CODEX_HOME", ".codex");
const copilotFolder = folderFrom("COPILOT_HOME", ".copilot");

function cursorFolder(system) {
  return path.join(system.home, ".cursor");
}

function opencodeFolder(system) {
  return path.join(
    folderFrom("XDG_CONFIG_HOME", ".config")(system),
    "opencode",
  );
}

export const AGENTS = [
  {
    id: "claude-code",
    name: "Claude Code",
    programs: ["claude"],
    configFolder: claudeFolder,
    skillsFolder: (system) => path.join(claudeFolder(system), "skills"),
  },
  {
    id: "codex",
    name: "Codex",
    programs: ["codex"],
    configFolder: codexFolder,
    skillsFolder: sharedSkillsFolder,
  },
  {
    id: "cursor",
    name: "Cursor",
    programs: ["cursor", "cursor-agent"],
    configFolder: cursorFolder,
    skillsFolder: sharedSkillsFolder,
  },
  {
    id: "opencode",
    name: "OpenCode",
    programs: ["opencode"],
    configFolder: opencodeFolder,
    skillsFolder: sharedSkillsFolder,
  },
  {
    id: "copilot",
    name: "GitHub Copilot CLI",
    programs: ["copilot"],
    configFolder: copilotFolder,
    skillsFolder: sharedSkillsFolder,
  },
  {
    id: "antigravity",
    name: "Antigravity",
    programs: ["agy", "antigravity"],
    configFolder: (system) => path.join(system.home, ".gemini", "antigravity"),
    skillsFolder: sharedSkillsFolder,
  },
];

export const AGENT_IDS = AGENTS.map((agent) => agent.id);

export function findInstalledAgents(system) {
  return AGENTS.filter(
    (agent) =>
      agent.programs.some((program) => system.hasProgram(program)) ||
      existsSync(agent.configFolder(system)),
  );
}

// Skills folders that earlier installers wrote to. Agents still read them,
// so an old copy there would be used beside, or instead of, the new one.
export function olderSkillsFolders(system) {
  return [
    path.join(codexFolder(system), "skills"),
    path.join(cursorFolder(system), "skills"),
    path.join(opencodeFolder(system), "skills"),
  ];
}

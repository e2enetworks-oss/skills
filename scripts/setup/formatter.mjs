import os from "node:os";
import path from "node:path";

const ACTION_WORDS = {
  add: { done: "Added", planned: "Add" },
  "by-hand": { done: "To do", planned: "To do" },
  keep: { done: "No change to", planned: "No change to" },
  "move-to-backup": { done: "Moved away old", planned: "Move away old" },
  remove: { done: "Removed", planned: "Remove" },
  update: { done: "Updated", planned: "Update" },
};

const MCP_WORDS = {
  different: "another address",
  missing: "not added",
  same: "added",
};

export function describeSteps(steps) {
  return joinServers(steps).map((step) =>
    describeStep(step).replaceAll(`${os.homedir()}${path.sep}`, "~/"),
  );
}

// One line for each agent: its servers nearly always share one outcome.
function joinServers(steps) {
  const joined = [];
  for (const step of steps) {
    const last = joined.at(-1);
    if (
      last?.kind === "mcp" &&
      step.kind === "mcp" &&
      last.target === step.target &&
      last.action === step.action &&
      last.status === step.status &&
      last.note === step.note
    ) {
      joined[joined.length - 1] = {
        ...last,
        item: `${last.item}, ${step.item}`,
      };
    } else {
      joined.push(step);
    }
  }
  return joined;
}

export function listLines(lines) {
  return lines.map((line) => `  ${line}\n`).join("");
}

function describeStep(step) {
  const words = ACTION_WORDS[step.action];
  const word =
    step.status === "failed"
      ? "Failed:"
      : step.status === "planned"
        ? words.planned
        : words.done;
  const what =
    step.kind === "skill"
      ? `skill ${step.target}`
      : `MCP servers in ${step.target}: ${step.item}`;
  return `${word} ${what}${step.note === undefined ? "" : ` (${step.note})`}`;
}

export function renderChanges(result) {
  if (result.steps.length === 0) {
    return "Nothing to remove.\n";
  }
  const list = listLines(describeSteps(result.steps));
  if (result.dry_run) {
    return `This would happen. Nothing was changed.\n${list}`;
  }
  if (result.steps.every((step) => step.status === "unchanged")) {
    return `Nothing needed changing.\n${list}`;
  }
  return `Finished.\n${list}Start a new session in your agents to use the change.\n`;
}

export function renderStatus(result) {
  if (result.agents.length === 0) {
    return "No coding agent was found on this computer.\n";
  }
  const lines = result.agents.map((agent) =>
    describeAgent(agent, result.latest_skill_version),
  );
  return `${lines.join("\n")}\n`;
}

function describeAgent(agent, latestVersion) {
  const skill =
    agent.skill_version === null
      ? "not installed"
      : agent.skill_version === latestVersion
        ? agent.skill_version
        : `${agent.skill_version} (${latestVersion} is available)`;
  const servers = Object.entries(agent.mcp).map(
    ([name, state]) => `${name} ${MCP_WORDS[state]}`,
  );
  return `${agent.name}: skill ${skill}; ${servers.join("; ")}`;
}

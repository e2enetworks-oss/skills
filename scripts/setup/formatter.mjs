import os from "node:os";
import path from "node:path";

const ACTION_WORDS = {
  add: { done: "Added", planned: "Add" },
  keep: { done: "No change to", planned: "No change to" },
  "move-to-backup": { done: "Moved away old", planned: "Move away old" },
  remove: { done: "Removed", planned: "Remove" },
  update: { done: "Updated", planned: "Update" },
};

export function listLines(lines) {
  return lines.map((line) => `  ${line}\n`).join("");
}

export function describeSteps(steps) {
  return steps.map((step) =>
    describeStep(step).replaceAll(`${os.homedir()}${path.sep}`, "~/"),
  );
}

function describeStep(step) {
  const words = ACTION_WORDS[step.action];
  const note = step.note === undefined ? "" : ` (${step.note})`;
  if (step.status === "failed") {
    return `Failed: ${words.planned.toLowerCase()} skill ${step.folder}${note}`;
  }
  const word = step.status === "planned" ? words.planned : words.done;
  return `${word} skill ${step.folder}${note}`;
}

export function renderPlan(steps) {
  return steps.length === 0
    ? "Nothing to remove.\n"
    : `This would happen. Nothing was changed.\n${listLines(describeSteps(steps))}`;
}

export function renderResult(steps) {
  if (steps.length === 0) {
    return "Nothing to remove.\n";
  }
  const list = listLines(describeSteps(steps));
  if (steps.every((step) => step.status === "unchanged")) {
    return `Nothing needed changing.\n${list}`;
  }
  return `Finished.\n${list}Start a new session in your agents to use the change.\n`;
}

export function renderStatus({ agents, latest_skill_version: latest }) {
  if (agents.length === 0) {
    return "No coding agent was found on this computer.\n";
  }
  return agents
    .map((agent) => `${agent.name}: ${describeVersion(agent, latest)}\n`)
    .join("");
}

function describeVersion({ skill_version: version }, latest) {
  if (version === null) {
    return "skill not installed";
  }
  return version === latest
    ? `skill ${version}`
    : `skill ${version} (${latest} is available)`;
}

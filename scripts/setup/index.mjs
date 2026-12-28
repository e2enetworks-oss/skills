#!/usr/bin/env node
// Adds the E2E skill and the E2E docs and pricing MCP servers to the coding
// agents on this computer. scripts/install.sh runs it; it also runs alone:
//   node scripts/setup/index.mjs --help
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import { AGENT_IDS } from "./agents.mjs";
import {
  describeSteps,
  listLines,
  renderChanges,
  renderStatus,
} from "./formatter.mjs";
import { AgentSetupService } from "./service.mjs";
import { createSetupSystem } from "./system.mjs";

// Some changes were made and some failed. install.sh carries on after this one.
const PARTLY_DONE = 3;

const HELP = `Adds the E2E skill and the docs and pricing MCP servers to your coding agents.
Run it again to update.

  --agent <name>  Set up this agent. Repeat for more. Default: those found here.
                  ${AGENT_IDS.join(", ")}
  --no-mcp        Leave the MCP servers alone
  --yes           Do not ask any questions
  --dry-run       Show what would change, and stop
  --status        Show what is installed
  --remove        Take the skill and the MCP servers out again

Copies that are replaced or removed are kept in ~/.e2e/backups.
`;

function readOptions() {
  const { values } = parseArgs({
    allowNegative: true,
    options: {
      agent: { multiple: true, type: "string" },
      "dry-run": { type: "boolean" },
      help: { short: "h", type: "boolean" },
      mcp: { default: true, type: "boolean" },
      remove: { type: "boolean" },
      status: { type: "boolean" },
      yes: { short: "y", type: "boolean" },
    },
  });
  const unknown = values.agent?.find((id) => !AGENT_IDS.includes(id));
  if (unknown !== undefined) {
    throw new Error(
      `There is no agent "${unknown}". Use one of: ${AGENT_IDS.join(", ")}.`,
    );
  }
  return values;
}

async function main() {
  const options = readOptions();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  const service = new AgentSetupService(createSetupSystem());
  if (options.status) {
    process.stdout.write(renderStatus(await service.status()));
    return;
  }

  const asks = !options.yes && !options["dry-run"];
  if (asks && !process.stdin.isTTY) {
    throw new Error(
      "This asks before it changes your agents, and there is no terminal to ask in. Add --yes to accept, or --dry-run to only look.",
    );
  }
  await changeAgents(service, options, asks);
}

async function changeAgents(service, options, asks) {
  const action = options.remove ? "remove" : "setup";
  const agents =
    options.agent ?? (await chooseAgents(service.installedAgents(), asks));
  const request = { agents, mcp: options.mcp };
  const plan = options.remove
    ? await service.planRemove(request)
    : await service.planSetup(request);
  const steps = plan.map((planned) => planned.step);

  if (options["dry-run"]) {
    process.stdout.write(renderChanges({ action, dry_run: true, steps }));
    return;
  }
  const changesSomething = plan.some((planned) => planned.apply !== undefined);
  if (asks && changesSomething && !(await confirmSteps(steps))) {
    process.stdout.write("Cancelled. Your agents were not changed.\n");
    process.exitCode = 1;
    return;
  }

  const finished = await service.apply(plan);
  process.stdout.write(
    renderChanges({ action, dry_run: false, steps: finished }),
  );
  if (finished.some((step) => step.status === "failed")) {
    process.stderr.write(
      '\nSome of the changes could not be made. Fix what is marked "Failed" above, then run this again.\n',
    );
    process.exitCode = PARTLY_DONE;
  }
}

async function confirmSteps(steps) {
  process.stdout.write(`\n${listLines(describeSteps(steps))}`);
  const answer = await ask("Make these changes? [Y/n] ");
  return ["", "y", "yes"].includes(answer.toLowerCase());
}

// A numbered choice, with every agent that was found picked by default.
async function chooseAgents(found, canAsk) {
  if (!canAsk || found.length < 2) {
    return found.map((agent) => agent.id);
  }

  for (;;) {
    const menu = found.map((agent, index) => `${index + 1}) ${agent.name}`);
    process.stdout.write(`Coding agents found:\n${listLines(menu)}`);
    const answer = await ask(
      "Which agents? Numbers separated by commas [all]: ",
    );
    const numbers = answer.split(/[\s,]+/).filter((part) => part !== "");
    if (numbers.length === 0 || answer.toLowerCase() === "all") {
      return found.map((agent) => agent.id);
    }
    const chosen = numbers.map((number) => found[Number(number) - 1]?.id);
    if (chosen.every((id) => id !== undefined)) {
      return chosen;
    }
    process.stdout.write("Type the numbers from the list, such as 1,2.\n");
  }
}

async function ask(question) {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  // Ctrl+C and Ctrl+D at a question end the program before anything changes.
  terminal.on("close", () => process.exit(1));
  const answer = await terminal.question(question);
  terminal.removeAllListeners("close");
  terminal.close();
  return answer.trim();
}

main().catch((error) => {
  process.stderr.write(`\n${error.message}\n`);
  process.exitCode = 1;
});

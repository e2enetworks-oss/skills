import path from "node:path";

import {
  AGENT_IDS,
  AGENTS,
  findInstalledAgents,
  olderSkillsFolders,
  sharedSkillsFolder,
} from "./agents.mjs";
import { exists, moveToBackup, realPathOf } from "./files.mjs";
import {
  LATEST_SKILL_FOLDER,
  installSkill,
  isE2eSkill,
  isLatestSkill,
  readSkillVersion,
  SKILL_NAME,
  OLD_SKILL_NAMES,
  SKILL_NAMES,
} from "./skill.mjs";

// Works in two parts: a plan that only reads, which can be shown first, and
// then applying that plan.
export class AgentSetupService {
  constructor(system) {
    this.system = system;
  }

  installedAgents() {
    return findInstalledAgents(this.system);
  }

  async planSetup(agentIds) {
    const agents = chosenAgents(agentIds);
    return [
      ...(await this.planSkillCopies(agents)),
      ...(await this.planOldCopies(agents)),
    ];
  }

  async planRemove(agentIds) {
    return await this.planSkillRemoval(chosenAgents(agentIds));
  }

  // Carries on after a failure, so one broken agent does not stop the rest.
  async apply(plan) {
    const finished = [];
    for (const { step, apply } of plan) {
      if (apply === undefined) {
        finished.push(step);
        continue;
      }
      try {
        const note = await apply();
        finished.push({
          ...step,
          ...(note === undefined ? {} : { note }),
          status: "done",
        });
      } catch (error) {
        finished.push({ ...step, note: reasonOf(error), status: "failed" });
      }
    }
    return finished;
  }

  async status() {
    const agents = [];
    for (const agent of this.installedAgents()) {
      const skillFolder = this.skillFolderOf(agent);
      agents.push({
        agent: agent.id,
        name: agent.name,
        skill_folder: skillFolder,
        skill_version: (await readSkillVersion(skillFolder)) ?? null,
      });
    }
    return {
      agents,
      latest_skill_version:
        (await readSkillVersion(LATEST_SKILL_FOLDER)) ?? "unknown",
    };
  }

  async planSkillCopies(agents) {
    const steps = [];
    for (const [skillFolder, users] of this.agentsBySkillFolder(agents)) {
      const base = skillStep(skillFolder, users);
      if (await isLatestSkill(skillFolder)) {
        steps.push({ step: { ...base, action: "keep", status: "unchanged" } });
        continue;
      }
      steps.push({
        step: {
          ...base,
          action: (await exists(skillFolder)) ? "update" : "add",
        },
        apply: async () =>
          backupNote(await installSkill(this.system, skillFolder)),
      });
    }
    return steps;
  }

  async planOldCopies(agents) {
    const steps = [];
    for (const folder of await this.findOldCopies(agents)) {
      steps.push(this.moveStep(folder, agents, "move-to-backup"));
    }
    return steps;
  }

  async planSkillRemoval(agents) {
    const staying = this.installedAgents().filter(
      (agent) => !agents.some((removed) => removed.id === agent.id),
    );
    const steps = [];
    for (const [skillFolder, users] of this.agentsBySkillFolder(agents)) {
      const stillUsedBy = staying.filter(
        (agent) => this.skillFolderOf(agent) === skillFolder,
      );
      if (!(await exists(skillFolder))) {
        continue;
      }
      if (stillUsedBy.length > 0) {
        const names = stillUsedBy.map((agent) => agent.name).join(", ");
        steps.push({
          step: {
            ...skillStep(skillFolder, users),
            action: "keep",
            note: `also used by ${names}`,
            status: "unchanged",
          },
        });
        continue;
      }
      steps.push(this.moveStep(skillFolder, users, "remove"));
    }
    return steps;
  }

  moveStep(folder, agents, action) {
    return {
      step: { ...skillStep(folder, agents), action },
      apply: async () => backupNote(await moveToBackup(this.system, folder)),
    };
  }

  // Every place an earlier version may be, under either of its names. The
  // folders of earlier installers count only when the shared copy is being
  // installed: without it, their agents would be left with no skill.
  async findOldCopies(agents) {
    const inUse = new Set(
      agents.map((agent) => agent.skillsFolder(this.system)),
    );
    const older = inUse.has(sharedSkillsFolder(this.system))
      ? olderSkillsFolders(this.system)
      : [];
    const found = [];
    for (const skillsFolder of inUse) {
      found.push(...(await findSkills(skillsFolder, OLD_SKILL_NAMES)));
    }
    for (const skillsFolder of older) {
      // Some people link these folders together. Then it is the new copy.
      if (!(await isSameFolderAsAny(skillsFolder, inUse))) {
        found.push(...(await findSkills(skillsFolder, SKILL_NAMES)));
      }
    }
    return found;
  }

  agentsBySkillFolder(agents) {
    const groups = new Map();
    for (const agent of agents) {
      const folder = this.skillFolderOf(agent);
      groups.set(folder, [...(groups.get(folder) ?? []), agent]);
    }
    return groups;
  }

  skillFolderOf(agent) {
    return path.join(agent.skillsFolder(this.system), SKILL_NAME);
  }
}

async function findSkills(skillsFolder, names) {
  const found = [];
  for (const name of names) {
    const folder = path.join(skillsFolder, name);
    if (await isE2eSkill(folder)) {
      found.push(folder);
    }
  }
  return found;
}

async function isSameFolderAsAny(folder, others) {
  const realFolder = await realPathOf(folder);
  for (const other of others) {
    if ((await realPathOf(other)) === realFolder) {
      return true;
    }
  }
  return false;
}

function chosenAgents(ids) {
  const agents = AGENTS.filter((agent) => ids.includes(agent.id));
  if (agents.length > 0) {
    return agents;
  }
  throw new Error(
    `No coding agent was found on this computer. Install one, or name it with --agent: ${AGENT_IDS.join(", ")}.`,
  );
}

function skillStep(skillFolder, agents) {
  return {
    agents: agents.map((agent) => agent.id),
    folder: skillFolder,
    status: "planned",
  };
}

function backupNote(backupPath) {
  return backupPath === undefined
    ? undefined
    : `the old copy is in ${backupPath}`;
}

function reasonOf(error) {
  return error instanceof Error ? error.message : String(error);
}

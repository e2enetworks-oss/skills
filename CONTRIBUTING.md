# Contributing

Thanks for helping. This page says how the repo fits together and how to change it safely.

## What is where

```text
.claude-plugin/  .cursor-plugin/  .agents/plugins/   let Claude Code, Cursor and Codex install from this repo
plugins/e2e/
  .claude-plugin/  .cursor-plugin/  .codex-plugin/   one small plugin.json for each agent
  skills/use-e2e-cloud/
    SKILL.md                                         rules, and which guide to open
    references/                                      one guide for each kind of job
    scripts/                                         test-endpoint and check-dataset
scripts/install.sh                                   the curl installer: runs scripts/setup, then installs e2ectl
scripts/setup/                                       adds the skill to each agent
tests/                                               all checks, plus prompts.md for checking by hand
```

The skill installs [e2ectl](https://github.com/e2enetworks-oss/e2ectl), never the other way round: the CLI knows
nothing about this repo.

## Test

You need Node.js 24 and the latest `e2ectl`. There is nothing else to install.

```bash
node --test tests/*.test.mjs     # skill, scripts and installer
node tests/check-commands.mjs    # every command in the skill, against the real CLI
node tests/check-docs.mjs        # every docs page in the skill, against the docs site
```

No E2E account is needed, and nothing is created.

To try your version in Claude Code: `claude --plugin-dir plugins/e2e`.

To see what the setup would do on your computer: `node scripts/setup/index.mjs --dry-run`. To try the whole
installer from a pushed branch: `E2E_SKILLS_REF=<branch> bash scripts/install.sh`.

If you change SKILL.md, also go through [tests/prompts.md](tests/prompts.md) with an agent.

## Writing guides

- One guide, one kind of job. Start with the choice the user has to make, end with proof that it works and
  how to stop paying for it.
- Take every command from `e2ectl <command> --help`. Write TIR commands as `e2ectl <product> ...`
  and MyAccount commands as `e2ectl myaccount <product> ...`.
- Do not copy what goes out of date: prices, plan names, ids, model lists, versions. Say where to look.
- Do not copy what the docs or `--help` already explain well: link to the page's `.md`. Add which option to pick,
  the right order, and what it costs.
- Write steps, not warnings. Put the safe way into the step itself. Rules for every job are in "Working principles" in
  SKILL.md, once.
- Plain English, short sentences. Explain an uncommon word the first time.
- SKILL.md stays under 170 lines and each guide under 200. The tests check this.

## Releasing

Versions follow [Semantic Versioning](https://semver.org/). The version is in `VERSION`,
`plugins/e2e/skills/use-e2e-cloud/VERSION`, `SKILL.md` and the three `plugin.json` files. The tests fail if they
differ, or if `CHANGELOG.md` has no entry.

1. Change the version everywhere and add the changelog entry.
2. Open a pull request to `main`.

**Merging to `main` reaches people at once.** The curl command and the plugins read from `main`, and version 0.2
of the skill offers its users an upgrade when `VERSION` changes. If a guide needs a new CLI command, release the CLI first.

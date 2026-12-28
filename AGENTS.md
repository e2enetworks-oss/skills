# E2E Skills

This repo ships one skill, `use-e2e-cloud`. It lets AI agents build and run things on E2E Cloud (TIR and MyAccount)
with the `e2ectl` CLI.

## Using E2E

Doing cloud work for a user? Read [SKILL.md](plugins/e2e/skills/use-e2e-cloud/SKILL.md) and follow it.

## Working on this repo

| Path                                | What it is                              |
| ----------------------------------- | --------------------------------------- |
| `plugins/e2e/skills/use-e2e-cloud/` | The skill: `SKILL.md` and `references/` |
| `scripts/install.sh`                | The one-command installer               |
| `tests/`                            | The checks                              |

Run the checks after each change. They need Node.js 24 and the latest `e2ectl`, and no E2E account:

```bash
node --test tests/*.test.mjs
node tests/check-commands.mjs
node tests/check-docs.mjs
npx --yes prettier@3 --check .
```

- Take every command from `e2ectl <command> --help`, and every docs link from
  `https://docs.e2enetworks.com/llms.txt`.
- For prices, plans, ids and model names, say where to look them up.
- Write steps in plain English. [CONTRIBUTING.md](CONTRIBUTING.md#writing-guides) has the full writing guide.
- Improve the guides before you add a script.
- Add user-visible changes to `CHANGELOG.md`.
- `CLAUDE.md` is a link to this file, so edit this one.
- Merging to `main` publishes the change to users.

# E2E Networks Skills

Run your E2E Cloud work by asking your coding agent, in plain words.

```text
"Serve Qwen3 8B on a GPU and give me the API address"
"Give me a GPU with PyTorch for two hours, then stop it"
"My node is out of disk space. Add 100 GB and mount it at /data"
"What am I paying for right now, and what can I turn off?"
```

Works with Claude Code, Codex, Cursor, OpenCode, GitHub Copilot CLI and Antigravity.

## Install

You need [Node.js](https://nodejs.org) 24 or later. Run this in your terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/e2enetworks-skills/main/scripts/install.sh | bash
```

It asks before each step, and then:

1. installs the latest [`e2ectl`](https://www.npmjs.com/package/@e2enetworks-oss/e2ectl), the E2E command-line tool;
2. runs `e2ectl setup agent`, which adds this skill and two MCP servers to the agents you choose;
3. offers to sign you in to E2E.

Start a new session in your agent afterwards. Run the same command again to update.

| To                        | Run                                          |
| ------------------------- | -------------------------------------------- |
| See what it would change  | `e2ectl setup agent --dry-run`               |
| See what is installed     | `e2ectl setup agent --status`                |
| Remove it                 | `e2ectl setup agent --remove`                |
| Install without questions | the command above, ending `bash -s -- --yes` |

On Windows, run `npm install -g @e2enetworks-oss/e2ectl` and then `e2ectl setup agent`.

### As a plugin

Without Node.js your agent can still answer questions about E2E's docs and prices, but it cannot create or
change anything. In Claude Code:

```text
/plugin install e2e --marketplace e2enetworks-oss/e2enetworks-skills
```

Use the plugin or the installer, not both.

## Sign in

```bash
e2ectl configure
```

It asks for an API key and token, which you
[create in the console](https://docs.e2enetworks.com/tir/personal-access-tokens/how-to/create-a-personal-access-token/),
and whether you use TIR, MyAccount or both. Do this in your own terminal. The agent never needs to see
your key.

## What you can ask for

**On TIR**, E2E's AI platform. New work goes here unless you say otherwise.

- Call an open model by the token, or run your own model on a GPU
- Get a GPU with JupyterLab and SSH
- Fine-tune a model, or train on several machines
- Servers, load balancers, Kubernetes, PostgreSQL, vector databases and storage

**On MyAccount.** What you already run here stays here.

- Nodes: create, resize, back up, connect, and find out why one cannot be reached
- Disks, private networks, reserved addresses and firewall rules
- MySQL, MariaDB and PostgreSQL databases, load balancers and object storage

**On both**

- Put an app or website on a server, with HTTPS
- See what is running, what it costs, and what you can turn off
- Find out why something failed, and open a support ticket if needed

## What the agent will and will not do

- It shows the price and waits for your yes before it creates anything that costs money.
- It names what will be lost and waits for your yes before it deletes anything.
- It never asks for a key, token or password in the chat.
- It tests the result, and tells you what is still billing when it finishes.

These are instructions to your agent, not a lock. Keep your agent's own permission prompts on.

## What is in here

| Part                                                                   | What it is                                                     |
| ---------------------------------------------------------------------- | -------------------------------------------------------------- |
| [`plugins/e2e/skills/use-e2e-cloud`](plugins/e2e/skills/use-e2e-cloud) | The skill: rules, guides and two small scripts                 |
| [`plugins/e2e/.mcp.json`](plugins/e2e/.mcp.json)                       | The two MCP servers: E2E docs search and E2E prices, read-only |
| [`scripts/install.sh`](scripts/install.sh)                             | The installer                                                  |

## Help

Something wrong with the skill, or something missing?
[Open an issue](https://github.com/e2enetworks-oss/e2enetworks-skills/issues). For your account or a running
resource, ask your agent to open a support ticket.

To change the skill, read [CONTRIBUTING.md](CONTRIBUTING.md).

[Privacy policy](https://www.e2enetworks.com/policies/privacy-policy) · MIT licence

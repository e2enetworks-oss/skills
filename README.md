# E2E Networks Skills

Run your E2E Cloud work by asking your coding agent. It covers both parts of E2E: **TIR**, the AI platform with models,
GPUs, training and servers, and **MyAccount**, where you run nodes, databases and networks.

```text
"Add a chatbot to my app with an open model from Token Factory"
"Serve my fine-tuned model on a GPU and give me the API address"
"My node is out of disk space. Add 100 GB and mount it at /data"
"What am I paying for right now, and what can I turn off?"
```

**No GPU needed to start.** With [Token Factory](https://docs.e2enetworks.com/tir/token-factory/) your app calls
open models through an OpenAI-compatible API, and you pay only for the tokens you use.

Works with Claude Code, Codex, Cursor, OpenCode, GitHub Copilot CLI and Antigravity.

## Install

You need [Node.js](https://nodejs.org) 24 or later.

```bash
curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash
```

This adds the skill to your agents, installs [`e2ectl`](https://github.com/e2enetworks-oss/e2ectl), the command-line tool
it uses, and offers to sign you in. Then start a new session in your agent and ask for what you need.

Run it again to update. To remove the skill, put `| bash -s -- --remove` at the end instead of `| bash`.
On Windows, run it inside [WSL](https://learn.microsoft.com/windows/wsl/install).

Prefer a plugin? Use one of these instead, then ask your agent to set up `e2ectl`:

```bash
# Claude Code
claude plugin marketplace add e2enetworks-oss/skills
claude plugin install e2e@e2enetworks

# Codex
codex plugin marketplace add e2enetworks-oss/skills
codex plugin add e2e@e2enetworks
```

## Safety

The skill tells your agent to show the price before it creates anything, to ask before it deletes anything, and
never to ask for your keys. Keep your agent's own permission prompts on as well.

## Help

[Open an issue](https://github.com/e2enetworks-oss/skills/issues) ·
[Contribute](CONTRIBUTING.md) ·
[Privacy policy](https://www.e2enetworks.com/policies/privacy-policy) ·
[MIT licence](LICENSE)

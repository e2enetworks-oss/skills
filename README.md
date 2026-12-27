# E2E Networks Skills

Run your E2E Cloud work, on TIR and MyAccount, by asking your coding agent.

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

This installs the [`e2ectl`](https://github.com/e2enetworks-oss/e2ectl) command-line tool, adds the skill and the
E2E docs and pricing MCP servers to your agents, and offers to sign you in. It asks before it changes anything.
Then start a new session in your agent.

On Windows, run `npm install -g @e2enetworks-oss/e2ectl`, then `e2ectl setup agent`.

| To              | Run                           |
| --------------- | ----------------------------- |
| Sign in         | `e2ectl configure`            |
| Update          | the install command again     |
| Check the setup | `e2ectl setup agent --status` |
| Remove it       | `e2ectl setup agent --remove` |

Only want the Claude Code plugin? `/plugin install e2e --marketplace e2enetworks-oss/skills`

## Safety

The skill tells your agent to show the price before it creates anything, to ask before it deletes anything, and
never to ask for your keys. Keep your agent's own permission prompts on as well.

## Help

[Open an issue](https://github.com/e2enetworks-oss/skills/issues) ·
[Contribute](CONTRIBUTING.md) ·
[Privacy policy](https://www.e2enetworks.com/policies/privacy-policy) ·
[MIT licence](LICENSE)

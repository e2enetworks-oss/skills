---
name: use-e2e-cloud
description: Run AI and cloud work on E2E Networks (TIR and MyAccount) with the e2ectl CLI. Use when the user wants to call an open model through an API (Token Factory, OpenAI-compatible, paid by the token), wants a GPU, wants to serve, fine-tune or train a model, or needs a server, Kubernetes cluster, database, storage or load balancer on E2E; when they manage existing MyAccount nodes, volumes, VPCs, databases, load balancers or support tickets; when they want to put an app on an E2E server; when they ask how something on E2E works, what it costs or what they are being billed for; or when something on E2E is failing. Also use when they mention e2ectl, TIR, MyAccount, Token Factory or e2enetworks.com. Do not use for other clouds, for running a model on the user's own machine, or for general ML or coding questions that do not involve E2E.
license: MIT
compatibility: Needs the e2ectl CLI 0.10 or later (Node.js 24 or later) and internet access.
metadata:
  version: "0.3.0"
---

# E2E Cloud

E2E has two platforms, and `e2ectl` runs both. Help with both equally well.

| Platform      | What it is                                                                                                  | Commands                         |
| ------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **TIR**       | The AI platform: Token Factory, GPUs, model endpoints, training. Also servers, Kubernetes, databases.       | `e2ectl <product> ...`           |
| **MyAccount** | Where many customers already run servers, databases and networks. A server is a "node" here, a "VM" on TIR. | `e2ectl myaccount <product> ...` |

**Without the word `myaccount`, a command always works on TIR.** `vpc`, `ssh-key`, `reserved-ip`,
`security-group` and `project` exist on both, so for a MyAccount user never leave that word out.

## 1. Choose the platform

1. **They already have it on MyAccount: work there.** Do not suggest TIR. The same goes for a new thing that
   belongs with what they have, such as a disk for their node.
2. **It is new and stands alone: suggest TIR** once, in one sentence with a reason. This includes a plain server,
   and a user who runs other things on MyAccount. If they prefer MyAccount, do it there and do not raise it again.
3. **You cannot tell:** ask once, "Is this for something you already run on MyAccount, or new?"
4. **TIR does not have it:** MySQL, MariaDB, CDN, DNS and serverless functions are on MyAccount only. Say so,
   and use MyAccount for that piece.

## 2. Open the guide

Open the one that fits. Open a second only when the job reaches it. In the guides, `<skill-folder>` is the folder
that holds this file.

**TIR.** For anything that calls an AI model, start with Token Factory: it works with OpenAI code and has no
GPU to pay for.

| The user needs                               | Product                         | Guide                                                |
| -------------------------------------------- | ------------------------------- | ---------------------------------------------------- |
| To use an AI model in an app or agent        | **Token Factory**, pay by token | [token-factory](references/token-factory.md)         |
| Their own model, or a dedicated GPU API      | Model endpoint                  | [serve-model](references/serve-model.md)             |
| A GPU to work on: notebook, SSH, experiments | Container                       | [gpu-container](references/gpu-container.md)         |
| To fine-tune or train                        | Container, then a cluster       | [train](references/train.md)                         |
| A server, a website or Kubernetes            | VM, load balancer, Kubernetes   | [vm-and-kubernetes](references/vm-and-kubernetes.md) |
| PostgreSQL, or search by meaning             | Database, vector database       | [databases](references/databases.md)                 |
| Somewhere for data or model files            | Dataset, SFS, PFS, models       | [data-and-models](references/data-and-models.md)     |
| "What am I paying for?", saving, cleaning up | All of them                     | [cost-and-cleanup](references/cost-and-cleanup.md)   |

**MyAccount**

| The user has or needs                                         | Guide                                                  |
| ------------------------------------------------------------- | ------------------------------------------------------ |
| Nodes, disks, SSH keys, images, networks, addresses, firewall | [myaccount-nodes](references/myaccount-nodes.md)       |
| Databases, load balancers, certificates, object storage       | [myaccount-services](references/myaccount-services.md) |
| "What am I paying for?", DNS, CDN, or a move to TIR           | [myaccount](references/myaccount.md)                   |

**Either**

| The job                                      | Guide                                            |
| -------------------------------------------- | ------------------------------------------------ |
| Not signed in, wrong project, CLI is missing | [setup](references/setup.md)                     |
| Put an app or website on a server            | [deploy-app](references/deploy-app.md)           |
| Something failed, hangs or will not start    | [fix](references/fix.md)                         |
| How something works, a limit, a price        | [docs](references/docs.md)                       |
| Open, read or answer a support ticket        | [support-tickets](references/support-tickets.md) |

## 3. Check the sign-in

Run `e2ectl project list` for TIR, or `e2ectl myaccount project list` for MyAccount. If it lists projects,
start the job. If it fails, open [setup](references/setup.md). Do not set up a platform the user does not use.

Every command works in one project and one location: Delhi, Chennai or Chennai3 (TIR only). Say which one
before you create anything. For one command somewhere else, add `--project-id` or `--location`.

## 4. Look things up

Your memory of E2E is out of date. Looking is free and quick:

| You need                     | Do                                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| What a command takes         | `e2ectl <command> --help`. If it disagrees with this skill, the help is right.                       |
| Ids, plans, stock, prices    | The product's own `list` and `plan list`. Never guess an id or a price, or reuse one from elsewhere. |
| How it works, limits, how-to | The docs. Every page has a Markdown copy. Search the index, then read the page:                      |

```bash
curl -fsS https://docs.e2enetworks.com/llms.txt | grep '/tir/' | grep -i 'scale to zero'
curl -fsS https://docs.e2enetworks.com/tir/model-endpoints/how-to/set-workers-and-autoscaling.md
```

For MyAccount use `/myaccount/`. Always filter the index, because it is very long.
[docs](references/docs.md) has the page name of each product, and the prices that `plan list` does not show.

Add `--json` when you need to read a result, such as an id. Leave it out when the user reads it.

## 5. Work with the user

- Ask only when the answer changes what you build. One short question at a time, with two or three choices and
  your suggestion first. Use your question tool if you have one. Suggest a name yourself.
- Use plain words. The user should not need to know the CLI.
- Before a long wait, say what is happening and about how long it takes.

## Rules that always hold

**Money**

1. Reading is free: `list`, `get`, `log`, `metric`, `--help`. Do not ask before you read.
2. Before anything that costs money, show this and **wait for a yes**. The CLI does not ask before it creates
   something billed by the hour, so you must:

   > **Create** model endpoint `qwen-chat` · TIR · Delhi · project `research`
   > Plan and count, price per hour, price for a month (720 hours), before GST
   > Bills until you stop it

3. A yes covers that one action. A bigger plan, more workers or another plan needs a new yes.
4. Suggest hourly billing first. A committed plan is charged up front, is not refunded, and by default **renews and
   charges again**. Offer it only for steady use, show the full amount, and ask what should happen at the end of the
   term (`--post-commit-behavior`; `delete` deletes the resource with its data).

**Deleting, stopping and changing**

5. Before you delete, stop, restart, turn off or detach something, or change a live service, name it, say what is lost
   or goes offline, and wait for a yes. Many commands do it at once without asking. A deleted disk, workspace,
   bucket or database cannot be brought back. Touch only what you made in this chat or what the user named.
6. Some commands ask before they delete, restart or charge. You cannot answer, so they stop with
   `CONFIRMATION_REQUIRED` and name the option to add. Show the user what the command will do. Add the option
   only after their yes.

**Secrets**

7. Never ask for a key, token or password in chat, and never put one on a command line. The user types it into
   `e2ectl` in their own terminal, or saves it in a file only they can read. If they paste one, do not use it:
   tell them to delete it and make a new one.
8. These print secrets: `token create`, `token-factory api-key create`, `eos key create` and every
   `credential get`. Send the output to a new private file, do not read it into the chat, and keep it out of git.
   `set -C` stops you from writing over an older key. If the command fails, delete the empty file it leaves:

   ```bash
   (umask 077; set -C; e2ectl --json token create --name my-app-<random> > my-app-token.json)
   ```

**Finishing**

9. "Running" is not finished. Prove it with a real use: a model reply, an SSH login, a query.
10. End with what you made, how to use it, **what is still billing**, and how to stop it.

## When a command fails

The exit code says what to do. With `--json` the error also has a `code` and a `next_step`.

| Exit | Meaning                                        | Do                                                                    |
| ---- | ---------------------------------------------- | --------------------------------------------------------------------- |
| 1    | E2E refused it, or the change **may have run** | `list` or `get` first. Creating again without looking may bill twice. |
| 2    | The command is wrong, or it needs a yes        | Nothing was changed. Read the message or `--help`.                    |
| 3, 4 | Not signed in, or no project chosen            | [setup](references/setup.md)                                          |
| 5    | A read failed because of the network           | Try again.                                                            |

After two failed tries at the same step, stop and open [fix](references/fix.md). Do not keep trying plans or
settings that cost money.

If a command or option from this skill is unknown, the skill and the CLI are from different releases. Use
`--help` to finish the job, then ask the user to [update both](references/setup.md#1-is-the-cli-there).

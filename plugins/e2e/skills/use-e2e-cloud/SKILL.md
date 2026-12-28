---
name: use-e2e-cloud
description: Run AI and cloud work on E2E Networks (TIR and MyAccount) with the e2ectl CLI. Use when the user wants to call an open model through an API (Token Factory, OpenAI-compatible, paid by the token), wants a GPU, wants to serve, fine-tune or train a model, or needs a server, Kubernetes cluster, database, storage or load balancer on E2E; when they manage existing MyAccount nodes, volumes, VPCs, databases, load balancers or support tickets; when they want to put an app on an E2E server; when they ask how something on E2E works, what it costs or what they are being billed for; or when something on E2E is failing. Also use when they mention e2ectl, TIR, MyAccount, Token Factory or e2enetworks.com. Do not use for other clouds, for running a model on the user's own machine, or for general ML or coding questions that do not involve E2E.
license: MIT
compatibility: Needs the e2ectl CLI 0.10 or later (Node.js 24 or later) and internet access.
metadata:
  version: "0.3.3"
---

# Build and run on E2E Cloud

Start with the user's goal, pick the product that fits, then open its guide and do the work with `e2ectl`.

E2E has two platforms, and `e2ectl` runs both:

- **TIR** is the AI platform: models by API, GPUs, training, and also servers, Kubernetes and databases.
  Commands are `e2ectl <product>`.
- **MyAccount** is where many customers already run servers, databases and networks. Commands are
  `e2ectl myaccount <product>`. Some products, such as `vpc` and `ssh-key`, exist on both platforms: with the
  word `myaccount` you get the MyAccount one, without it the TIR one.

## Choose the platform

- **Something they already run on MyAccount, or a part for it:** work on MyAccount.
- **Something new:** use TIR, and say why in one sentence. If they prefer MyAccount, use MyAccount. For MySQL,
  MariaDB, CDN, DNS and functions, use MyAccount: TIR does not have them.
- **Unclear:** ask, "Is this for something you already run on MyAccount, or new?"

## Check setup

Before the first command, see what is saved:

```bash
e2ectl --json profile list
```

`tir` and `myaccount` show the project and location saved for each platform. If they are there, use them and
tell the user which. If `e2ectl` or the one you need is missing, or a command says the key is refused (exit
3), open [setup](references/setup.md) and set it up with the user in the chat. Then carry on with what they
asked for. Questions about products, docs and prices need no setup.

## What are you trying to do?

Find the closest row and open its guide. A solution can use several rows. **For anything that calls an AI
model, start with Token Factory:** it works with OpenAI code and is paid by the token.

### On TIR

| The user wants to                        | Product                                                  | When to choose it                                               | Guide                                                        |
| ---------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------ |
| Use an AI model in an app or agent       | Token Factory                                            | Open models by API. The first choice for most apps              | [token-factory](references/token-factory.md)                 |
| Serve their own or a fine-tuned model    | Model endpoint                                           | They need their own GPU, or a model Token Factory does not list | [serve-model](references/serve-model.md)                     |
| Work on a GPU                            | Container                                                | Notebooks, SSH, experiments                                     | [gpu-container](references/gpu-container.md)                 |
| Fine-tune or train a model               | Container, training cluster                              | Start on one machine, then grow to a cluster                    | [train](references/train.md)                                 |
| Run a website, API, bot or Docker        | VM                                                       | Full Linux with root access                                     | [vm-and-kubernetes](references/vm-and-kubernetes.md)         |
| Run many services, or use Helm           | Kubernetes                                               | Rolling updates across several machines                         | [vm-and-kubernetes](references/vm-and-kubernetes.md)         |
| Spread traffic over servers              | Load balancer                                            | Several VMs or model endpoints behind one address               | [vm-and-kubernetes](references/vm-and-kubernetes.md)         |
| Add and remove VMs with demand           | Autoscale group                                          | Traffic rises and falls                                         | [Docs](https://docs.e2enetworks.com/tir/tir-auto-scaling.md) |
| Store app data                           | PostgreSQL                                               | The usual app database. Includes pgvector                       | [databases](references/databases.md)                         |
| Search documents by meaning              | pgvector, vector database                                | pgvector to begin with, Qdrant for large collections            | [databases](references/databases.md)                         |
| Keep datasets, model files, shared files | Dataset, model repository, shared file system (SFS, PFS) | Match the storage to how it is read                             | [data-and-models](references/data-and-models.md)             |
| Get told when something changes          | Alerts                                                   | Usage or health passes a limit                                  | [Docs](https://docs.e2enetworks.com/tir/alerts.md)           |

### On MyAccount

| The user wants to                              | Product                          | Guide                                                  |
| ---------------------------------------------- | -------------------------------- | ------------------------------------------------------ |
| Run or change a server, disk, image or SSH key | Node, volume                     | [myaccount-nodes](references/myaccount-nodes.md)       |
| Set up a network, address or firewall          | VPC, reserved IP, security group | [myaccount-nodes](references/myaccount-nodes.md)       |
| Use MySQL, MariaDB or PostgreSQL               | Managed database (DBaaS)         | [myaccount-services](references/myaccount-services.md) |
| Spread traffic, or add a certificate           | Load balancer                    | [myaccount-services](references/myaccount-services.md) |
| Store files                                    | Object storage (EOS)             | [myaccount-services](references/myaccount-services.md) |
| Manage DNS, a CDN, functions or backups        | Console products                 | [myaccount](references/myaccount.md)                   |
| Move to TIR                                    |                                  | [myaccount](references/myaccount.md)                   |

### On both

| The user wants to                             | Guide                                              |
| --------------------------------------------- | -------------------------------------------------- |
| Sign in, switch project, or install the CLI   | [setup](references/setup.md)                       |
| Put an app or website on a server             | [deploy-app](references/deploy-app.md)             |
| See what they pay for, save money or clean up | [cost-and-cleanup](references/cost-and-cleanup.md) |
| Fix something that failed or hangs            | [fix](references/fix.md)                           |
| Know how something works, a limit or a price  | [docs](references/docs.md)                         |
| Open, read or answer a support ticket         | [support-tickets](references/support-tickets.md)   |

For example, a document assistant can use Token Factory for the model and PostgreSQL with pgvector for search,
and a VM for the app. Suggest the pieces the job needs.

## Find current details

Commands, plans, stock and prices change, so look them up:

- **A command:** `e2ectl <command> --help`.
- **Ids, plans, stock and prices:** the product's own `list` and `plan list`. Add `--json` to read a value
  yourself.
- **Anything else:** the docs. Every page has a Markdown copy. Search the index, then read the page:

```bash
curl -fsS https://docs.e2enetworks.com/llms.txt | grep '/tir/' | grep -i 'scale to zero'
curl -fsS https://docs.e2enetworks.com/tir/model-endpoints/how-to/set-workers-and-autoscaling.md
```

## How to work

- **Say where you work.** Each command works in one project and location: tell the user which, or add
  `--project-id` and `--location`.
- **Creating:** show one summary and go ahead on the user's yes. Suggest hourly billing. For steady use, offer
  a committed plan with its full upfront price, and let the user choose what happens at the end: renew, hourly
  or delete.

  > **Create** model endpoint `qwen-chat` · TIR · Delhi · project `research`
  >
  > 1 × `<plan>` · price per hour · price per month (720 hours) · before GST

- **Changing, stopping or deleting:** name the resource and what changes for the user, and go ahead on their
  yes. When a command returns `CONFIRMATION_REQUIRED`, do the same, then add the option it names.
- **Keys and passwords:** the user types them into `e2ectl` in their own terminal, or keeps them in a private
  file. If one is pasted into the chat, help them replace it. When a command prints a secret, send its output
  straight to a new private file:

  ```bash
  (umask 077; set -C; e2ectl --json token create --name my-app-<random> > my-app-token.json)
  ```

- **Talk simply.** One question at a time, with your suggestion first, in plain words.
- **Prove it works** with a real use: a model reply, an SSH login, a query.
- **Finish** with what you made, how to use it, what it costs, and how to stop it.

## When a command fails

Read the message first: it usually says what to do.

| Exit code | Do                                                                 |
| --------- | ------------------------------------------------------------------ |
| 1         | Run `list` or `get` to see what happened, then continue from there |
| 2         | Read the message or `--help`, and correct the command              |
| 3, 4      | Sign in or choose a project: [setup](references/setup.md)          |
| 5         | Try again: the network dropped                                     |

If the same step fails twice, open [fix](references/fix.md).

E2E documentation: <https://docs.e2enetworks.com/llms.txt>

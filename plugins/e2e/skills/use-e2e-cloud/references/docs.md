# Docs and prices

`https://docs.e2enetworks.com` is written so that you can read it directly. Use `curl` as below, or your own
tool for reading web pages.

## Find the page

You know the product: take its page name from the table below. The first command says what it does. The second
lists all its pages, with one line on each:

```bash
curl -fsS https://docs.e2enetworks.com/tir/model-endpoints.md
curl -fsS https://docs.e2enetworks.com/llms.txt | grep '/tir/model-endpoints'
```

You do not know where it is: search the index for a word from the question. If nothing comes back, try a
shorter or more common word:

```bash
curl -fsS https://docs.e2enetworks.com/llms.txt | grep '/myaccount/' | grep -i 'snapshot'
```

Never read the whole index: it has over 1500 lines. Do not guess an address either: a wrong one gives error 404.
Take it from the index.

## What is in a product's folder

| Page               | Read it for                                                   |
| ------------------ | ------------------------------------------------------------- |
| `concepts/`        | How it works, limits, and how it is billed                    |
| `how-to/`          | Steps. Mostly for the console: where a command exists, use it |
| `troubleshooting/` | Error messages, what causes them and the fix                  |
| `faq.md`           | Short answers to common questions                             |

Links inside a page look like `/tir/tir-vm/how-to/create-a-vm/#network`. To read one, put
`https://docs.e2enetworks.com` in front, drop everything after the last word, and add `.md`:
`https://docs.e2enetworks.com/tir/tir-vm/how-to/create-a-vm.md`.

When you tell the user something from the docs, give them the link without `.md`.

## Page names

They are often not the same as the command.

| Command on TIR                     | Page                                                          |
| ---------------------------------- | ------------------------------------------------------------- |
| `token-factory`                    | `/tir/token-factory`                                          |
| `endpoint`                         | `/tir/model-endpoints`                                        |
| `model-library`                    | `/tir/models`                                                 |
| `model`                            | `/tir/model-repository`                                       |
| `external-integration`             | `/tir/integrations`                                           |
| `container`                        | `/tir/tir-instance`                                           |
| `registry`                         | `/tir/tir-container-registry`                                 |
| `training-cluster`                 | `/tir/tir-slurm-cluster`                                      |
| `private-cluster`                  | `/tir/tir-private-cluster`                                    |
| `dataset`                          | `/tir/tir-object-storage`, `/tir/tir-block-storage`           |
| `sfs`, `pfs`                       | `/tir/tir-sfs`, `/tir/tir-pfs`                                |
| `vm`, `vm snapshot`                | `/tir/tir-vm`, `/tir/tir-snapshots`                           |
| `autoscale-group`, `load-balancer` | `/tir/tir-auto-scaling`, `/tir/tir-load-balancer`             |
| `kubernetes`                       | `/tir/tir-kubernetes`                                         |
| `database`, `vector-db`            | `/tir/tir-dbaas`, `/tir/vector-database`                      |
| `vpc`, `reserved-ip`               | `/tir/tir-vpc`, `/tir/tir-reserved-ip`                        |
| `security-group`, `firewall`       | `/tir/tir-security-group`, `/tir/tir-firewall`                |
| `ssh-key`, `token`, `alert`        | `/tir/ssh-keys`, `/tir/personal-access-tokens`, `/tir/alerts` |
| `project`, `account`               | `/tir/projects`, `/tir/tir-iam`, `/tir/tir-billing`           |

| Command on MyAccount | Page                                                          |
| -------------------- | ------------------------------------------------------------- |
| `node`, `image`      | `/myaccount/node`, `/myaccount/gpu-node`, `/myaccount/images` |
| `volume`             | `/myaccount/volumes`                                          |
| `dbaas`              | `/myaccount/database`                                         |
| `lb`                 | `/myaccount/load-balancer`                                    |
| `eos`                | `/myaccount/object-storage`                                   |
| `vpc`, `reserved-ip` | `/myaccount/vpc`, `/myaccount/reserved-ip`                    |
| `security-group`     | `/myaccount/security-group`                                   |
| `project`            | `/myaccount/account`, `/myaccount/billing`                    |

MyAccount products with no command, which the user runs in the console: `/myaccount/dns`, `/myaccount/cdn`,
`/myaccount/kubernetes`, `/myaccount/functions`, `/myaccount/sfs`, `/myaccount/auto-scaling`,
`/myaccount/cdp-backup`, `/myaccount/monitoring`.

## Prices

Take them from the first place that has them. If none does, say that you could not find the price.

1. **`plan list`** of the product shows what this account can buy in this location, with the price. It exists
   for endpoints, containers, VMs, training clusters, private clusters, Kubernetes, databases, vector databases,
   load balancers, firewalls and autoscale groups, and on MyAccount for nodes, volumes, databases, load
   balancers and VPCs.
2. **`e2ectl token-factory model list`** shows the price per million tokens.
3. **`curl -fsS https://www.e2enetworks.com/pricing.md`** has object storage, PFS, saved images, snapshots and
   CDP backups.
   Its SFS price is for MyAccount.
4. **The console** shows the price of the rest on the page where you create it: SFS, disk datasets and reserved IPs. Ask
   the user to read it there.

A month is 720 hours. Prices are before 18% GST. The price of a plan covers all its GPUs, but many products
charge it **per node or per worker**: multiply before you show it.

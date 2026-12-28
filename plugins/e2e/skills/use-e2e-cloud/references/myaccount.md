# MyAccount: start here

Many people run their business on MyAccount. Give them the same care as anyone on TIR: do the job
they asked for, on the resources they have. Do not turn a MyAccount request into a talk about TIR.

Sign-in, or a wrong project: [setup](setup.md). The rules in SKILL.md on money, deletes and secrets apply here too.

Nothing listed, but the user says they have nodes? Look in the other location and the other projects
before you say there is nothing: add `--location Chennai` or `--project-id <project-id>` to the command.

## What is there, and what does it cost?

```bash
e2ectl --json myaccount node list
e2ectl --json myaccount volume list
e2ectl --json myaccount dbaas list
e2ectl --json myaccount lb list
e2ectl --json myaccount reserved-ip list
e2ectl --json myaccount image list
e2ectl --json myaccount vpc list
e2ectl --json myaccount eos bucket list
```

Snapshots bill too: `e2ectl myaccount node snapshot list <node-id>` and
`e2ectl myaccount volume snapshot list <volume-id>`.

These cover one project in one location. The CLI does not see [products without a command](docs.md#page-names), such
as Kubernetes, shared storage (SFS), scale groups and file backups. Say what you did not check, and ask the user to look
at those in the console.

Show it as a [table with prices](cost-and-cleanup.md#what-is-running-and-what-does-it-cost), the most expensive first.
The real bill: `https://docs.e2enetworks.com/myaccount/billing/how-to/read-your-account-statement.md`

**Powered-off nodes and load balancers, and stopped databases, are still billed in full.** Only deleting them ends the
charge. E1 and E1WC nodes are the exception: **Stop**, in the console, pauses the compute charge but not the storage
(`https://docs.e2enetworks.com/myaccount/node/how-to/stop-a-node.md`).

Usual places to save: volumes that are not attached, reserved addresses that are not in use, old images
and snapshots, nodes nobody uses, and committed plans for nodes that run all year.

Before you delete anything, go through [this checklist](cost-and-cleanup.md#before-you-delete).

## Console only

`e2ectl` has no commands for these. Read the page, then give the user the steps:

| Product                             | Page                                                                                                                        |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| DNS                                 | `https://docs.e2enetworks.com/myaccount/dns/how-to/add-a-dns-record.md`                                                     |
| CDN                                 | `https://docs.e2enetworks.com/myaccount/cdn/get-started.md`                                                                 |
| Kubernetes, functions, SFS, scaling | [Page names](docs.md#page-names)                                                                                            |
| Backups on a schedule               | `https://docs.e2enetworks.com/myaccount/cdp-backup.md`. Each node has a licence, charged for the whole month, plus storage. |
| Alerts                              | `https://docs.e2enetworks.com/myaccount/node/how-to/set-up-alerts-on-a-node.md`                                             |
| Convert to committed                | `https://docs.e2enetworks.com/myaccount/node/how-to/convert-a-node-to-committed.md`                                         |

## If they decide to move to TIR

Do it as a copy, not as a cut. Build it on TIR, copy the data, test it, let the user switch the traffic,
and keep the old one until they say it can go. Tell them that both bill meanwhile.

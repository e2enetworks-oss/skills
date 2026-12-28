# MyAccount: start here

Many people run their business on MyAccount. Do the job they asked for, on the resources they have.

Sign-in, or a wrong project: [setup](setup.md).

A list that comes back empty may be for another place: try `--location Chennai` or
`--project-id <project-id>`.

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

Then the snapshots: `e2ectl myaccount node snapshot list <node-id>` and
`e2ectl myaccount volume snapshot list <volume-id>`.

These cover one project in one location. For Kubernetes, shared storage (SFS), scale groups and file backups,
the user looks in the console ([page names](docs.md#page-names)).

Show it as a [table with prices](cost-and-cleanup.md#what-is-running-and-what-does-it-cost), the most
expensive first. The real bill:
`https://docs.e2enetworks.com/myaccount/billing/how-to/read-your-account-statement.md`

Nodes, load balancers and databases are billed until they are deleted, also when powered off. E1 and E1WC
nodes have a **Stop** in the console that pauses the compute charge:
`https://docs.e2enetworks.com/myaccount/node/how-to/stop-a-node.md`

Usual places to save: volumes that are not attached, reserved addresses that are not in use, old images and
snapshots, nodes nobody uses, and committed plans for nodes that run all year.

Before you delete anything, go through [this checklist](cost-and-cleanup.md#before-you-delete).

## Console only

`e2ectl` has no commands for these. Read the page, then give the user the steps:

| Product                             | Page                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| DNS                                 | `https://docs.e2enetworks.com/myaccount/dns/how-to/add-a-dns-record.md`                |
| CDN                                 | `https://docs.e2enetworks.com/myaccount/cdn/get-started.md`                            |
| Kubernetes, functions, SFS, scaling | [Page names](docs.md#page-names)                                                       |
| Backups on a schedule               | `https://docs.e2enetworks.com/myaccount/cdp-backup.md`. Priced per node, plus storage. |
| Alerts                              | `https://docs.e2enetworks.com/myaccount/node/how-to/set-up-alerts-on-a-node.md`        |
| Convert to committed                | `https://docs.e2enetworks.com/myaccount/node/how-to/convert-a-node-to-committed.md`    |

## If they decide to move to TIR

Build it on TIR, copy the data, test it, let the user switch the traffic, and keep the old one until they say
it can go. Both are billed in the meantime.

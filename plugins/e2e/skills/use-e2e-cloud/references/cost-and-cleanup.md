# Cost and cleanup

The list below is for TIR. The list for MyAccount is in
[what is there and what does it cost](myaccount.md#what-is-there-and-what-does-it-cost). If the user asks
about "everything", check both. The rest of this guide is for both.

## What is running and what does it cost?

List what bills by the hour. These are reads, so run them together:

```bash
e2ectl --json endpoint list
e2ectl --json container list
e2ectl --json vm list
e2ectl --json training-cluster list
e2ectl --json kubernetes list
e2ectl --json database list
e2ectl --json vector-db list
e2ectl --json load-balancer list
e2ectl --json private-cluster list
e2ectl --json autoscale-group list
e2ectl --json firewall list
```

Then storage and addresses:

```bash
e2ectl --json dataset list
e2ectl --json sfs list
e2ectl --json pfs list
e2ectl --json model list
e2ectl --json registry list
e2ectl --json reserved-ip list
e2ectl --json vpc list
e2ectl --json vm snapshot list
```

These cover one project in one location. Repeat with `--location` for Delhi, Chennai and Chennai3, and with
`--project-id` for the other projects in `e2ectl project list`. Say which ones the table covers.

Show a table: name, type, location, status, price per hour, price per month (720 hours), and what you suggest.
Put the most expensive first. Prices come from the item itself, else from [these places](docs.md#prices). If
none has it, write "price not found".

These are list prices before GST. The bill itself is in the TIR console:
`https://docs.e2enetworks.com/tir/tir-billing/how-to/analyse-usage.md`

## What stopping does on TIR

On MyAccount, powering off does not end the charge: see
[what is there and what does it cost](myaccount.md#what-is-there-and-what-does-it-cost).

| Product          | Stop                                             | What is billed after a stop                                            |
| ---------------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| Model endpoint   | `e2ectl endpoint stop <endpoint-id>`             | No compute                                                             |
| Container        | `e2ectl container stop <container-id>`           | Workspace above the included size                                      |
| VM               | `e2ectl vm stop <vm-id>`                         | Disk above the included size                                           |
| Vector database  | `e2ectl vector-db stop <vector-db-id>`           | Disk above 30 GB per node, and snapshots                               |
| PostgreSQL       | `e2ectl database stop <database-id>`             | Everything, until it is deleted                                        |
| Training cluster | `e2ectl training-cluster terminate <cluster-id>` | SFS, PFS and datasets. The cluster is deleted.                         |
| Kubernetes       | No stop                                          | Everything, until you scale the pools down or delete the cluster       |
| Load balancer    | No stop                                          | Everything, until you delete it                                        |
| Autoscale group  | `e2ectl autoscale-group stop <group-id>`         | Disk above 30 GB for each VM                                           |
| Firewall         | `e2ectl firewall stop <firewall-id>`             | Its reserved address. Its VPC has no internet until you start it again |

Committed plans are already paid for. They renew by default, so ask whether the user wants the next term.

## Good places to save

Suggest these when they apply, with the amount saved:

- An endpoint nobody has called: look at
  `e2ectl endpoint metric list <endpoint-id> --section overview --interval 7d`. Stop it, or let it drop to
  zero workers.
- Light use of an open model on a dedicated GPU: move it to [Token Factory](token-factory.md), which has no
  hourly charge.
- A container left on overnight: stop it.
- A GPU much larger than the job needs: a smaller plan.
- Storage, saved images, snapshots and reserved addresses left behind after their machine was deleted.
- Steady use all month: a committed plan. Take it from the committed plans in `plan list`, and show the full
  upfront amount.

## Before you delete

1. Show the exact list: name, id, location, what is lost, and what it saves.
2. Check whether something uses it. `mounted` on a dataset does not count endpoints or training clusters, so
   look at those too.
3. Offer a copy first if there is data in it. Snapshots of a database or a MyAccount node go with it, so
   export the data instead.
4. Go ahead when the user says yes to that list.
5. Delete the machine first, then its storage.
6. List again and report what is gone and what still bills.

If the user is unsure, stop it instead, or leave it for now. Delete resources one by one: `project delete`
removes the whole project, in every location.

## Estimate before building

Take each price from [these places](docs.md#prices) and show the sum: price × number of nodes or workers × 720
hours, plus storage per GB per month.

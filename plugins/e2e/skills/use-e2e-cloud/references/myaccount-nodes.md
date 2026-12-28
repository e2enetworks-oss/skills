# MyAccount nodes, disks and networks

## Look

```bash
e2ectl myaccount node list
e2ectl myaccount node get <node-id>
```

`node get` shows the status, plan, addresses and deletion protection.

## Create a node

Take the plan and image names from the catalogue:

```bash
e2ectl myaccount node os list
e2ectl myaccount node plan list --display-category "Linux Virtual Node" --category "Ubuntu" \
  --os "Ubuntu" --os-version "24.04" --min-vcpu 4 --min-ram 8
e2ectl myaccount ssh-key list
```

Take the four values from one row of `os list`. For a GPU node, use the row with display category `GPU`, and
add `--gpu-type`. No SSH key yet:

```bash
e2ectl myaccount ssh-key create --name laptop --public-key-file ~/.ssh/id_ed25519.pub
```

Show the plan and price, wait for a yes, then:

```bash
e2ectl myaccount node create --name web-1 --plan <plan> --image <image> --ssh-key-id <ssh-key-id> --wait
```

E1 and E1WC plans also need `--disk <GB>`. Then test the login with `ssh root@<address>`. If `--wait` runs out
of time, follow the same node with `node get`.

## Change a node

| The user wants      | Command                                                                    | Good to know                                                                                                         |
| ------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Restart it          | `e2ectl myaccount node reboot <node-id>`                                   | Offline for a short time.                                                                                            |
| Turn it off         | `e2ectl myaccount node power-off <node-id>`                                | Shut the system down over SSH first. It is [billed](myaccount.md#what-is-there-and-what-does-it-cost) as before.     |
| Turn it on          | `e2ectl myaccount node power-on <node-id>`                                 |                                                                                                                      |
| Prevent a deletion  | `e2ectl myaccount node protect <node-id>`                                  | Suggest it for production nodes.                                                                                     |
| Save it as an image | `e2ectl myaccount node image create <node-id> --name <image-name>`         | Images are billed as storage.                                                                                        |
| Add an SSH key      | `e2ectl myaccount node ssh-key attach <node-id> --ssh-key-id <ssh-key-id>` |                                                                                                                      |
| Delete it           | `e2ectl myaccount node delete <node-id>`                                   | The disk and its snapshots go with it. To keep a copy, make an image first. `--reserve-public-ip` keeps the address. |

### Make it bigger

Works for Linux nodes in the C3, M3, SDC3 and E1 families, always to the same size or bigger. The node is off
during the change. Details: `https://docs.e2enetworks.com/myaccount/node/how-to/upgrade-node-plan.md`

Find the new plan as in [create a node](#create-a-node), and show both prices. On a yes:

1. Back it up: a dump of any database, then a saved image. Wait until `e2ectl myaccount image list` shows it.
   Back up attached volumes separately.
2. Shut the node down over SSH, and power it off.
3. An upgrade needs a node without snapshots. List them, delete them on the user's yes, then upgrade:

```bash
e2ectl myaccount node snapshot list <node-id>
e2ectl myaccount node snapshot delete <node-id> <snapshot-id>
e2ectl myaccount node upgrade <node-id> --plan <plan>
```

The node then starts by itself. If it still says "Powered off", use `node power-on`. Check `nproc` and
`free -h` over SSH, and that the user's app is up.

## Backups

```bash
e2ectl myaccount node snapshot create <node-id> --name before-change
e2ectl myaccount node snapshot list <node-id>
```

Take one before a big change such as an operating system upgrade. To restore, make an image from it, then a
new node from that image:

```bash
e2ectl myaccount node image create <node-id> --snapshot-id <snapshot-id> --name restored
e2ectl myaccount image list
e2ectl myaccount node create --name web-1-restored --plan <plan> --image <image> --saved-image-id <template-id>
```

`--image` is still the catalogue image. The template id comes from `image list`.

## Disks (volumes)

**"No space left"?** First see what is full and what fills it:

```bash
ssh root@<address> 'df -h; du -xh / --max-depth=2 2>/dev/null | sort -h | tail -15'
```

If SSH no longer answers because the disk is full, follow
`https://docs.e2enetworks.com/myaccount/node/troubleshooting/performance-and-resources.md`.

For a full root disk, clear what is not needed, or move a large data folder onto a new volume while its
service is stopped. On E1 nodes the root disk itself can grow:
`https://docs.e2enetworks.com/myaccount/node/how-to/increase-root-storage.md`

**Add a disk.** First list the disks that are there, so you can spot the new one. Then create and attach it,
and list them again:

```bash
ssh root@<address> 'lsblk -o NAME,SIZE,FSTYPE,UUID,MOUNTPOINT'
e2ectl myaccount volume plan list --available-only
e2ectl myaccount volume create --name data-1 --size <GB>
e2ectl myaccount node volume attach <node-id> --volume-id <volume-id>
ssh root@<address> 'lsblk -o NAME,SIZE,FSTYPE,UUID,MOUNTPOINT'
```

Then prepare and mount it inside the node:

1. The new disk is the line that was not there before, and its size matches.
2. Follow `https://docs.e2enetworks.com/myaccount/volumes/how-to/mount-a-volume-on-linux.md`. Format only a
   disk with an empty `FSTYPE`, after the user confirms its name. A filled `FSTYPE` means it already holds
   data: mount it as it is.
3. Make the mount survive a restart: use the disk's UUID in `/etc/fstab`, with the `nofail` option.
4. Run `mount -a` to test that line, then check with `df -h`.

Grow a disk with `e2ectl myaccount volume resize <volume-id> --size <GB>` while it is attached and has no
snapshots. Then grow the filesystem inside the node.

Before you detach one, stop what uses it, unmount it and remove its `/etc/fstab` line.

## Network

**Firewall rules (security groups).** The rules are a JSON file, in MyAccount's own format:

```json
[
  {
    "rule_type": "Inbound",
    "protocol_name": "Custom_TCP",
    "port_range": "22",
    "network": "any"
  },
  { "rule_type": "Outbound", "protocol_name": "All", "network": "any" }
]
```

For a website, add the same inbound rule for port 80 and for port 443. Then:

```bash
e2ectl myaccount security-group list
e2ectl myaccount security-group create --name web --rules-file ./rules.json
e2ectl myaccount node security-group attach <node-id> --security-group-id <security-group-id>
```

A new node starts with a default group that allows everything. After you attach yours, check that SSH works,
then detach the default one with
`e2ectl myaccount node security-group detach <node-id> --security-group-id <default-group-id>`.

- To change rules, start from `e2ectl --json myaccount security-group get <security-group-id>`, edit that list
  and keep port 22. `security-group update` then sets the whole list. It also needs `--name`.
- A group can serve several nodes, so a change reaches all of them.
- Keep databases and admin pages private.
- If a port seems closed, look at the node's own firewall too (`ufw`, `firewalld`).

**Private network (VPC)**, so nodes can talk without going over the internet. Show the price of a new one
first.

```bash
e2ectl myaccount vpc list
e2ectl myaccount vpc plan list
e2ectl myaccount vpc create --name app-net --cidr-source e2e
e2ectl myaccount node vpc attach <node-id> --vpc-id <vpc-id>
```

**An address that stays the same:**

```bash
e2ectl myaccount reserved-ip reserve --node-id <node-id>
e2ectl myaccount reserved-ip attach <ip-address> --node-id <node-id>
```

`reserve` keeps the address the node has now. `reserved-ip create` gets a new one. Both are billed while kept.

## A node cannot be reached

Check in this order, and stop at the first problem:

1. `node get`: is it running? Is this the right project and location?
2. Does port 22 answer: `nc -vz <address> 22`. No answer: the security group or the node's own firewall blocks
   it, or the node has no public address.
3. It answers, but the login fails: wrong key or wrong user name. The default is `root`.
4. The node runs, but nothing answers: ask before a reboot. If that does not help, the user opens the console:
   `https://docs.e2enetworks.com/myaccount/node/how-to/open-the-node-console.md`. It asks for a password set
   on the node earlier. Without one, use recovery mode:
   `https://docs.e2enetworks.com/myaccount/node/how-to/enable-recovery-mode.md`
5. Still stuck: offer a [support ticket](support-tickets.md).

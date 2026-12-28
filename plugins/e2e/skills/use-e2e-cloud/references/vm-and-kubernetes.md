# Servers and Kubernetes on TIR

| The user wants                                             | Use                                                         |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| A website, API, bot, Docker or anything needing full Linux | VM                                                          |
| Notebooks and GPU experiments                              | Container: [gpu-container](gpu-container.md)                |
| Many services, rolling updates, or an existing Helm setup  | Kubernetes. For one small app, a VM is simpler and cheaper. |

## VM

```bash
e2ectl vm image list
e2ectl vm plan list --image-version-id <image-version-id>
e2ectl ssh-key list
```

No key yet: see [gpu-container](gpu-container.md#2-ssh-key). Show the price, wait for a yes, then:

```bash
e2ectl vm create --name web-1 --image-version-id <image-version-id> --plan-id <plan-id> \
  --ssh-key-id <ssh-key-id> --wait
e2ectl vm get <vm-id>
```

`get` shows the SSH command. Test the login; SSH can take a few more seconds after `ready`.

**Open it to the internet.** By default only SSH is open. For a website, make a security group that opens
ports 80 and 443. Its rules go in a file such as `rules.json`:

```json
[
  {
    "rule_type": "inbound",
    "protocol_type": "CustomTCP",
    "ports": [80, 443],
    "network_type": "any"
  },
  {
    "rule_type": "outbound",
    "protocol_type": "AllTraffic",
    "network_type": "any"
  }
]
```

```bash
e2ectl security-group create --name web --rules-file ./rules.json
e2ectl vm security-group attach <vm-id> --security-group-id <security-group-id>
```

Keep databases and admin pages private, and limit SSH to the user's own address when they have a fixed one.

**Using a domain?** Keep the address first, because it can change after a stop:
`e2ectl reserved-ip reserve --vm-id <vm-id>`. It is billed by the month, in advance.

Then the user points the domain at it. For domains on E2E, see [myaccount](myaccount.md#console-only).

**Put an app on it:** [deploy-app](deploy-app.md).

A stopped VM costs only the disk above the included size.

## Load balancer

Spreads web traffic over several VMs or model endpoints. For one server, [deploy-app](deploy-app.md) gives you
HTTPS without it.

```bash
e2ectl load-balancer plan list
e2ectl load-balancer create --name web-lb --plan-id <plan-id> --no-ha --wait
e2ectl load-balancer backend-group create <load-balancer-id> --name web --port 80 --vm-id <vm-id>
e2ectl load-balancer rule create <load-balancer-id> --name all --forward <backend-group-id>
e2ectl load-balancer get <load-balancer-id>
```

`--no-ha` runs one copy, for a trial. Leave it out for production: two copies, at twice the price. Open the
site through the load balancer's address to check it.

For the user's own domain, use `e2ectl load-balancer domain add`. Chennai issues a free certificate. In Delhi
the user uploads one with `e2ectl load-balancer certificate create`.

## Kubernetes

Look up the versions and plans:

```bash
e2ectl kubernetes version list
e2ectl kubernetes plan list
```

Add up the control plane, all worker nodes and the VPC. Show the total and wait for a yes.

```bash
e2ectl vpc create --name k8s-net --cidr 172.16.0.0/16 --wait
e2ectl kubernetes create --name prod --version-id <version-id> --vpc-id <vpc-id> \
  --control-plane-plan-id <plan-id> --control-plane-nodes 1 \
  --node-pool-name workers --node-pool-plan-id <plan-id> --node-pool-nodes 2 --wait
```

- Three control plane nodes for production, one for a trial.
- Need GPUs? Add the GPU pool in this first create, so the GPU operator is installed with it.
- It can take up to an hour.

Connect:

```bash
e2ectl kubernetes kubeconfig update <cluster-id> --no-set-current-context
kubectl --context <context-name> get nodes
```

This adds the cluster to the user's kubeconfig and keeps their present cluster selected. The kubeconfig works
like a password, so keep it private.

Then use `kubectl` as usual, always with `--context`. Deleting a cluster deletes its volumes, so copy out any
data first. Then delete the reserved addresses it leaves behind.

# MyAccount databases, load balancers and storage

## Databases

MySQL, MariaDB and PostgreSQL. `--type` is `sql` for MySQL, `maria` or `postgres`.

```bash
e2ectl myaccount dbaas list
e2ectl myaccount dbaas engine list --type sql
e2ectl myaccount dbaas plan list --type sql --db-version <version>
```

A database is billed until it is deleted, running or stopped. Show the price and wait for a yes. The user
saves the first password to a file only they can read. It needs 16 to 30 characters, with a capital letter, a
small letter, a digit and one of `#?!@$%^&|,.:<>{}()`.

```bash
e2ectl myaccount dbaas create --name app-db --type sql --db-version <version> --plan "<plan>" \
  --database-name app --password-file ./db-password
```

- App on a node in the same private network? Add `--vpc-id <vpc-id> --no-public-ip`.
- Otherwise add the app's address to the whitelist as soon as the database is ready. An empty whitelist allows
  every address, so keep at least one entry:

```bash
e2ectl myaccount dbaas whitelist list <dbaas-id>
e2ectl myaccount dbaas whitelist add <dbaas-id> --ip 203.0.113.10
```

`e2ectl myaccount dbaas get <dbaas-id>` shows the address and port. The user connects with their usual client
as `admin` and types the password. Test with `select 1`.

| The user wants                         | Do                                                                                                       |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A new password                         | `e2ectl myaccount dbaas reset-password <dbaas-id> --password-file ./new-password`. Then update the apps. |
| No public access                       | See [take a database off the internet](#take-a-database-off-the-internet).                               |
| Backups, stop, a bigger plan, replicas | Console only. Steps: `https://docs.e2enetworks.com/myaccount/database.md`                                |
| To delete it                           | `e2ectl myaccount dbaas delete <dbaas-id>`. Offer a copy of the data first.                              |

### Take a database off the internet

In this order, the app keeps its database:

1. Put the database and the app's node in the same VPC:

   ```bash
   e2ectl myaccount dbaas vpc attach <dbaas-id> --vpc-id <vpc-id>
   e2ectl myaccount node vpc attach <node-id> --vpc-id <vpc-id>
   ```

2. If its whitelist has entries, the VPC's address range must be on it too. If the CLI does not take a range,
   the user adds it in the console:
   `https://docs.e2enetworks.com/myaccount/database/how-to/whitelist-an-ip-address.md`
3. Change the app to the database's private address, and test it.
4. Ask what else connects from outside. Then, after a yes:
   `e2ectl myaccount dbaas public-ip detach <dbaas-id>`.

**Cannot connect:** check the status, then the whitelist (the user's address may have changed), then the
address, port, user and password.

## Load balancers

`HTTP`, `HTTPS` or `BOTH` for websites and APIs. `TCP` for anything else.

```bash
e2ectl myaccount lb list
e2ectl myaccount lb plan list
e2ectl myaccount node list
```

Servers are written `name:ip:port`, with the node's private address:

```bash
e2ectl myaccount lb create --name web-lb --plan <plan> --frontend-protocol HTTP \
  --backend-group-name web --backend-group-protocol HTTP \
  --backend-group-server web-1:192.168.1.1:8080 \
  --backend-group-server web-2:192.168.1.2:8080
```

- HTTPS needs a certificate that is already in MyAccount: `e2ectl myaccount ssl list`, then
  `--ssl-certificate-id <certificate-id>`. The user imports one in the console:
  `https://docs.e2enetworks.com/myaccount/load-balancer/how-to/add-an-ssl-certificate.md`
- For a domain, the user points it at the load balancer's public address, where the domain is managed.
- Two firewalls must allow the traffic: the load balancer's (80 and 443 from everyone) and each server's (the
  app's port from the load balancer's private address). The first is set in the console:
  `https://docs.e2enetworks.com/myaccount/load-balancer/how-to/manage-network-and-security-groups.md`
- `TCP` also needs `--port`.
- For a private one: `--lb-type internal --vpc-id <vpc-id>`.
- It checks each web server by opening `/`, so that path should answer.

Swap a server without downtime. Add the new one, test it, then remove the old one:

```bash
e2ectl myaccount lb backend server add <load-balancer-id> --backend-group-name web \
  --backend-group-server web-3:192.168.1.3:8080
e2ectl myaccount lb backend server remove <load-balancer-id> --backend-group-name web \
  --backend-group-server-name web-1
```

Add HTTPS to one that has only HTTP:

```bash
e2ectl myaccount lb update <load-balancer-id> --frontend-protocol BOTH \
  --ssl-certificate-id <certificate-id> --redirect-http-to-https
```

To move a load balancer into a VPC, pick a quiet time with the user and attach every server to the VPC. Then
run `e2ectl myaccount lb vpc attach <load-balancer-id> --vpc-id <vpc-id>`, and change the backend list and
firewalls to the servers' new addresses.

## Object storage (EOS)

```bash
e2ectl myaccount eos bucket list
e2ectl myaccount eos bucket create my-bucket
```

An app needs an access key. Save it to a private file:

```bash
(umask 077; set -C; e2ectl --json myaccount eos key create --name myapp > eos-key.json)
e2ectl myaccount eos key list
e2ectl myaccount eos access grant my-bucket --access-key <access-key> --role writer
```

Give the smallest role that works: `reader`, `writer` or `admin`. Take the access key from `key list`. Files
are copied with an S3 tool such as `mc`; the user enters the secret when the tool asks for it.

Deleting a bucket deletes the files in it.

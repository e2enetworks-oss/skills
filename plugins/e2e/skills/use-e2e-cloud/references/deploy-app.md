# Put an app on a server

The same steps work on a TIR VM and on a MyAccount node. You need the address, SSH access as `root`, and ports
80 and 443 open: [TIR](vm-and-kubernetes.md#vm), [MyAccount](myaccount-nodes.md#network).

## 1. Look at the project and the server

On the user's computer, read the project: `package.json`, `requirements.txt`, `go.mod`, `Dockerfile`. On the
server:

```bash
ssh root@<address> 'cat /etc/os-release; ss -tlnp; ls /etc/nginx/sites-enabled /var/www; docker ps'
```

If something already runs there, tell the user, and give the new app its own port and site file.

| The project                             | How to run it                                          |
| --------------------------------------- | ------------------------------------------------------ |
| Has a `Dockerfile` or a compose file    | Docker, with `restart: unless-stopped`                 |
| React, Vue, Svelte, or any static site  | Build on the user's computer, upload the result, nginx |
| Next.js with a server, Express, Fastify | Node.js as a system service, nginx in front            |
| FastAPI, Django, Flask                  | Virtual environment, system service, nginx in front    |
| Go, Rust                                | Build for Linux, upload one file, system service       |

Say your plan in two or three lines and get a yes.

## 2. Prepare the server and copy the code

Install only what the project needs. On Ubuntu or Debian, for nginx and a free certificate:

```bash
ssh root@<address> 'apt-get update && apt-get install -y rsync nginx certbot python3-certbot-nginx'
```

For Node.js, Python or Docker, use the version the project asks for (`.nvmrc`, `engines`, `Dockerfile`) and
the steps on its own site. The version in Ubuntu is often too old.

Copy only the files that git knows. This leaves out keys, `.env` files, `node_modules` and local builds:

```bash
git ls-files -z | rsync -az --from0 --files-from=- ./ root@<address>:/var/www/<app>/
```

Check `git status` for new files that still need `git add`. If the project does not use git, run
`rsync -azn --itemize-changes` with an `--exclude` for each of `.env*`, `*.env`, `*-key.json`, `*-token.json`,
`*.pem`, `node_modules`, `.next`, `dist` and `.git`. Read the list, then run it without `n`.

Settings and passwords go in their own file, readable by root only:

```bash
ssh root@<address> 'umask 077; cat > /etc/<app>.env' < ./production.env
```

Then make a user for the app, install its packages and build it on the server, for example:

```bash
ssh root@<address> 'useradd --system --create-home <app>; chown -R <app>: /var/www/<app>'
ssh root@<address> 'cd /var/www/<app> && sudo -u <app> npm ci && sudo -u <app> npm run build'
```

Skip `npm run build` if `package.json` has no build script. For a static site or a small server, build on the
user's computer and upload the result, for example `rsync -az dist/ root@<address>:/var/www/<app>/`.

## 3. Run it as a service

It must start again after a crash and after a reboot. Write this file locally, then copy it to
`/etc/systemd/system/<app>.service`:

```ini
[Unit]
Description=<app>
After=network-online.target
Wants=network-online.target

[Service]
User=<app>
WorkingDirectory=/var/www/<app>
EnvironmentFile=-/etc/<app>.env
ExecStart=<full path and command>
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

The app runs as its own user and listens on `127.0.0.1`. nginx is the part that faces the internet.

```bash
ssh root@<address> 'systemctl daemon-reload && systemctl enable --now <app>'
ssh root@<address> 'systemctl status <app> --no-pager'
```

If it does not start, `journalctl -u <app> -n 50 --no-pager` shows why.

## 4. nginx and HTTPS

Put the site in its own file, `/etc/nginx/sites-available/<app>`, and link it from `sites-enabled`. Run
`nginx -t`, then `systemctl reload nginx`. For an app, pass requests on to its port and send the `Host`,
`X-Forwarded-For` and `X-Forwarded-Proto` headers. For a static site, set `root`, and send unknown paths to
`index.html` if the app does its own routing.

For HTTPS the domain must already point to this server. Check, then ask for the user's email address, which
goes to Let's Encrypt:

```bash
dig +short <domain>
ssh root@<address> 'certbot --nginx -d <domain> --non-interactive --agree-tos -m <email> --redirect'
```

If certbot fails, its message says what to fix, usually DNS or port 80.

## 5. Prove it, then finish

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://<domain>/
```

Test from the user's computer, and open the real page too. Then tell the user the address, where the files,
logs and settings are, how to update it, and what the server costs.

**Updating a live app:** keep the old version in a second folder, switch, test, and switch back if it fails.

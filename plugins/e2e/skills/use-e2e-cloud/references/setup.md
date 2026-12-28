# Setup

Set the user up in the chat: get a key, then choose a default project and location together. Do only the steps
that are missing.

Ask one question at a time, with buttons if your tool has them. Put your suggestion first and mark it
**(Recommended)**. Start with the platform, unless it is clear from what they asked for:

1. **TIR (Recommended):** AI models, GPUs and new servers
2. **MyAccount:** nodes they already have
3. **Both**

## 1. Is the CLI there?

```bash
e2ectl --version
```

If it is missing or older than 0.10, give the user this command. It installs the latest CLI and this skill:

```bash
curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash
```

It needs Node.js 24 or later. If `node --version` is older, the user updates Node first, from
https://nodejs.org or with the version manager they already use.

## 2. Get a key

Ask the user to:

1. Open <https://tir.e2enetworks.com> and go into a project.
2. Select **Account settings** at the bottom of the side menu, then **Project Management**, then **Personal
   Access Tokens**.
3. Select **Create Token**, keep the suggested name, and select **Create Token** again.
4. Select **Download Config**, and tell you where the file is. It is usually `~/Downloads/config.json`.

No account yet? Sign up at <https://myaccount.e2enetworks.com/accounts/signup>.

Save the key without showing it:

```bash
node -p 'const key = JSON.parse(fs.readFileSync("<file>")); JSON.stringify({ tir: { api_key: key.api_key, api_auth_token: key.auth_token } })' \
  | e2ectl --json profile import --file /dev/stdin --default tir
```

If a key is already saved under that name, ask before you replace it. Once it works, offer to delete the file.

**Prefer to type the key?** The user runs `e2ectl configure` in their own terminal.

## 3. Choose the default project and location

If there is only one account, use it. Show the projects by name and ask for one. Then ask for the location:
**Delhi (Recommended)**, Chennai or Chennai3. If they already run things in another location, recommend that
one.

```bash
e2ectl account list
e2ectl project list --account-id <account-id>
e2ectl --no-input configure --tir-account-id <account-id> --tir-project-id <project-id> --tir-location Delhi
```

Tell the user what is saved, and that they can say "switch project" or "switch location" at any time. For one
command only, add `--project-id` or `--location` to it.

## MyAccount

Do this when the user works on MyAccount. The same key works there. Show the projects, ask for one, then ask
for Delhi or Chennai:

```bash
e2ectl myaccount project list
e2ectl myaccount configure --project-id <project-id> --location Delhi
```

A project that another account shared with the user is not in the list, so take its id from them.

A user who has only MyAccount makes the key at <https://myaccount.e2enetworks.com>: **API**, then **Create new
Token**, with **Write** ticked. Then they run `e2ectl configure --platform myaccount` in their own terminal.

## Which location

- Where the user already runs things. Otherwise **Delhi**: it has the most products, and PFS is Delhi only.
- PostgreSQL and vector databases are in Delhi and Chennai.
- If a GPU is out of stock in one location, look at the same `plan list` with `--location Chennai`.
- Keep data and compute in the same location.

## In scripts and CI

No saved sign-in is needed. Put these in the CI system's secret store: `E2E_API_KEY`, `E2E_AUTH_TOKEN`, then
`E2E_TIR_ACCOUNT_ID`, `E2E_TIR_PROJECT_ID` and `E2E_TIR_LOCATION` for TIR, or `E2E_MYACCOUNT_PROJECT_ID` and
`E2E_MYACCOUNT_LOCATION` for MyAccount. Use `--json`.

## Problems

| What you see                         | Do                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Exit 3, key or token refused         | The user makes a new key and token, and you import it (step 2).                                        |
| Exit 4, no account or project chosen | Step 3.                                                                                                |
| `TIR_FORBIDDEN`                      | A project lead gives the user a role that allows it.                                                   |
| `TIR_ACCOUNT_STATE`                  | Email, identity check or account status. Read the message; the user finishes that step in the console. |
| `TIR_INSUFFICIENT_CREDIT`            | The user adds credit in the TIR console.                                                               |

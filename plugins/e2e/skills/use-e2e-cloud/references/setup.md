# Setup

Get the user signed in and pointed at one project, on the platform they use. They sign in themselves, in their
own terminal. You never see the key or the token.

## 1. Is the CLI there?

```bash
e2ectl --version
```

If it is missing or older than 0.10, give the user this command. It installs the latest CLI and this skill, and
offers to sign them in:

```bash
curl -fsSL https://raw.githubusercontent.com/e2enetworks-oss/skills/main/scripts/install.sh | bash
```

It needs Node.js 24 or later. If `node --version` is older, the user updates Node first, from
https://nodejs.org or with the version manager they already use.

## 2. Sign in

Ask the user to run this in their own terminal, not through you, because it asks for secrets:

| They use  | Command                                     |
| --------- | ------------------------------------------- |
| TIR       | `e2ectl configure`                          |
| MyAccount | `e2ectl configure --platform myaccount`     |
| Both      | `e2ectl configure --platform tir myaccount` |

**Plain `e2ectl configure` sets up TIR only.** The CLI's own messages may suggest it to a MyAccount user too:
give them the MyAccount line instead.

It asks for an API key and an auth token (typing is hidden), then the project and location. One key and token
works for both platforms. Give the user the page for the platform they use:

| They need       | TIR                                                                                                | MyAccount                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A key and token | `https://docs.e2enetworks.com/tir/personal-access-tokens/how-to/create-a-personal-access-token.md` | `https://docs.e2enetworks.com/myaccount/account/how-to/create-an-api-token.md` |
| A new account   | `https://docs.e2enetworks.com/tir/tir-portal/how-to/sign-up-and-set-up-your-account.md`            | `https://docs.e2enetworks.com/myaccount/account/get-started.md`                |

## 3. Check it worked

```bash
e2ectl project list
e2ectl myaccount project list
```

Run only the line for the platform in use, and tell the user which project and location you will use.

If the wrong one is saved, change it. This does not need the key again, so you can run it yourself once the user
is signed in. For TIR, take the ids from `e2ectl account list` and `e2ectl project list`:

```bash
e2ectl configure --platform tir --tir-account-id <account-id> --tir-project-id <project-id> --tir-location Delhi
```

For MyAccount, also when the user is signed in but never chose a MyAccount project:

```bash
e2ectl myaccount configure --project-id <project-id> --location Delhi
```

## Which location

- Where the user already runs things. Otherwise **Delhi**: it has the most products, and PFS is Delhi only.
- PostgreSQL and vector databases are in Delhi and Chennai, not Chennai3.
- If a GPU is out of stock in one location, look at the same `plan list` with `--location Chennai`.
- Data and compute must be in the same location. Pick it before uploading a large dataset.

## In scripts and CI

No saved sign-in is needed. Put these in the CI system's secret store: `E2E_API_KEY`,
`E2E_AUTH_TOKEN`, then `E2E_TIR_ACCOUNT_ID`, `E2E_TIR_PROJECT_ID` and `E2E_TIR_LOCATION` for TIR, or
`E2E_MYACCOUNT_PROJECT_ID` and `E2E_MYACCOUNT_LOCATION` for MyAccount. Use `--json`, which never stops to
ask a question.

## Problems

| What you see                         | Do                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Exit 3, key or token refused         | The user makes a new key and token, and signs in again (step 2).                                       |
| Exit 4, no account or project chosen | Step 3.                                                                                                |
| `TIR_FORBIDDEN`                      | Their role in this project does not allow it. A project lead changes it.                               |
| `TIR_ACCOUNT_STATE`                  | Email, identity check or account status. Read the message; the user finishes that step in the console. |
| `TIR_INSUFFICIENT_CREDIT`            | The user adds credit in the TIR console.                                                               |

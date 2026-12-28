# Databases on TIR

| The user needs                                          | Use                                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| A normal app database                                   | PostgreSQL                                                                               |
| Search by meaning over documents (RAG), recommendations | PostgreSQL with pgvector to begin with, a vector database (Qdrant) for large collections |
| MySQL or MariaDB                                        | [MyAccount](myaccount-services.md#databases)                                             |

Both are in Delhi and Chennai. pgvector comes with TIR PostgreSQL. A vector database has at least three nodes,
so it costs more to start.

## PostgreSQL

```bash
e2ectl database engine list
e2ectl database plan list
```

The price is the plan per node per hour, plus storage per GB per month, for as long as the database exists,
stopped or running. Show it and wait for a yes.

The user makes a password and saves it to a file only they can read. It needs 12 to 64 characters, with a
capital letter, a small letter, a digit and a symbol:

```bash
e2ectl database create --name orders --db-version <db-version> --plan-id <plan-id> --disk 30 \
  --cidr <their-address> --admin-username admin --admin-password-file ./db-password --wait
```

- `--cidr` says which addresses may connect. Use the app server's and the user's own.
- It takes up to 25 minutes. Start with a small disk: it can grow later.

Prove it works. `connect` shows the host, port and user, but no password:

```bash
e2ectl database connect <database-id>
```

The user runs `psql` with it and types the password. Test with `select 1`.

Change who may connect:

```bash
e2ectl database allowlist list <database-id>
e2ectl database allowlist update <database-id> --cidr 203.0.113.42 --cidr 198.51.100.0/24:office
```

`update` sets the whole list, so include every address that should have access.

Take a backup before a big change, and set a daily one for real data:

```bash
e2ectl database snapshot create <database-id> --name before-change --wait
e2ectl database snapshot schedule update <database-id> --cron "0 2 * * *" --retention 7
```

The time is Indian time. A restore makes a new database: add its allowed addresses.

## Vector database

```bash
e2ectl vector-db plan list
```

It has at least 3 nodes, priced per node: show the total. Take the vector size from the embedding model's
documentation; it is fixed once the collection exists.

```bash
e2ectl vector-db create --name docs-index --plan-id <plan-id> --nodes 3 \
  --collection-name docs --vector-size 1024 --distance cosine --wait
```

The user gets the address and keys in their own terminal, or you save them to a private file:

```bash
(umask 077; set -C; e2ectl --json vector-db credential get <vector-db-id> > qdrant.json)
```

Use the read-only key in anything that only searches. Then use any Qdrant client over HTTPS on port 6333.
Prove it: add one point, then search for it.

- Before a bulk change: `e2ectl vector-db snapshot create <vector-db-id> --wait`.

## Search over documents, end to end

1. Split the documents into parts of a few hundred words. Keep the source and page with each part.
2. Turn each part into a vector. Check [Token Factory](token-factory.md) for an embedding model first; else
   run one on an endpoint.
3. Store them. To answer a question, turn it into a vector, find the closest parts, and give those to a chat
   model with an instruction to answer only from them.
4. Test with ten real questions before adding everything.

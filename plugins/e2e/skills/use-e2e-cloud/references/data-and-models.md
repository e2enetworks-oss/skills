# Data and model files

## Which storage

| The user has                                          | Use                                | Smallest size              | Notes                                             |
| ----------------------------------------------------- | ---------------------------------- | -------------------------- | ------------------------------------------------- |
| Training data or files to read                        | Dataset, type `eos`                | None: flat price to 250 GB | Object storage. Many machines can use it.         |
| Model weights to serve                                | Model repository                   | None: flat price to 250 GB | A model endpoint can load from it.                |
| One disk for one container                            | Dataset, type `disk`               | 10 GB                      | Add `--volume-mode block` for a raw disk on a VM. |
| Files several machines read and write together        | SFS (shared file system)           | 250 GB                     | Needed for a training cluster's home folders.     |
| Very heavy reading and writing in multi-node training | PFS (parallel file system, faster) | 1000 GB                    | Delhi only.                                       |

Start small, because storage can grow later, and keep it in the same location as the GPU. It is billed for as
long as it exists.

## Upload a dataset

Look before you create: `e2ectl dataset list`. Then, after a yes to the [storage price](docs.md#prices):

```bash
e2ectl dataset create --name support-chats --type eos --wait
e2ectl dataset object upload <dataset-id> --file ./train.jsonl --folder data
e2ectl dataset object list <dataset-id> --prefix data/
```

The name is also the bucket name, shared with every E2E customer, so pick something specific. An upload with
the same file name replaces the old file.

`object upload` sends one file of up to 5 GB. For a folder or a bigger file the user uses an S3 tool such as
`mc`. In their own terminal, this prints the keys and the exact `mc` commands:

```bash
e2ectl dataset credential get <dataset-id>
```

Training data for fine-tuning: [check it](train.md#1-check-the-data) first.

## Use it

| Where             | How                                                                                                      |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| New container     | `--dataset-id <dataset-id>` when you create it. It appears at `/datasets/<name>`.                        |
| Running container | `e2ectl container dataset attach <container-id> --dataset-id <dataset-id>`. This restarts the container. |
| Training cluster  | `--dataset-id <dataset-id>:/data`, read-only                                                             |

## Upload a model

```bash
e2ectl model create --name support-bot --storage-type new
e2ectl model object upload <model-id> --file ./config.json --folder v1
e2ectl model object list <model-id> --prefix v1/
```

Weights are usually over 5 GB. Upload those with an S3 tool; the user runs
`e2ectl model credential get <model-id>` for the keys.

Before you deploy it, check the files. A full model needs `config.json`, the tokenizer files and the
`.safetensors` files. A LoRA adapter needs `adapter_config.json` and its `.safetensors` file. If they are in a
folder, give the endpoint `--model-path v1`.

## Shared storage

```bash
e2ectl sfs create --name shared --size 250
e2ectl pfs create --name scratch --size 1000 --wait
```

Show the monthly [price](docs.md#prices) first. Then mount it with `--sfs-id` or `--pfs-id` when you create
the container, or with `e2ectl container sfs attach`, which restarts it.

## Delete

Detach the dataset first. Deleting it deletes its bucket and every file in it, and retires its name in that
project.

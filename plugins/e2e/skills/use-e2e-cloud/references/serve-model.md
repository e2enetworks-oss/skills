# Run a model on your own GPU

## 1. Is a GPU needed?

Check [Token Factory](token-factory.md) first. It bills by the token, so there is no GPU to pay for:

```bash
e2ectl token-factory model list --search <name>
```

Use a model endpoint when the model is not in that list, it is the user's own or fine-tuned, they need their
own GPU, or traffic is heavy all day. If both fit, compare tokens per month at the token price with 720 hours
of the GPU price. Show both numbers and recommend one.

## 2. Size the GPU

```bash
e2ectl model-library list --search <name>
e2ectl model-library get <slug>
```

If the model is in the library, `get` lists the GPU sizes that fit. Use those. If it is not, work out the
memory from its Hugging Face page:

| Weights stored as | Memory per billion parameters |
| ----------------- | ----------------------------- |
| 16-bit            | about 2 GB                    |
| 8-bit             | about 1 GB                    |
| 4-bit             | about 0.5 GB                  |

Add 20 to 30 percent for the running requests, and more for long inputs or many users at once. An 8-billion
model in 16-bit needs about 16 GB plus room, so a 24 GB GPU.

The weights must also fit on the worker's disk. It is 100 GB unless you set `--disk`, up to 2000.

## 3. Create

```bash
e2ectl endpoint framework list
e2ectl endpoint plan list --framework vllm
e2ectl external-integration list --type hugging-face
```

- Take the framework version id from the first and a plan with `Available: yes` from the second.
- `vllm` suits most chat models. Use `sglang` if the user asks for it, or `custom` for their own container,
  which must answer HTTP on port 8080.
- Every Hugging Face model needs a Hugging Face integration, open models included. If there is none, the user
  makes a token with Read access, saves it to a private file, and you run:

```bash
e2ectl external-integration create --type hugging-face --name hf-read --token-file ./hf-token
```

- For a gated model (Llama, Gemma and others), the account that owns the token accepts the licence on the
  model's Hugging Face page first.

Show the price and wait for a yes. Then:

```bash
e2ectl endpoint create --name qwen-chat --framework vllm \
  --framework-version-id <framework-version-id> --hugging-face-id Qwen/Qwen3-8B \
  --hf-integration-id <integration-id> --plan-id <plan-id> \
  --min-workers 1 --max-workers 1 --wait
```

A large model takes 10 to 15 minutes to load, billed like running time. If your tool stops long commands,
leave out `--wait` and check with `endpoint get` every minute or two.

**Their own model:** upload it first ([data-and-models](data-and-models.md)), then replace the two Hugging
Face options with `--model-id <model-id> --model-serve-type full`.

**Their own LoRA adapter** (`vllm` only): upload it first ([data-and-models](data-and-models.md)). Then keep
both Hugging Face options, set to the **base** model, and add `--model-id <model-id> --model-serve-type peft`,
plus `--model-path <folder>` if the files are in a folder. The files must include `adapter_config.json` and a
`.safetensors` file. Use the exact base model named in `base_model_name_or_path` in `adapter_config.json`.

**Engine settings:** `--engine-arg KEY=VALUE`, for example `--engine-arg max_model_length=8192`. The allowed
names are in `e2ectl endpoint framework list --json` under `engine_args`.

## 4. Make a token to call it

An endpoint is called with an E2E auth token. End its name with something random, because names are shared
across E2E:

```bash
(umask 077; set -C; e2ectl --json token create --name qwen-chat-app-<random> > endpoint-token.json)
e2ectl endpoint get <endpoint-id>
```

The app needs only `auth_token` from this file. The token lasts 365 days.

`endpoint get` on a ready `vllm` or `sglang` endpoint prints a sample request with the exact address and model
name (`served_model` in `--json`; for a LoRA adapter it is `peft-model`).

## 5. Try it

```bash
curl -sS <address ending in /v1>/chat/completions \
  -H "Authorization: Bearer $(node -p 'JSON.parse(fs.readFileSync("endpoint-token.json")).items[0].auth_token')" \
  -H "Content-Type: application/json" \
  -d '{"model": "<served-model>", "messages": [{"role": "user", "content": "Say hello."}]}'
```

A real answer means it is ready. If it fails, open [fix](fix.md).

## 6. Finish

Give the user the address, the model name, where the token file is, and a short sample in the language they
use. After a trial, offer to stop it:

```bash
e2ectl endpoint stop <endpoint-id> --wait
```

## Later changes

| The user wants                  | Do                                                                                                                                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No cost when nobody uses it     | On an hourly plan: `e2ectl endpoint autoscale update <endpoint-id> --min-workers 0 --max-workers 1 --metric concurrency --threshold 2`. The first request after a quiet spell loads the model again. |
| To handle more traffic          | The same command with a higher `--max-workers`. Show the highest price per hour it can reach.                                                                                                        |
| A different GPU                 | `e2ectl endpoint upgrade <endpoint-id> --plan-id <plan-id> --wait`. Workers restart.                                                                                                                 |
| To see usage                    | `e2ectl endpoint metric list <endpoint-id> --section overview --interval 1h`                                                                                                                         |
| Only some addresses to reach it | Attach a security group: see `e2ectl endpoint security-group attach --help`.                                                                                                                         |

How long a quiet endpoint stays up before it drops to zero:
`https://docs.e2enetworks.com/tir/model-endpoints/how-to/set-workers-and-autoscaling.md`. The CLI's options
are `--stability-period` and `--initial-cooldown`, in seconds.

# Token Factory

Call open models through an API that works like OpenAI's. E2E runs the models. The user pays only for the
tokens they use: no GPU, no hourly charge, nothing to stop.

**Start here for anything that calls a model:** a chatbot, an agent, summaries, search over documents, or
moving an app off OpenAI. Move to [their own GPU](serve-model.md) only when:

- the model is not in the list, or it is their own or fine-tuned;
- they need a GPU that nobody else uses; or
- traffic is heavy all day, and the sums below show that a GPU is cheaper.

## 1. Pick a model

```bash
e2ectl token-factory model list --search <name>
e2ectl token-factory model list --sort input-price --order asc
e2ectl token-factory model get <model-id>
```

`model get` shows the prices, the context window, the address (`base_url`) and what the model can do. Check
that it has what the app needs: tools, JSON output, images or reasoning. Offer two or three that fit, with
their prices, and recommend one.

**What will it cost?** Requests per month × (input tokens × input price + output tokens × output price).
Prices are per million tokens. Input that repeats from request to request, such as a long system prompt, is
billed at the lower cached price when it comes first and stays the same.

## 2. Make a key

Save the key straight to a private file. A prepaid account needs some credit first:

```bash
(umask 077; set -C; e2ectl --json token-factory api-key create --name my-app --expires-in 90d > tf-key.json)
```

One key works for every model. Tell the user when it expires.

## 3. Try it

```bash
curl -sS <base_url>/chat/completions \
  -H "Authorization: Bearer $(node -p 'JSON.parse(fs.readFileSync("tf-key.json")).items[0].key')" \
  -H "Content-Type: application/json" \
  -d '{"model": "<model-id>", "messages": [{"role": "user", "content": "Say hello."}]}'
```

## 4. Put it in the app

Code written for OpenAI needs three changes: the address, the key and the model name.

```python
import os
from openai import OpenAI

client = OpenAI(base_url="<base_url>", api_key=os.environ["TOKEN_FACTORY_API_KEY"])
reply = client.chat.completions.create(
    model="<model-id>",
    messages=[{"role": "user", "content": "Say hello in one sentence."}],
)
print(reply.choices[0].message.content)
```

- Keep the key on the server, in an environment variable. This adds it to the app's `.env` file, which git
  should ignore:

  ```bash
  (umask 077; node -p '"TOKEN_FACTORY_API_KEY=" + JSON.parse(fs.readFileSync("tf-key.json")).items[0].key' >> .env)
  ```

  Then delete `tf-key.json`, so the key is in one place.

- Stream long answers. Requests without streaming have four minutes.
- On `429`, `502` or `503`, wait and try again, a little longer each time.
- Prompts and answers are not stored.

Tools, JSON output, images and reasoning:
`https://docs.e2enetworks.com/tir/token-factory/how-to/use-tools-json-vision-and-reasoning.md`

## 5. Watch usage and keys

| The user wants            | Do                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------- |
| Total requests and tokens | `e2ectl token-factory analytics get --interval 7d`                                    |
| One model's cost          | `e2ectl token-factory model metric list <model-id> --interval 7d`. It is an estimate. |
| To see the keys           | `e2ectl token-factory api-key list`                                                   |
| To pause a key            | `e2ectl token-factory api-key block <key-id>`, and `unblock` to resume                |
| To end a key for good     | `e2ectl token-factory api-key delete <key-id>`, once apps use a new one               |

If a key leaked, block it first, then make a new one.

## When a call fails

| Reply                                | Fix                                                                                                |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `401`                                | Send `Authorization: Bearer <key>`, with a Token Factory key that has not expired or been blocked. |
| `404`                                | Use the full model id from the list, with the part before the slash.                               |
| `400`                                | The prompt is too long, or the model cannot do what was asked, such as reading images.             |
| Empty answer, finish reason `length` | Raise `max_tokens`. Reasoning counts towards it.                                                   |
| Every key is refused                 | `e2ectl token-factory account get` says why.                                                       |

`negative_balance` clears about 5 minutes after the user adds credit. The other reasons need
[support](support-tickets.md).

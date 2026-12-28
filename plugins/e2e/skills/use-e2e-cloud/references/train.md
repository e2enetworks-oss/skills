# Fine-tune or train

`e2ectl` has no single "fine-tune" command. You run the training yourself, on a container or a training
cluster.

First ask what they want to improve. If it is knowledge (their documents), searching the documents is often
cheaper and easier to update: [databases](databases.md). If it is style, format or a narrow task, fine-tuning
fits. Try a good prompt on [Token Factory](token-factory.md) first; it takes minutes.

| Choose                          | When                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------- |
| **Container, one machine**      | LoRA or QLoRA, or anything that fits on one machine's GPUs. Start here.      |
| **Training cluster with Slurm** | One machine is too small or too slow, or a team shares GPUs through a queue. |

## 1. Check the data

Do this before you pick a GPU. Training files are usually JSONL, one example on each line. With a few lines of
Python, check that every line:

- is valid JSON in the same format: `messages`, `conversations`, or `instruction` and `output`;
- has text in every message, and ends with the answer to learn;
- appears once, and is not much longer than the rest.

Show the user what you found and fix it together. Keep 5 to 10 percent of the examples aside, to test on
later.

## 2. Pick the GPU

LoRA on an 8-billion model fits in 24 GB, and QLoRA in less. For other sizes, start from
[the weights table](serve-model.md#2-size-the-gpu) and add room for training: about 1.5 times the weights for
LoRA. The short run in step 4 confirms it.

## 3. Set up

Upload the data ([data-and-models](data-and-models.md)), then create the container with it
([gpu-container](gpu-container.md)):

```bash
e2ectl container create --name tune-1 --image-version-id <image-version-id> --plan-id <plan-id> \
  --ssh-key-id <ssh-key-id> --dataset-id <dataset-id> --disk 200 --wait
```

**Choose a base model you can also serve, and load it by its Hugging Face name.** A LoRA adapter is served on
top of the same base it was trained on. Loading it by name records that name in the adapter, which serving
needs.

Use the training library the user knows. If they have no preference, E2E has a complete LLaMA Factory
walk-through. Use its steps with your own base model:
`https://docs.e2enetworks.com/tir/tir-instance/how-to/fine-tune-llama-3-with-llama-factory.md`

Keep the environment, the model cache and the output under `/home/jovyan`. For example, set
`HF_HOME=/home/jovyan/hf`.

## 4. Short run, then the long one

1. Run 20 to 50 steps. Check that the GPU is used (`nvidia-smi`), the loss goes down and a checkpoint is
   saved.
2. From its speed, work out the hours and the cost of the full run. Tell the user and wait for a yes.
3. Start it so that it survives a dropped connection, with a log, and save checkpoints:

```bash
ssh root@<address> 'cd /home/jovyan/run || exit 1; nohup ./train.sh > train.log 2>&1 < /dev/null & echo $!'
```

4. Look at the log now and then. When it ends, read the last lines and check that the output files are there.

## 5. Check, save, serve, stop

1. Compare the old and new model on the examples you kept aside. Show a few answers side by side.
2. Copy the result off the container, into a model repository. For an adapter, first check
   `base_model_name_or_path` in `adapter_config.json`.
3. Serve it: [serve-model](serve-model.md#3-create).
4. Offer to stop the container once the files are saved.

## Training cluster

It needs an SSH key and at least one SFS, which holds each user's home folder. If there is none, create
[shared storage](data-and-models.md#shared-storage) first.

Start with one node to test the job, then grow with `e2ectl training-cluster scale <cluster-id> --nodes 4`. It
can grow only while E2E has free nodes next to it, so if you know you need four, create four.

```bash
e2ectl training-cluster plan list
e2ectl training-cluster image list
e2ectl training-cluster create --name llm-train --plan-id <plan-id> --nodes 1 \
  --image-version-id <image-version-id> --ssh-key-id <ssh-key-id> --sfs-id <sfs-id>:/shared --wait
```

- The price is per node: show the total.
- `e2ectl training-cluster get <cluster-id>` prints the SSH command.
- Submit jobs on the login node, with the script on shared storage: `sbatch /shared/train.sh`.
- Watch with `e2ectl training-cluster job list <cluster-id>` and
  `e2ectl training-cluster metric list <cluster-id>`. Low GPU use usually means slow data loading.
- For a job over several nodes, read this first:
  `https://docs.e2enetworks.com/tir/tir-slurm-cluster/how-to/run-multi-node-training.md`
- When the work is done, `e2ectl training-cluster terminate <cluster-id>` deletes the cluster and ends its
  billing. The SFS stays, with its own price.

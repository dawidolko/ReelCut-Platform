# Optional model files

Two features need a model: writing down speech, and cutting a person out of the background. The editor is complete without them. When the files are missing, the panels say so and everything else works. Nothing is ever fetched from another site.

**State today:** no model files are published. `public/models/manifest.json` lists none, so both features report "not installed". They are checked with the stand-ins from `tests/fixtures/models`, which contain no model and invent nothing. They have not been run with real weights yet.

## Manifest

`public/models/manifest.json`, read by `src/lib/models.ts`:

```json
{
  "version": 1,
  "runtime": {
    "entry": "runtime/transformers.min.js",
    "files": [{ "path": "runtime/transformers.min.js", "bytes": 0 }]
  },
  "models": [
    {
      "id": "name-shown-nowhere",
      "job": "speech",
      "folder": "speech-model",
      "name": "Name shown to people",
      "licence": "MIT",
      "dtype": { "webgpu": "fp16", "wasm": "q8" },
      "files": [{ "path": "config.json", "bytes": 0 }]
    }
  ]
}
```

- `job` is `speech` or `person`. The first model of a job is used.
- Paths in `runtime.files` start at `/models/`, paths in `models[].files` at the model's `folder`. List every file, with its real size in bytes: the progress bar and the size shown before loading come from here.
- `runtime.files` must contain `entry` and the WebAssembly files that lie beside it.
- `folder` is passed to the runtime as the model name, so weights keep the subfolder names the runtime expects.
- A manifest with a missing or wrong field counts as "not installed", so a half copied folder never looks ready.

## What the runtime must offer

`src/editor/engine/model.worker.ts` uses the interface of transformers.js: `env`, `pipeline` and `RawImage`.

- Speech: the task `automatic-speech-recognition`, called with 16 kHz mono samples and `return_timestamps: 'word'`. The model must support times of single words.
- Person: the task `background-removal`, called with an RGBA picture. The alpha channel of the answer is the mask.

WebGPU is tried first, the processor second.

## Where the files go

After a press on the button that names the size, the files are stored in the cache `reelcut-models`. The service worker answers from it, so they work without a connection and survive updates of the site. The same panel removes them.

The content policy in `src/app/csp.ts` already allows WebAssembly and workers from the site itself. The host must send `.wasm` as `application/wasm` and accept files of this size.

## When files are added

1. Check the licence of the weights and of the runtime, and put both texts next to the files.
2. Run `scripts/check.mjs`, then try real recordings in both languages.
3. Change the texts that say the model is missing: `words`, `subtitles` and `clips` in `src/content/jobs.en.ts` and `jobs.pl.ts`, the questions and the table of functions in `src/content/site.ts`, the limits in `scripts/seo-files.mjs`, and the README.

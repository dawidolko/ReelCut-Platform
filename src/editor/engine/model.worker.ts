/*
 * Runs the optional models away from the page. The runtime is the transformers.js build described by /models/manifest.json;
 * it is loaded from this site only when the files are there, so nothing of it is part of the app itself.
 */
import type { Heard } from '@/lib/models';

type Pipe = (input: unknown, options?: unknown) => Promise<unknown>;
type Runtime = {
  env: { allowRemoteModels: boolean; allowLocalModels: boolean; localModelPath: string; useBrowserCache: boolean; useCustomCache: boolean; customCache: unknown; backends: { onnx: { wasm?: { wasmPaths?: string } } } };
  pipeline: (task: string, model: string, options: unknown) => Promise<Pipe>;
  RawImage: new (data: Uint8ClampedArray, width: number, height: number, channels: number) => unknown;
};
export type Ask =
  | { id: number; type: 'open'; job: 'speech' | 'person'; entry: string; folder: string; dtype: { webgpu: string; wasm: string } }
  | { id: number; type: 'hear'; samples: Float32Array; language: 'pl' | 'en' }
  | { id: number; type: 'mask'; data: Uint8ClampedArray; width: number; height: number };
export type Answer = { id: number; error?: string; device?: 'webgpu' | 'wasm'; words?: Heard[]; mask?: Uint8Array };

const TASK = { speech: 'automatic-speech-recognition', person: 'background-removal' };
let pipe: Pipe | null = null;
let runtime: Runtime | null = null;

async function hasGpu(): Promise<boolean> {
  try {
    const { gpu } = navigator as { gpu?: { requestAdapter: () => Promise<unknown> } };
    return Boolean(await gpu?.requestAdapter());
  } catch {
    return false;
  }
}

async function open(ask: Extract<Ask, { type: 'open' }>): Promise<Partial<Answer>> {
  runtime = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ ask.entry)) as Runtime;
  const { env } = runtime;
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = '/models/';
  env.useBrowserCache = false;
  env.useCustomCache = true;
  // The page has already stored the files; the runtime only reads them.
  env.customCache = {
    match: async (request: string | Request) => (await caches.open('reelcut-models')).match(new URL(typeof request === 'string' ? request : request.url, location.origin).pathname),
    put: async () => undefined,
  };
  env.backends.onnx.wasm = { ...env.backends.onnx.wasm, wasmPaths: ask.entry.slice(0, ask.entry.lastIndexOf('/') + 1) };
  const start = (device: 'webgpu' | 'wasm') => runtime!.pipeline(TASK[ask.job], ask.folder, { device, dtype: ask.dtype[device] });
  if (await hasGpu()) {
    try {
      pipe = await start('webgpu');
      return { device: 'webgpu' };
    } catch {
      /* Some cards refuse the weights: the processor takes over. */
    }
  }
  pipe = await start('wasm');
  return { device: 'wasm' };
}

async function answer(ask: Ask): Promise<Partial<Answer>> {
  if (ask.type === 'open') return open(ask);
  if (!pipe || !runtime) throw new Error('closed');
  if (ask.type === 'hear') {
    const out = (await pipe(ask.samples, { language: ask.language === 'pl' ? 'polish' : 'english', task: 'transcribe', return_timestamps: 'word' })) as { chunks?: { text: string; timestamp: [number, number | null] }[] };
    return { words: (out.chunks ?? []).map((c) => ({ text: c.text, start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? (c.timestamp[0] ?? 0) + 0.3 })) };
  }
  const found = (await pipe(new runtime.RawImage(ask.data, ask.width, ask.height, 4))) as { data: Uint8ClampedArray } | { data: Uint8ClampedArray }[];
  const { data } = Array.isArray(found) ? found[0] : found;
  return { mask: Uint8Array.from({ length: ask.width * ask.height }, (_, i) => data[i * 4 + 3]) };
}

self.onmessage = async (event: MessageEvent<Ask>) => {
  const { id } = event.data;
  try {
    self.postMessage({ id, ...(await answer(event.data)) } satisfies Answer);
  } catch (error) {
    self.postMessage({ id, error: String((error as Error)?.message ?? error) } satisfies Answer);
  }
};

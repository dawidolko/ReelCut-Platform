/* The way to a model: the editor talks to these two small interfaces and does not care what answers. */
import { stretchesOf, tidyHeard, type Heard, type Manifest, type Model } from '@/lib/models';
import { newId, type Locale, type Transcript } from '@/lib/project';
import type { Sound } from '@/lib/audio';
import { WINDOW } from '@/lib/silence';
import type { Answer, Ask } from './model.worker';

/** `Omit` that keeps the members of a union apart. */
type Without<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export interface Recogniser {
  device: 'webgpu' | 'wasm';
  /** Words in one stretch of 16 kHz sound, with times from its beginning. */
  hear(samples: Float32Array, language: Locale): Promise<Heard[]>;
  close(): void;
}
export interface PersonFinder {
  device: 'webgpu' | 'wasm';
  /** Opacity of the person, one byte per pixel. */
  mask(image: ImageData): Promise<Uint8Array>;
  close(): void;
}

class ModelWorker implements Recogniser, PersonFinder {
  device: 'webgpu' | 'wasm' = 'wasm';
  private worker = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' });
  private next = 1;
  private waiting = new Map<number, { done: (a: Answer) => void; fail: (e: Error) => void }>();
  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const ask = this.waiting.get(data.id);
      this.waiting.delete(data.id);
      if (data.error) ask?.fail(new Error(data.error));
      else ask?.done(data);
    };
    this.worker.onerror = (event) => this.end(new Error(event.message || 'worker'));
  }
  ask(message: Without<Ask, 'id'>, move: Transferable[] = []): Promise<Answer> {
    const id = this.next++;
    return new Promise((done, fail) => {
      this.waiting.set(id, { done, fail });
      this.worker.postMessage({ ...message, id }, move);
    });
  }
  hear = async (samples: Float32Array, language: Locale) => (await this.ask({ type: 'hear', samples, language }, [samples.buffer])).words ?? [];
  mask = async ({ data, width, height }: ImageData) => (await this.ask({ type: 'mask', data, width, height }, [data.buffer])).mask ?? new Uint8Array(width * height);
  private end(error: Error) {
    for (const { fail } of this.waiting.values()) fail(error);
    this.waiting.clear();
  }
  close() {
    this.worker.terminate();
    this.end(new DOMException('stopped', 'AbortError'));
  }
}

export async function openModel(manifest: Manifest, model: Model): Promise<Recogniser & PersonFinder> {
  const worker = new ModelWorker();
  try {
    const { device } = await worker.ask({ type: 'open', job: model.job, entry: `/models/${manifest.runtime.entry}`, folder: model.folder, dtype: model.dtype ?? { webgpu: 'fp32', wasm: 'q8' } });
    worker.device = device ?? 'wasm';
    return worker;
  } catch (error) {
    worker.close();
    throw error;
  }
}

/** One stretch of a recording as 16 kHz mono, which is what speech models listen to. */
async function mono16k(sound: Sound, from: number, to: number): Promise<Float32Array> {
  const first = Math.floor(from * sound.sampleRate);
  const count = Math.max(1, Math.floor((to - from) * sound.sampleRate));
  const context = new OfflineAudioContext(1, Math.max(1, Math.round((to - from) * 16000)), 16000);
  const buffer = new AudioBuffer({ length: count, numberOfChannels: sound.channels.length, sampleRate: sound.sampleRate });
  sound.channels.forEach((channel, i) => buffer.copyToChannel(channel.subarray(first, first + count) as Float32Array<ArrayBuffer>, i));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
  return (await context.startRendering()).getChannelData(0).slice();
}

/** Writes down a whole recording, stretch by stretch. The time left is measured on this device, never guessed: it is null until the first stretch is done. */
export async function transcribe(recogniser: Recogniser, sound: Sound, levels: Float32Array, language: Locale, signal: AbortSignal, onProgress: (share: number, left: number | null) => void): Promise<Transcript> {
  const stop = () => recogniser.close();
  signal.addEventListener('abort', stop, { once: true });
  try {
    const parts = stretchesOf(levels, WINDOW);
    const total = parts.reduce((sum, p) => sum + p.to - p.from, 0);
    const heard: Heard[] = [];
    let done = 0;
    let spent = 0;
    onProgress(0, null);
    for (const part of parts) {
      signal.throwIfAborted();
      const began = performance.now();
      const words = await recogniser.hear(await mono16k(sound, part.from, part.to), language);
      heard.push(...tidyHeard(words.map((w) => ({ ...w, start: w.start + part.from, end: w.end + part.from })), part.from, part.to));
      spent += (performance.now() - began) / 1000;
      done += part.to - part.from;
      onProgress(done / total, (spent / done) * (total - done));
    }
    return { language, speakers: [], timing: 'heard', words: heard.map((w) => ({ ...w, id: newId() })) };
  } finally {
    signal.removeEventListener('abort', stop);
  }
}

/* The description of the optional model files served next to the site. Without it every feature that needs them says so and the rest works. */

export type ModelJob = 'speech' | 'person';
export type ModelFile = { path: string; bytes: number };
export type Model = {
  id: string;
  job: ModelJob;
  /** Folder under /models/, as the runtime expects it. */
  folder: string;
  name: string;
  licence: string;
  /** Number formats of the weights for the graphics card and for the processor. */
  dtype?: { webgpu: string; wasm: string };
  files: ModelFile[];
};
export type Manifest = { version: 1; runtime: { entry: string; files: ModelFile[] }; models: Model[] };

const inside = (path: unknown): path is string => typeof path === 'string' && path.length > 0 && !/^\/|\.\.|:/.test(path);
const isFile = (f: unknown): f is ModelFile => Boolean(f) && inside((f as ModelFile).path) && Number.isFinite((f as ModelFile).bytes) && (f as ModelFile).bytes >= 0;

/** Null for anything that is not a complete description, so a half copied folder never looks installed. */
export function readManifest(value: unknown): Manifest | null {
  const m = value as Manifest | null;
  if (!m || m.version !== 1 || !m.runtime || !inside(m.runtime.entry) || !Array.isArray(m.runtime.files) || !m.runtime.files.every(isFile) || !Array.isArray(m.models)) return null;
  if (!m.runtime.files.some((f) => f.path === m.runtime.entry)) return null;
  const models = m.models.filter((one) => one && (one.job === 'speech' || one.job === 'person') && typeof one.id === 'string' && inside(one.folder) && Array.isArray(one.files) && one.files.length > 0 && one.files.every(isFile));
  return models.length ? { ...m, models } : null;
}

export const modelFor = (manifest: Manifest | null, job: ModelJob): Model | null => manifest?.models.find((m) => m.job === job) ?? null;

/** Everything one job needs, as addresses under /models/. */
export const filesOf = (manifest: Manifest, model: Model): ModelFile[] => [...manifest.runtime.files, ...model.files.map((f) => ({ ...f, path: `${model.folder}/${f.path}` }))];

export const sizeOf = (files: ModelFile[]) => files.reduce((sum, f) => sum + f.bytes, 0);

export type Heard = { text: string; start: number; end: number };

/** Stretches of at most `most` seconds, cut in the quietest place near the end, so no word is split between two of them. */
export function stretchesOf(levels: Float32Array, step: number, most = 28): { from: number; to: number }[] {
  const total = levels.length * step;
  const out: { from: number; to: number }[] = [];
  let from = 0;
  while (total - from > most) {
    const last = Math.floor((from + most) / step);
    let best = last;
    let low = Infinity;
    for (let i = Math.floor((from + most * 0.6) / step); i < last; i += 1) {
      const sum = (levels[i - 2] ?? 0) + (levels[i - 1] ?? 0) + levels[i] + (levels[i + 1] ?? 0) + (levels[i + 2] ?? 0);
      if (sum < low) {
        low = sum;
        best = i;
      }
    }
    out.push({ from, to: best * step });
    from = best * step;
  }
  if (total - from > 0.05) out.push({ from, to: total });
  return out;
}

/** Tidies what a recogniser returns: no empty words, no times running backwards, no endless last word, no loops of invented text. */
export function tidyHeard(words: Heard[], from: number, to: number): Heard[] {
  const out: Heard[] = [];
  let run = 0;
  for (const word of words) {
    const text = word.text.trim();
    if (!text || /^[[(♪].*[\])♪]$/.test(text)) continue;
    const start = Math.min(to - 0.02, Math.max(out.at(-1)?.end ?? from, word.start));
    const end = Math.min(to, start + 2.5, Math.max(start + 0.04, word.end));
    run = out.at(-1)?.text === text ? run + 1 : 0;
    if (run < 4) out.push({ text, start, end });
  }
  return out;
}

/*
 * Stand-in for the speech and person runtime, used only by scripts/check.mjs. It has the same shape as transformers.js and invents nothing:
 * a "word" is a burst of sound found in the samples, so the check proves that times travel through the editor unchanged.
 */
export const env = { allowRemoteModels: true, allowLocalModels: false, localModelPath: '', useBrowserCache: true, useCustomCache: false, customCache: null, backends: { onnx: {} } };

export class RawImage {
  constructor(data, width, height, channels) {
    Object.assign(this, { data, width, height, channels });
  }
}

const WORDS = ['To', 'jest', 'próba,', 'yyy,', 'która', 'która', 'liczy', 'słowa', 'w', 'dźwięku.'];

function hear(samples) {
  const step = 320;
  const chunks = [];
  let from = -1;
  let quiet = 0;
  for (let i = 0; i <= samples.length; i += step) {
    let sum = 0;
    for (let k = i; k < Math.min(samples.length, i + step); k += 1) sum += samples[k] ** 2;
    const loud = i < samples.length && Math.sqrt(sum / step) > 0.05;
    if (loud && from < 0) from = i;
    quiet = loud ? 0 : quiet + 1;
    // A pause of 60 ms or half a second of sound ends a word.
    if (from >= 0 && (quiet >= 3 || i - from > 8000 || i >= samples.length)) {
      chunks.push({ text: ` ${WORDS[chunks.length % WORDS.length]}`, timestamp: [from / 16000, (i - Math.max(0, quiet - 1) * step) / 16000] });
      from = -1;
    }
  }
  return { text: chunks.map((c) => c.text).join(''), chunks };
}

/** An oval in the middle, the shape of nobody in particular. */
function person({ width, height }) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data[(y * width + x) * 4 + 3] = ((x / width - 0.5) / 0.2) ** 2 + ((y / height - 0.6) / 0.45) ** 2 < 1 ? 255 : 0;
  return [{ data, width, height, channels: 4 }];
}

export async function pipeline(task, model) {
  // The weights must come from this site's own store, as the real runtime reads them.
  if (!(await env.customCache.match(`${env.localModelPath}${model}/weights.bin`))) throw new Error('weights are not stored');
  return async (input) => (task === 'background-removal' ? person(input) : hear(input));
}

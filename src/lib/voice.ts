/* How a voice is shaped: tone, evenness, space and pitch, as numbers the sound graph understands, and ready sets of them.
   Voice: `low`, `mid` and `high` are dB. `press` evens out loud and quiet words, `soft` turns down hissing s
   sounds, `pitch` is in semitones, `band` narrows the sound to a small speaker or a telephone line.
   shapeOf: The values of the filters and of the compressor behind the friendly sliders. */
export type Voice = { low: number; mid: number; high: number; press: number; soft: number; room: number; echo: number; pitch: number; band: 'full' | 'radio' | 'phone' };

export const PLAIN: Voice = { low: 0, mid: 0, high: 0, press: 0, soft: 0, room: 0, echo: 0, pitch: 0, band: 'full' };

export const VOICES = {
  podcast: { low: 2, mid: 1.5, high: 2, press: 0.55, soft: 0.35 },
  clear: { low: -4, mid: 3, high: 3, press: 0.35, soft: 0.3 },
  warm: { low: 4, mid: -1, high: -1.5, press: 0.4, soft: 0.45 },
  film: { low: 3, mid: 1, high: 1, press: 0.7, soft: 0.4, pitch: -1 },
  radio: { mid: 4, press: 0.8, band: 'radio' },
  phone: { mid: 2, press: 0.7, band: 'phone' },
  hall: { high: -1, press: 0.2, room: 0.55 },
  canyon: { press: 0.2, echo: 0.5 },
  deep: { low: 3, press: 0.4, pitch: -4 },
  tiny: { high: 2, press: 0.3, pitch: 6 },
} satisfies Record<string, Partial<Voice>>;

export type VoiceId = keyof typeof VOICES;
export const VOICE_IDS = Object.keys(VOICES) as VoiceId[];

export const voiceOf = (id: VoiceId): Voice => ({ ...PLAIN, ...VOICES[id] });

export const sameVoice = (a: Voice, b: Voice) => (Object.keys(PLAIN) as (keyof Voice)[]).every((key) => a[key] === b[key]);

export const isPlain = (voice: Voice | null) => !voice || sameVoice(voice, PLAIN);

const EDGES = { full: [70, 20000], radio: [260, 5200], phone: [340, 3300] } as const;

export function shapeOf(voice: Voice) {
  const [bottom, top] = EDGES[voice.band];
  return {
    bottom, top,
    ess: -11 * voice.soft,
    threshold: -10 - 24 * voice.press,
    ratio: 1 + 6 * voice.press,
    echoTime: 0.28,
    feedback: 0.2 + 0.4 * voice.echo,
  };
}

export function repitch(samples: Float32Array, factor: number, length: number): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const at = i * factor;
    const floor = Math.floor(at);
    const a = samples[floor] ?? 0;
    out[i] = a + ((samples[floor + 1] ?? 0) - a) * (at - floor);
  }
  return out;
}

export function roomSound(rate: number, seconds = 1.7): [Float32Array, Float32Array] {
  let seed = 7;
  const noise = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 1073741823.5 - 1;
  };
  const side = () => {
    let held = 0;
    return Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => {
      const t = i / rate;
      held += (noise() - held) * (0.75 - 0.5 * Math.min(1, t / seconds));
      return t < 0.012 ? 0 : held * Math.exp((-6.2 * t) / seconds);
    });
  };
  return [side(), side()];
}

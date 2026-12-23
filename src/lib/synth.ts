/* Sample sound made from arithmetic: a slow music bed, waves, and a hummed stand-in for a voice with real pauses. */
const TAU = Math.PI * 2;

function noise(seed = 7) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
}

const CHORDS = [[220, 261.63, 329.63, 392], [174.61, 220, 261.63, 329.63], [130.81, 196, 261.63, 329.63], [196, 246.94, 293.66, 440]];

/** Soft plucked notes over a pad, a bass and a light beat at 92 beats a minute. */
export function musicBed(seconds: number, rate: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * rate));
  const beat = 60 / 92;
  const random = noise(11);
  const add = (at: number, length: number, voice: (t: number) => number) => {
    const first = Math.round(at * rate);
    for (let i = 0; i < length * rate && first + i < out.length; i += 1) out[first + i] += voice(i / rate);
  };
  for (let step = 0; step * beat * 0.5 < seconds; step += 1) {
    const at = step * beat * 0.5;
    const chord = CHORDS[Math.floor(step / 8) % 4];
    const note = chord[[0, 2, 1, 3, 2, 1, 3, 2][step % 8]] * (step % 16 > 11 ? 2 : 1);
    add(at, 1.4, (t) => 0.11 * Math.exp(-t * 4.2) * (Math.sin(TAU * note * t) + 0.4 * Math.sin(TAU * note * 2 * t) * Math.exp(-t * 6)) * Math.min(1, t * 400));
    if (step % 8 === 0) {
      add(at, beat * 4.1, (t) => {
        const swell = Math.min(1, t * 1.6, (beat * 4.1 - t) * 2.5);
        return swell * (chord.reduce((sum, f, i) => sum + Math.sin(TAU * f * t + i) + 0.5 * Math.sin(TAU * f * 1.004 * t), 0) * 0.014 + 0.12 * Math.sin((TAU * chord[0] * t) / 2));
      });
    }
    if (step >= 16 && step % 4 === 0) add(at, 0.3, (t) => 0.42 * Math.sin(TAU * (46 * t + 2.6 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 13));
    if (step >= 16 && step % 2 === 1) add(at, 0.05, (t) => 0.05 * random() * Math.exp(-t * 90));
    if (step >= 16 && step % 8 === 4) add(at, 0.18, (t) => 0.12 * random() * Math.exp(-t * 26));
  }
  return out;
}

/** Filtered noise that swells the way surf does. */
export function seaNoise(seconds: number, rate: number): Float32Array {
  const random = noise(3);
  let low = 0;
  return Float32Array.from({ length: Math.round(seconds * rate) }, (_, i) => {
    const t = i / rate;
    const swell = 0.35 + 0.65 * Math.sin((TAU * t) / 5.2) ** 2;
    low += (random() - low) * (0.04 + 0.1 * swell);
    return low * swell * 0.7;
  });
}

/** One hummed syllable per few letters of each word or line, silence between them, and a faint room hiss for the noise gate. */
export function spokenLines(lines: { start: number; end: number; text: string }[], seconds: number, rate: number): Float32Array {
  const random = noise(5);
  const out = Float32Array.from({ length: Math.round(seconds * rate) }, () => random() * 0.0022);
  for (const line of lines) {
    const syllables = Math.max(1, Math.round(line.text.length / 2.7));
    const length = (line.end - line.start) / syllables;
    for (let s = 0; s < syllables; s += 1) {
      const first = Math.round((line.start + s * length) * rate);
      const count = Math.round(length * 0.92 * rate);
      const pitch = 118 + 26 * Math.sin(s * 1.7) + (s === syllables - 1 ? -22 : 0);
      const [f1, f2] = [[620, 1180], [430, 1950], [330, 2200], [500, 900], [700, 1300]][Math.floor(Math.abs(random()) * 5)];
      let phase = 0;
      for (let i = 0; i < count && first + i < out.length; i += 1) {
        const shape = Math.sin((Math.PI * i) / count) ** 0.55;
        phase += (TAU * (pitch - (12 * i) / count)) / rate;
        let voice = 0;
        for (let k = 1; k < 18; k += 1) {
          const f = k * pitch;
          voice += Math.sin(phase * k) * (Math.exp(-(((f - f1) / 170) ** 2)) + 0.5 * Math.exp(-(((f - f2) / 260) ** 2)) + 0.25 / k);
        }
        out[first + i] += 0.12 * shape * voice;
      }
    }
  }
  return out;
}

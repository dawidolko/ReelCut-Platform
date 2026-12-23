/* A 16-bit mono WAV file from samples, and the little drum loop offered as sample music. */
export function wavBytes(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 32767, true));
  return view.buffer;
}

/** Kick, bass and hat at 100 beats a minute. */
export function beatLoop(seconds: number, sampleRate: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * sampleRate));
  const beat = 0.6;
  const notes = [55, 55, 65.4, 49];
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sampleRate;
    const inBeat = t % beat;
    const off = (t + beat / 2) % beat;
    const kick = Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-inBeat * 40)) * inBeat) * Math.exp(-inBeat * 14) * 0.8;
    const bass = Math.sin(2 * Math.PI * notes[Math.floor(t / (beat * 4)) % 4] * t) * Math.exp(-off * 5) * 0.22;
    const hat = Math.sin(i * 12.9898) * Math.sin(i * 78.233) * Math.exp(-off * 60) * 0.25;
    out[i] = kick + bass + hat;
  }
  return out;
}

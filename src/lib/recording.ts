/* Reading a recording: what is wrong with its sound and picture, where the scenes change and where somebody speaks.
   Frame: One look at the picture, small enough to keep hundreds of them. Light values run from 0 to 1.
   sceneCuts: Indexes of frames that open a new scene: the picture has changed a lot, and more than it changes
   around that moment, so a pan or a waving hand is not a cut. Between two dark scenes little changes, so a
   smaller step counts when it stands alone.
   autoGrade: Values that bring the picture to a full range of light with neutral greys. It goes only part of
   the way, because an evening should still look like an evening. `trust` holds it back where the picture is
   full of strong colours, which are the subject and not a cast.
   voiceLimit: The level that parts speech from what is behind it, taken from the recording itself.
   soundOf: `floor` is the level of the quiet moments and `speech` that of the loud ones, both in dBFS.
   splitSource: Cuts every clip of a recording at the given seconds of the recording.
   onTimeline: Stretches of a recording as they stand on the timeline now. */
import { loudnessOf } from './loudness.ts';
import { clipTimeOf } from './motion.ts';
import { clamp, NEUTRAL, type Grade, type Project } from './project.ts';
import { detectSilence, WINDOW, type Range } from './silence.ts';
import { MIN_LENGTH, split } from './timeline.ts';

export type Frame = { t: number; colours: Float32Array; blocks: Float32Array; dark: number; middle: number; bright: number; red: number; green: number; blue: number; vivid: number };

export const FRAME = { width: 64, height: 36 };
const [ACROSS, DOWN] = [8, 6];

export function frameOf(data: ArrayLike<number>, t: number): Frame {
  const { width, height } = FRAME;
  const colours = new Float32Array(64);
  const blocks = new Float32Array(ACROSS * DOWN * 3);
  const light = new Float32Array(width * height);
  let [red, green, blue, vivid] = [0, 0, 0, 0];
  for (let i = 0; i < light.length; i += 1) {
    const [r, g, b] = [data[i * 4] / 255, data[i * 4 + 1] / 255, data[i * 4 + 2] / 255];
    colours[Math.min(3, Math.floor(r * 4)) * 16 + Math.min(3, Math.floor(g * 4)) * 4 + Math.min(3, Math.floor(b * 4))] += 1 / light.length;
    const block = Math.floor((Math.floor(i / width) * DOWN) / height) * ACROSS + Math.floor(((i % width) * ACROSS) / width);
    const share = (ACROSS * DOWN) / light.length;
    blocks[block * 3] += r * share;
    blocks[block * 3 + 1] += g * share;
    blocks[block * 3 + 2] += b * share;
    light[i] = r * 0.2126 + g * 0.7152 + b * 0.0722;
    red += r / light.length;
    green += g / light.length;
    blue += b / light.length;
    vivid += (Math.max(r, g, b) - Math.min(r, g, b)) / light.length;
  }
  light.sort();
  const at = (share: number) => light[Math.round(share * (light.length - 1))];
  return { t, colours, blocks, dark: at(0.02), middle: at(0.5), bright: at(0.98), red, green, blue, vivid };
}

export function difference(a: Frame, b: Frame): number {
  let colours = 0;
  let blocks = 0;
  for (let i = 0; i < a.colours.length; i += 1) colours += Math.abs(a.colours[i] - b.colours[i]) / 2;
  for (let i = 0; i < a.blocks.length; i += 1) blocks += Math.abs(a.blocks[i] - b.blocks[i]) / a.blocks.length;
  return (colours + Math.min(1, blocks * 4)) / 2;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

export function sceneCuts(frames: Frame[], sense = 0.5): number[] {
  const steps = frames.map((frame, i) => (i ? difference(frames[i - 1], frame) : 0));
  const least = 0.56 - 0.44 * sense;
  return steps.flatMap((step, i) => {
    const around = [...steps.slice(Math.max(1, i - 5), i), ...steps.slice(i + 1, i + 6)];
    const usual = median(around);
    const alone = step > least / 2 && step > usual * 2 + 0.07 && Math.max(steps[i - 1] ?? 0, steps[i + 1] ?? 0) < step * 0.5;
    return i && ((step > least && step > usual * 1.7 + 0.04) || alone) ? [i] : [];
  });
}

export function autoGrade(frames: Frame[]): Grade {
  if (!frames.length) return NEUTRAL;
  const mean = (name: 'dark' | 'middle' | 'bright' | 'red' | 'green' | 'blue' | 'vivid') => frames.reduce((sum, frame) => sum + frame[name], 0) / frames.length;
  const [dark, middle, bright, red, green, blue] = [mean('dark'), mean('middle'), mean('bright'), mean('red'), mean('green'), mean('blue')];
  if (bright < 0.03) return NEUTRAL;
  const wanted = Math.log2(0.45 / Math.max(0.04, middle)) * 0.6;
  const room = Math.log2(1.04 / Math.max(0.05, bright));
  const stops = clamp(wanted > 0 ? Math.min(wanted, Math.max(0, room)) : wanted, -0.8, 1.1);
  const gain = 2 ** stops;
  const reach = Math.min(1, bright * gain) - dark * gain;
  const contrast = clamp((0.9 / Math.max(0.2, reach) - 1) * 0.6, 0, 0.35);
  const trust = clamp(1.15 - mean('vivid') * 1.6, 0.25, 1);
  const temperature = clamp(((blue - red) / (0.24 * Math.max(0.05, blue + red))) * 0.5 * trust, -0.4, 0.4);
  const level = (red * (1 + temperature * 0.24) + blue * (1 - temperature * 0.24)) / 2;
  const tint = clamp(((1 - level / Math.max(0.02, green)) / 0.14) * 0.4 * trust, -0.4, 0.4);
  const two = (value: number) => Math.round(value * 100) / 100;
  return { ...NEUTRAL, exposure: two(stops / 1.6), contrast: two(contrast), temperature: two(temperature), tint: two(tint), vibrance: two(clamp((0.24 - mean('vivid')) * 1.6, 0, 0.3)) };
}

const dB = (value: number) => 20 * Math.log10(Math.max(1e-6, value));

function spread(levels: Float32Array): { floor: number; speech: number } {
  const heard = levels.filter((v) => v > 1e-5).sort();
  const at = (share: number) => dB(heard[Math.floor(share * (heard.length - 1))] ?? 0);
  return { floor: at(0.1), speech: at(0.9) };
}

export function voiceLimit(levels: Float32Array): number {
  const { floor, speech } = spread(levels);
  return Math.round(clamp(floor + (speech - floor) * 0.42, -60, -20));
}

export function voiceSpans(levels: Float32Array, threshold = voiceLimit(levels), pause = 0.7, padding = 0.12): Range[] {
  const total = levels.length * WINDOW;
  const quiet = detectSilence(levels, { threshold, minSilence: pause, padding });
  const spans: Range[] = [];
  let from = 0;
  for (const range of [...quiet, { from: total, to: total }]) {
    if (range.from - from >= 0.3) spans.push({ from, to: range.from });
    from = range.to;
  }
  return spans;
}

export type SoundReport = { lufs: number | null; peak: number; clipped: number; floor: number; speech: number; share: number };

export function soundOf(channels: Float32Array[], rate: number, levels: Float32Array): SoundReport {
  let peak = 0;
  let clipped = 0;
  for (const samples of channels) {
    let row = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const value = Math.abs(samples[i]);
      if (value > peak) peak = value;
      row = value >= 0.997 ? row + 1 : 0;
      if (row === 3) clipped += 1;
    }
  }
  const total = levels.length * WINDOW;
  const spoken = voiceSpans(levels).reduce((sum, span) => sum + span.to - span.from, 0);
  return { lufs: loudnessOf(channels, rate), peak: dB(peak), clipped, ...spread(levels), share: total ? spoken / total : 0 };
}

export type Finding = { id: 'loud' | 'clipped' | 'noise' | 'light' | 'cast' | 'size'; state: 'good' | 'fix' | 'bad'; says: string };

export function findingsOf(sound: SoundReport | null, frames: Frame[], size: { width: number; height: number }): Finding[] {
  const out: Finding[] = [];
  if (sound?.lufs != null) {
    const { lufs, floor, speech, clipped } = sound;
    out.push({ id: 'loud', state: lufs < -19 || lufs > -11 ? 'fix' : 'good', says: lufs < -19 ? 'quiet' : lufs > -11 ? 'hot' : 'fine' });
    out.push({ id: 'noise', state: speech - floor < 32 ? 'fix' : 'good', says: speech - floor < 20 ? 'strong' : speech - floor < 32 ? 'some' : 'low' });
    out.push({ id: 'clipped', state: clipped > 5 ? 'bad' : 'good', says: clipped > 5 ? 'yes' : 'no' });
  }
  if (frames.length) {
    const grade = autoGrade(frames);
    const light = median(frames.map((frame) => frame.middle));
    out.push({ id: 'light', state: Math.abs(grade.exposure) > 0.14 || grade.contrast > 0.14 ? 'fix' : 'good', says: grade.exposure > 0.14 ? 'dark' : grade.exposure < -0.14 ? 'bright' : grade.contrast > 0.14 ? 'flat' : light < 0.3 ? 'moody' : 'even' });
    const cast = Math.abs(grade.temperature) >= Math.abs(grade.tint) ? grade.temperature : grade.tint;
    out.push({ id: 'cast', state: Math.abs(cast) > 0.13 ? 'fix' : 'good', says: Math.abs(cast) <= 0.13 ? 'none' : cast === grade.temperature ? (cast > 0 ? 'cold' : 'warm') : cast > 0 ? 'green' : 'pink' });
  }
  if (size.width) out.push({ id: 'size', state: Math.min(size.width, size.height) < 720 ? 'bad' : 'good', says: Math.min(size.width, size.height) < 720 ? 'small' : 'full' });
  return out;
}

export function splitSource(project: Project, mediaId: string, times: number[]): Project {
  return [...times].sort((a, b) => a - b).reduce((now, time) => now.clips.filter((c) => c.mediaId === mediaId).reduce((next, clip) => {
    const at = clipTimeOf(clip, time);
    return at > MIN_LENGTH && at < clip.length - MIN_LENGTH ? split(next, clip.start + at, [clip.id]) : next;
  }, now), project);
}

export function onTimeline(project: Project, mediaId: string, ranges: Range[]): Range[] {
  return project.clips.filter((c) => c.mediaId === mediaId).flatMap((clip) => ranges.flatMap((range) => {
    const from = clamp(clipTimeOf(clip, range.from), 0, clip.length);
    const to = clamp(clipTimeOf(clip, range.to), 0, clip.length);
    return to - from > 0.02 ? [{ from: clip.start + from, to: clip.start + to }] : [];
  }));
}

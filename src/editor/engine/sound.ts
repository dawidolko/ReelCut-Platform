/* The sound graph: the same clips, gains and speeds scheduled on a live context for preview and an offline one for export. */
import { stretch, type Sound } from '@/lib/audio';
import { sourceSpan } from '@/lib/motion';
import type { Clip, Project } from '@/lib/project';
import { CURVE_RATE, curveFrom, duckCurve, gainCurve, speechCurve } from '@/lib/sound';
import { audible, endOf, totalLength } from '@/lib/timeline';
import type { Assets } from './assets';

export const RATE = 48000;

const paced = new Map<string, AudioBuffer>();

/** The clip's own stretch of sound at its own speed. Cached, because keeping the pitch takes work. */
function bufferFor(clip: Clip, sound: Sound): AudioBuffer {
  const key = [clip.mediaId, clip.from, clip.length, clip.speed, clip.speedEnd, clip.keepPitch].join();
  const known = paced.get(key);
  if (known) return known;
  const first = Math.floor(clip.from * sound.sampleRate);
  const last = Math.ceil((clip.from + sourceSpan(clip)) * sound.sampleRate);
  const flat = clip.speed === 1 && clip.speedEnd === 1;
  const channels = sound.channels.map((channel) => {
    const cut = channel.subarray(first, last);
    if (flat) return cut;
    if (clip.keepPitch) return stretch(cut, clip.speed, sound.sampleRate, clip.speedEnd);
    const out = new Float32Array(Math.max(1, Math.round(clip.length * sound.sampleRate)));
    for (let i = 0; i < out.length; i += 1) {
      const at = i * clip.speed + ((clip.speedEnd - clip.speed) * i * i) / (2 * out.length);
      const floor = Math.floor(at);
      const a = cut[floor] ?? 0;
      out[i] = a + ((cut[floor + 1] ?? 0) - a) * (at - floor);
    }
    return out;
  });
  const buffer = new AudioBuffer({ length: Math.max(1, channels[0].length), numberOfChannels: channels.length, sampleRate: sound.sampleRate });
  channels.forEach((channel, i) => buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, i));
  if (paced.size > 60) paced.delete(paced.keys().next().value!);
  paced.set(key, buffer);
  return buffer;
}

export type Playing = { stop: () => void; levels: AnalyserNode[] };

/** Schedules everything from `from` on; `at` is the context time that stands for that moment. */
export function schedule(context: BaseAudioContext, out: AudioNode, project: Project, assets: Assets, from: number, at: number, until = Infinity): () => void {
  const levels = new Map([...assets].flatMap(([id, asset]) => (asset.levels ? [[id, asset.levels] as const] : [])));
  const duck = project.duck > 0 ? duckCurve(speechCurve(project, levels, totalLength(project)), project.duck) : null;
  const nodes: AudioBufferSourceNode[] = [];
  const master = context.createGain();
  master.gain.value = project.master;
  master.connect(out);
  for (const track of project.tracks) {
    if (!audible(project, track) || track.kind === 'text') continue;
    for (const clip of project.clips) {
      const sound = clip.mediaId ? assets.get(clip.mediaId)?.sound : null;
      if (clip.trackId !== track.id || !clip.enabled || !sound || endOf(clip) <= from + 0.02 || clip.start >= until) continue;
      const skip = Math.max(0, from - clip.start);
      const length = clip.length - skip;
      const when = at + Math.max(0, clip.start - from);
      const curve = curveFrom(gainCurve(clip, levels.get(clip.mediaId!), track.kind === 'music' ? duck : null), clip.length, skip);
      const source = context.createBufferSource();
      source.buffer = bufferFor(clip, sound);
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.gain.setValueCurveAtTime(curve, when, Math.max(length, (curve.length - 1) / CURVE_RATE / 1.5));
      source.connect(gain).connect(master);
      source.start(when, skip, length);
      nodes.push(source);
    }
  }
  return () => {
    for (const node of nodes) {
      try {
        node.stop();
      } catch {
        /* Not started yet. */
      }
      node.disconnect();
    }
    master.disconnect();
  };
}

/** The finished soundtrack between two moments, as two channels. */
export async function renderSound(project: Project, assets: Assets, from: number, to: number): Promise<Float32Array[]> {
  const context = new OfflineAudioContext(2, Math.max(1, Math.round((to - from) * RATE)), RATE);
  schedule(context, context.destination, project, assets, from, 0, to);
  const buffer = await context.startRendering();
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

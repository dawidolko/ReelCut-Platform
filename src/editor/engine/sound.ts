/* The sound graph: the same clips, gains and speeds scheduled on a live context for preview and an offline one for export.
   bufferFor: The clip's own stretch of sound at its own speed. Cached, because keeping the pitch takes work.
   clip: The tail plays on past the cut while the next piece fades in. */
import { stretch, type Sound } from '@/lib/audio';
import { sourceSpan } from '@/lib/motion';
import type { Clip, Project } from '@/lib/project';
import { CROSS, curveFrom, duckCurve, edgesOf, gainCurve, speechCurve } from '@/lib/sound';
import { level } from '@/lib/loudness';
import { audible, endOf, totalLength } from '@/lib/timeline';
import { isPlain, repitch } from '@/lib/voice';
import type { Assets } from './assets';
import { speakThrough } from './voice';

export const RATE = 48000;

const paced = new Map<string, AudioBuffer>();

function bufferFor(whole: Clip, sound: Sound, tail: number): AudioBuffer {
  const clip = tail ? { ...whole, length: whole.length + tail } : whole;
  const key = [clip.mediaId, clip.from, clip.length, clip.speed, clip.speedEnd, clip.keepPitch, clip.clean, clip.voice?.pitch ?? 0].join();
  const known = paced.get(key);
  if (known) return known;
  const first = Math.floor(clip.from * sound.sampleRate);
  const last = Math.ceil((clip.from + sourceSpan(clip)) * sound.sampleRate);
  const flat = clip.speed === 1 && clip.speedEnd === 1;
  const paceOf = (channel: Float32Array) => {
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
  };
  const factor = 2 ** ((clip.voice?.pitch ?? 0) / 12);
  const channels = sound.channels.map((channel) => {
    const out = paceOf(channel);
    return factor === 1 ? out : repitch(stretch(out, 1 / factor, sound.sampleRate), factor, out.length);
  });
  const buffer = new AudioBuffer({ length: Math.max(1, channels[0].length), numberOfChannels: channels.length, sampleRate: sound.sampleRate });
  channels.forEach((channel, i) => buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, i));
  if (paced.size > 60) paced.delete(paced.keys().next().value!);
  paced.set(key, buffer);
  return buffer;
}

export type Playing = { stop: () => void; levels: AnalyserNode[] };

export function schedule(context: BaseAudioContext, out: AudioNode, project: Project, assets: Assets, from: number, at: number, until = Infinity, extra = 1): () => void {
  const levels = new Map([...assets].flatMap(([id, asset]) => (asset.levels ? [[id, asset.levels] as const] : [])));
  const duck = project.duck > 0 ? duckCurve(speechCurve(project, levels, totalLength(project)), project.duck) : null;
  const nodes: AudioBufferSourceNode[] = [];
  const master = context.createGain();
  master.gain.value = project.master * extra;
  master.connect(out);
  for (const track of project.tracks) {
    if (!audible(project, track) || track.kind === 'text') continue;
    for (const clip of project.clips) {
      const asset = clip.mediaId ? assets.get(clip.mediaId) : undefined;
      const sound = (clip.clean && asset?.cleaned.get(clip.clean)) || asset?.sound;
      if (clip.trackId !== track.id || !clip.enabled || !sound || endOf(clip) <= from + 0.02 || clip.start >= until) continue;
      const skip = Math.max(0, from - clip.start);
      const length = clip.length - skip;
      const edges = edgesOf(project, clip);
      const tail = edges.out === 'cross' ? CROSS : 0;
      const when = at + Math.max(0, clip.start - from);
      const curve = curveFrom(gainCurve(clip, levels.get(clip.mediaId!), track.kind === 'music' ? duck : null, edges), clip.length, skip);
      const source = context.createBufferSource();
      source.buffer = bufferFor(clip, sound, tail);
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.gain.setValueCurveAtTime(curve, when, length);
      if (tail) gain.gain.linearRampToValueAtTime(0, when + length + tail);
      if (isPlain(clip.voice)) source.connect(gain).connect(master);
      else speakThrough(context, clip.voice!, source, gain, master);
      source.start(when, skip, length + tail);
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

export async function renderSound(project: Project, assets: Assets, from: number, to: number): Promise<Float32Array[]> {
  const context = new OfflineAudioContext(2, Math.max(1, Math.round((to - from) * RATE)), RATE);
  schedule(context, context.destination, project, assets, from, 0, to);
  const buffer = await context.startRendering();
  const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
  if (project.loudness !== null) level(channels, RATE, project.loudness);
  return channels;
}

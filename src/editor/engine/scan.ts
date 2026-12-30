/* Looks through a recording once, a few pictures a second, and finds the exact moments where the scene changes. */
import { difference, frameOf, FRAME, sceneCuts, type Frame } from '@/lib/recording';
import { drop, openVideo, seekTo } from './assets';

export type Scan = { frames: Frame[]; edges: Map<number, number> };

export async function scan(url: string, duration: number, report: (share: number) => void, signal: AbortSignal): Promise<Scan> {
  const video = await openVideo(url);
  const canvas = Object.assign(document.createElement('canvas'), FRAME);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const look = async (t: number) => {
    signal.throwIfAborted();
    await seekTo(video, Math.min(t, duration - 0.03));
    ctx.drawImage(video, 0, 0, FRAME.width, FRAME.height);
    return frameOf(ctx.getImageData(0, 0, FRAME.width, FRAME.height).data, t);
  };
  try {
    const step = Math.max(0.4, duration / 600);
    const frames: Frame[] = [];
    for (let t = 0; t < duration; t += step) {
      frames.push(await look(t));
      report((t / duration) * 0.9);
    }
    const edges = new Map<number, number>();
    const cuts = sceneCuts(frames, 1);
    for (const [done, i] of cuts.entries()) {
      let [before, after] = [frames[i - 1], frames[i]];
      while (after.t - before.t > 0.035) {
        const middle = await look((before.t + after.t) / 2);
        if (difference(before, middle) < difference(middle, after)) before = middle;
        else after = middle;
      }
      edges.set(i, after.t);
      report(0.9 + (0.1 * (done + 1)) / cuts.length);
    }
    return { frames, edges };
  } finally {
    drop(video);
  }
}

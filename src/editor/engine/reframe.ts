/* Watches a clip and works out where to point the frame: by movement, by a spot the user picked or, where the browser has it, by faces. */
import { followKeys, motionCentre, type Sighting } from '@/lib/follow';
import { clipBox, sourceAt } from '@/lib/motion';
import { frameSize, type Clip, type Key, type Media, type Project } from '@/lib/project';
import { Tracker, type Grey } from '@/lib/track';
import { drop, openVideo, seekTo } from './assets';

/** A place in the picture, as shares of it, `t` seconds into the clip. */
export type Spot = { x: number; y: number; t: number };

type Face = { boundingBox: DOMRectReadOnly };
type Detector = { detect: (source: CanvasImageSource) => Promise<Face[]> };
const FaceDetector = () => (globalThis as { FaceDetector?: new (o: object) => Detector }).FaceDetector;

export async function facesSupported(): Promise<boolean> {
  try {
    const Finder = FaceDetector();
    if (!Finder) return false;
    await new Finder({ fastMode: true }).detect(document.createElement('canvas'));
    return true;
  } catch {
    return false;
  }
}

export async function reframe(project: Project, clip: Clip, media: Media, url: string, by: 'motion' | 'face' | Spot, onProgress: (share: number) => void, signal?: AbortSignal): Promise<{ x: Key[]; y: Key[] } | null> {
  const video = await openVideo(url);
  const Finder = FaceDetector();
  const detector = by === 'face' && Finder ? new Finder({ fastMode: true }) : null;
  const spot = typeof by === 'object' ? by : null;
  const width = detector ? 480 : spot ? 160 : 96;
  const height = Math.max(8, Math.round((width * media.height) / media.width));
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const step = Math.max(spot ? 0.1 : 0.2, clip.length / (spot ? 300 : 150));
  let path: Sighting[] = [];
  const seen: { t: number; grey: Grey }[] = [];
  let before: Uint8ClampedArray | null = null;
  for (let t = 0; t <= clip.length; t += step) {
    if (signal?.aborted) break;
    await seekTo(video, Math.min(sourceAt(clip, t), media.duration - 0.03));
    ctx.drawImage(video, 0, 0, width, height);
    if (detector) {
      const faces = await detector.detect(canvas);
      const face = faces.sort((a, b) => b.boundingBox.width - a.boundingBox.width)[0]?.boundingBox;
      if (face) path.push({ t, x: (face.x + face.width / 2) / width, y: (face.y + face.height / 2) / height, weight: 1 });
    } else {
      const { data } = ctx.getImageData(0, 0, width, height);
      const grey = new Uint8ClampedArray(width * height);
      for (let i = 0; i < grey.length; i += 1) grey[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
      if (spot) seen.push({ t, grey: { data: Float32Array.from(grey), width, height } });
      else if (before) path.push({ t, ...motionCentre(before, grey, width, height) });
      before = grey;
    }
    onProgress(t / clip.length);
  }
  drop(video);
  signal?.throwIfAborted();
  if (spot && seen.length) {
    // The spot was picked in the middle somewhere, so the search runs both ways from there.
    const at = seen.reduce((best, f, i) => (Math.abs(f.t - spot.t) < Math.abs(seen[best].t - spot.t) ? i : best), 0);
    const follow = (frames: typeof seen) => {
      const tracker = new Tracker(seen[at].grey, spot.x, spot.y);
      return frames.map((f) => tracker.next(f.grey, f.t));
    };
    path = [...follow(seen.slice(0, at).reverse()).reverse(), { t: seen[at].t, x: spot.x, y: spot.y, weight: 1 }, ...follow(seen.slice(at + 1))];
  }
  if (!path.some((p) => p.weight > 0.02)) return null;
  const frame = frameSize(project);
  const box = clipBox({ ...clip, keys: { scale: clip.keys.scale } }, 0, frame, media);
  return { x: followKeys(path, 'x', box.width / frame.width), y: followKeys(path, 'y', box.height / frame.height) };
}

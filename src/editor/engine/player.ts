/* Preview playback: one clock, one video element per clip near the playhead, and the sound graph. */
import { sourceAt, speedAt } from '@/lib/motion';
import type { Clip, Project } from '@/lib/project';
import { endOf, totalLength } from '@/lib/timeline';
import type { Assets } from './assets';
import type { Picture } from './compose';
import { schedule } from './sound';

const AHEAD = 1.2;

export class Player {
  time = 0;
  playing = false;
  rate = 1;
  meter: AnalyserNode | null = null;
  /** Extra gain of the preview, so it is as loud as the file will be. */
  extra = 1;
  /** Plays the picture alone. Without sound the browser needs no permission, so a page may start it by itself. */
  silent = false;
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private stopSound: (() => void) | null = null;
  private began = { clock: 0, time: 0 };
  private videos = new Map<string, HTMLVideoElement>();
  private waiting = new Map<HTMLVideoElement, number>();

  constructor(private assets: Assets, private redraw: () => void) {}

  private clock() {
    return this.context ? this.context.currentTime : performance.now() / 1000;
  }

  now(project: Project): number {
    if (this.playing) {
      this.time = this.began.time + (this.clock() - this.began.clock) * this.rate;
      this.time = Math.min(Math.max(0, this.time), totalLength(project));
    }
    return this.time;
  }

  async play(project: Project, rate = 1): Promise<void> {
    if (!this.silent) this.context ??= new AudioContext();
    if (this.context && !this.out) {
      this.out = this.context.createGain();
      this.meter = this.context.createAnalyser();
      this.meter.fftSize = 1024;
      this.out.connect(this.meter).connect(this.context.destination);
    }
    // A context waiting for permission would hang here, and the clock with it.
    if (this.context) await Promise.race([this.context.resume(), new Promise((resolve) => setTimeout(resolve, 300))]);
    const time = this.now(project);
    this.began = { clock: this.clock(), time };
    this.playing = true;
    this.rate = rate;
    this.restart(project);
  }

  /** Called when the project changes during playback, and to begin. */
  restart(project: Project): void {
    if (!this.playing) return;
    const time = this.now(project);
    this.stopSound?.();
    const at = this.clock() + 0.03;
    this.began = { clock: at, time };
    // Shuttling faster or backwards is silent, as on a desk.
    this.stopSound = this.rate === 1 && !this.silent && this.context && this.out ? schedule(this.context, this.out, project, this.assets, time, at, Infinity, this.extra) : null;
  }

  pause(): void {
    this.playing = false;
    this.stopSound?.();
    this.stopSound = null;
    for (const video of this.videos.values()) video.pause();
  }

  seek(time: number, project: Project): void {
    this.time = Math.max(0, Math.min(time, totalLength(project)));
    if (this.playing) {
      this.began = { clock: this.clock(), time: this.time };
      this.restart(project);
    }
  }

  private videoFor(clip: Clip): HTMLVideoElement | null {
    const known = this.videos.get(clip.id);
    if (known) return known;
    const url = clip.mediaId ? this.assets.get(clip.mediaId)?.url : undefined;
    if (!url) return null;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    for (const name of ['seeked', 'loadeddata']) video.addEventListener(name, () => (this.waiting.delete(video), this.redraw()));
    this.videos.set(clip.id, video);
    this.waiting.set(video, performance.now());
    return video;
  }

  /** Brings the elements near the playhead to the right frame and lets go of the rest. */
  sync(project: Project, time: number): void {
    const near = project.clips.filter((c) => c.kind === 'video' && c.enabled && time > c.start - AHEAD && time < endOf(c) + 0.05 + (this.next(project, c)?.transition.length ?? 0));
    for (const [id, video] of this.videos) {
      if (near.some((c) => c.id === id)) continue;
      video.pause();
      video.removeAttribute('src');
      video.load();
      this.videos.delete(id);
    }
    for (const clip of near) {
      const video = this.videoFor(clip);
      if (!video) continue;
      const t = time - clip.start;
      const active = t >= 0;
      const want = Math.min(sourceAt(clip, Math.max(0, t)), (video.duration || Infinity) - 0.03);
      const drift = Math.abs(video.currentTime - want);
      const speed = speedAt(clip, t) * this.rate;
      if (this.playing && active && this.rate > 0 && !video.ended) {
        video.playbackRate = Math.min(16, Math.max(0.0625, speed * (drift > 0.04 && drift < 0.3 ? (video.currentTime < want ? 1.08 : 0.92) : 1)));
        if (drift > 0.3) this.place(video, want);
        if (video.paused) void video.play().catch(() => undefined);
      } else {
        if (!video.paused) video.pause();
        if (drift > 0.012) this.place(video, want);
      }
    }
  }

  /** One seek at a time: asking again before the last one ends only makes the picture stall. */
  private place(video: HTMLVideoElement, want: number) {
    const asked = this.waiting.get(video);
    if (asked !== undefined && performance.now() - asked < 700) return;
    this.waiting.set(video, performance.now());
    video.currentTime = want;
  }

  private next(project: Project, clip: Clip) {
    return project.clips.find((c) => c.trackId === clip.trackId && c.transition.kind !== 'cut' && Math.abs(c.start - endOf(clip)) < 0.05);
  }

  picture = (clip: Clip): Picture | null => {
    const asset = clip.mediaId ? this.assets.get(clip.mediaId) : undefined;
    if (asset?.image) return { image: asset.image, width: asset.image.width, height: asset.image.height };
    const video = this.videos.get(clip.id);
    return video && video.readyState >= 2 && video.videoWidth ? { image: video, width: video.videoWidth, height: video.videoHeight, masks: asset?.masks } : null;
  };

  /** True for a moment while a frame that should be seen is being fetched: better to keep the last picture than to flash black. */
  holding(clips: Clip[]): boolean {
    const patience = this.playing ? 250 : 1500;
    return clips.some((clip) => {
      const video = clip.kind === 'video' ? this.videos.get(clip.id) : undefined;
      return Boolean(video && video.readyState < 2 && performance.now() - (this.waiting.get(video) ?? 0) < patience);
    });
  }

  destroy(): void {
    this.pause();
    for (const video of this.videos.values()) {
      video.removeAttribute('src');
      video.load();
    }
    this.videos.clear();
    void this.context?.close();
    this.context = null;
  }
}

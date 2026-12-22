/* Keeps the file players in step with the timeline clock while previewing. */
import { frameAt, totalLength, type Segment } from '@/lib/timeline';
import { musicGain } from '@/lib/audio';
import type { Project } from '@/lib/project';
import type { Assets } from './assets';
import { videoPicker } from './compose';

export class Player {
  private music: HTMLAudioElement | null = null;

  sync(project: Project, segments: Segment[], assets: Assets, time: number, playing: boolean, silent = false): void {
    const pick = videoPicker(assets, segments);
    const { layers, dark } = frameAt(segments, time);
    const active = new Set<HTMLVideoElement>();

    for (const layer of layers) {
      const video = pick(layer);
      if (!video) continue;
      active.add(video);
      const { piece } = layer.segment;
      video.playbackRate = piece.speed;
      video.muted = silent || project.adjust.muted;
      video.volume = Math.max(0, Math.min(1, project.adjust.volume * layer.alpha * (1 - dark)));
      // While playing, only a real drift is corrected: seeking every frame would stutter.
      const tolerance = playing ? 0.3 * Math.max(1, piece.speed) : 0.02;
      if (!video.seeking && Math.abs(video.currentTime - layer.sourceTime) > tolerance) video.currentTime = layer.sourceTime;
      if (playing && video.paused) void video.play().catch(() => undefined);
      if (!playing && !video.paused) video.pause();
    }

    // The next piece waits on its first frame, so the cut does not hitch.
    const next = segments.find((segment) => segment.start > time && segment.start - time < 1);
    const waiting = next && assets.get(next.piece.mediaId)?.videos[segments.indexOf(next) % 2];
    if (next && waiting && !active.has(waiting)) {
      active.add(waiting);
      waiting.pause();
      if (!waiting.seeking && Math.abs(waiting.currentTime - next.piece.from) > 0.05) waiting.currentTime = next.piece.from;
    }
    for (const asset of assets.values()) for (const video of asset.videos) if (!active.has(video) && !video.paused) video.pause();

    this.syncMusic(project, segments, assets, time, playing && !silent);
  }

  private syncMusic(project: Project, segments: Segment[], assets: Assets, time: number, playing: boolean) {
    const url = project.music ? assets.get(project.music.mediaId)?.url : undefined;
    if (!project.music || !url) {
      this.music?.pause();
      return;
    }
    if (!this.music || this.music.src !== url) {
      this.music?.pause();
      this.music = new Audio(url);
    }
    const target = project.music.offset + time;
    this.music.volume = Math.max(0, Math.min(1, musicGain(project.music, time, totalLength(segments))));
    if (!playing || target >= (this.music.duration || Infinity)) {
      this.music.pause();
      return;
    }
    if (Math.abs(this.music.currentTime - target) > 0.3) this.music.currentTime = target;
    if (this.music.paused) void this.music.play().catch(() => undefined);
  }

  stop(assets: Assets): void {
    this.music?.pause();
    for (const asset of assets.values()) for (const video of asset.videos) video.pause();
  }
}

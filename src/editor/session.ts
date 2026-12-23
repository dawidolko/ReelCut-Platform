/* The open project and everything around it: history, selection, clock, files and autosave, outside of React's render cycle. */
import { createContext, useContext, useSyncExternalStore } from 'react';
import { push, redo, start, undo, type History } from '@/lib/history';
import { cutSilence, DEFAULT_SILENCE, silenceIn, type Range, type SilenceSettings } from '@/lib/silence';
import { emptyProject, newClip, newId, type Clip, type Locale, type Media, type Project, type TrackKind } from '@/lib/project';
import { addClip, endOf, mapClips, paste, removeClips, rippleDelete, split, totalLength } from '@/lib/timeline';
import { cover, loadAsset, type Assets } from './engine/assets';
import { compose, layersAt, loadFonts } from './engine/compose';
import { Grader } from './engine/gl';
import { Player } from './engine/player';
import { sampleBlob, sampleMedia, sampleProject } from './engine/sample';
import { listProjects, readFile, saveFile, saveProject } from './engine/store';
import type { Note } from '@/ui/ui';
import { speak, type Key } from './strings';

export type PanelId = 'media' | 'text' | 'captions' | 'stickers' | 'sound' | 'transitions' | 'looks' | 'templates' | 'record' | 'silence';

export class Session {
  assets: Assets = new Map();
  history: History<Project> = start(emptyProject());
  selected: string[] = [];
  panel: PanelId | null = 'media';
  loading = 0;
  saved: 'yes' | 'busy' | 'no' = 'yes';
  ready = false;
  snapping = true;
  guide: number | null = null;
  safe: 'none' | 'tiktok' | 'reels' | 'shorts' = 'none';
  silence: { settings: SilenceSettings; ranges: Range[]; ids: string[] } | null = null;
  notify: (note: Note) => void = () => undefined;
  say: (key: Key) => string;
  player: Player;
  grader: Grader | null = null;
  private copied: Clip[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private watchers = new Set<() => void>();
  private clocks = new Set<() => void>();
  private version = 0;
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(public locale: Locale) {
    this.say = speak(locale);
    this.player = new Player(this.assets, () => this.draw());
  }

  get project() {
    return this.history.present;
  }
  get time() {
    return this.player.now(this.project);
  }
  get clips(): Clip[] {
    return this.project.clips.filter((c) => this.selected.includes(c.id));
  }
  media = (clip?: Clip): Media | undefined => this.project.media.find((m) => m.id === clip?.mediaId);

  subscribe = (watch: () => void) => (this.watchers.add(watch), () => void this.watchers.delete(watch));
  watchTime = (watch: () => void) => (this.clocks.add(watch), () => void this.clocks.delete(watch));
  snapshot = () => this.version;
  changed() {
    this.version += 1;
    for (const watch of this.watchers) watch();
  }
  set(values: Partial<Pick<Session, 'panel' | 'snapping' | 'guide' | 'safe' | 'silence' | 'selected'>>) {
    Object.assign(this, values);
    this.changed();
    this.draw();
  }

  /* Edits */
  edit(change: (project: Project) => Project, tag = '') {
    const next = change(this.project);
    if (next === this.project) return;
    this.history = push(this.history, next, tag);
    this.after();
  }
  editClips(change: (clip: Clip) => Clip, tag = '') {
    this.edit((p) => mapClips(p, this.selected, change), tag);
  }
  undo() {
    this.history = undo(this.history);
    this.after();
  }
  redo() {
    this.history = redo(this.history);
    this.after();
  }
  private after() {
    this.selected = this.selected.filter((id) => this.project.clips.some((c) => c.id === id));
    if (this.silence) this.findSilence(this.silence.settings);
    if (this.player.playing) this.player.restart(this.project);
    this.saved = 'busy';
    this.changed();
    this.draw();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), 900);
  }

  select(ids: string[], add = false) {
    this.selected = add ? (ids.every((id) => this.selected.includes(id)) ? this.selected.filter((id) => !ids.includes(id)) : [...new Set([...this.selected, ...ids])]) : ids;
    this.changed();
  }

  split() {
    const { time } = this;
    this.edit((p) => split(p, time, this.selected.some((id) => p.clips.some((c) => c.id === id && time > c.start && time < endOf(c))) ? this.selected : undefined));
  }
  remove(ripple = false) {
    if (!this.selected.length) return;
    const ids = this.selected;
    this.edit((p) => (ripple ? rippleDelete : removeClips)(p, ids));
  }
  copy() {
    if (this.clips.length) this.copied = this.clips;
  }
  paste(clips = this.copied, at = this.time) {
    if (!clips.length) return;
    let made: string[] = [];
    this.edit((p) => {
      const result = paste(p, clips, at);
      made = result.ids;
      return result.project;
    });
    this.select(made);
  }
  duplicate() {
    if (this.clips.length) this.paste(this.clips, Math.max(...this.clips.map(endOf)));
  }
  add(clip: Clip, kind: TrackKind, append = false) {
    this.edit((p) => addClip(p, clip, kind, append));
    this.select([clip.id]);
  }
  /** Puts a file on the track that suits it: footage in a row, pictures on top when asked, sound underneath. */
  addMedia(media: Media, where?: TrackKind) {
    const kind = where ?? (media.kind === 'audio' ? 'music' : 'video');
    const length = media.kind === 'image' ? 4 : media.duration;
    const overlay = kind === 'overlay';
    this.add(newClip('', media.kind, { mediaId: media.id, length, start: kind === 'video' ? 0 : this.time, ...(overlay ? { fit: 'contain', scale: 0.45, x: 0.74, y: 0.28 } : {}) }), kind, kind === 'video');
  }
  addMarker() {
    const { time } = this;
    this.edit((p) => (p.markers.some((m) => Math.abs(m.t - time) < 0.05) ? { ...p, markers: p.markers.filter((m) => Math.abs(m.t - time) >= 0.05) } : { ...p, markers: [...p.markers, { id: newId(), t: time, color: '#4c8dff' }] }));
  }

  findSilence(settings = DEFAULT_SILENCE) {
    const picked = this.clips.filter((c) => c.mediaId && this.assets.get(c.mediaId)?.levels);
    const loud = (kind: TrackKind) => this.project.clips.filter((c) => c.mediaId && this.assets.get(c.mediaId)?.levels && this.project.tracks.some((t) => t.id === c.trackId && t.kind === kind));
    const clips = picked.length ? picked : loud('video').length ? loud('video') : loud('voice');
    this.silence = { settings, ids: clips.map((c) => c.id), ranges: clips.flatMap((c) => silenceIn(c, this.assets.get(c.mediaId!)!.levels!, settings)) };
  }
  cutSilence() {
    const ranges = this.silence?.ranges ?? [];
    this.silence = null;
    this.panel = null;
    this.edit((p) => cutSilence(p, ranges));
  }

  /* Clock and picture */
  async toggle(rate = 1) {
    if (this.player.playing && rate === this.player.rate) this.player.pause();
    else {
      if (rate > 0 && this.time >= totalLength(this.project) - 0.05) this.player.seek(0, this.project);
      await this.player.play(this.project, rate);
      this.loop();
    }
    this.changed();
  }
  pause() {
    if (!this.player.playing) return;
    this.player.pause();
    this.changed();
  }
  seek(time: number) {
    this.player.seek(time, this.project);
    this.draw();
  }
  private loop = () => {
    const time = this.time;
    this.paint();
    const total = totalLength(this.project);
    if ((this.player.rate > 0 && time >= total) || (this.player.rate < 0 && time <= 0)) this.pause();
    if (this.player.playing) requestAnimationFrame(this.loop);
  };
  show(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    this.grader ??= new Grader();
    this.draw();
  }
  draw = () => {
    if (this.player.playing || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
    });
  };
  private paint() {
    const { time } = this;
    this.player.sync(this.project, time);
    const ctx = this.canvas?.getContext('2d', { alpha: false });
    const seen = layersAt(this.project, time).flatMap(({ clip, before }) => (before ? [clip, before] : [clip]));
    if (this.player.holding(seen)) setTimeout(this.draw, 1600);
    else if (ctx) compose(ctx, this.project, time, this.player.picture, this.grader);
    for (const tick of this.clocks) tick();
  }

  /* Files */
  async addFiles(files: Iterable<File | Blob>, place = true, where?: TrackKind) {
    for (const file of files) {
      this.loading += 1;
      this.changed();
      const name = file instanceof File ? file.name : '';
      try {
        const { media, asset } = await loadAsset(file, name || this.say('recording'));
        this.assets.set(media.id, asset);
        await saveFile(media.id, file).catch(() => this.notify({ text: this.say('storageFull') }));
        this.edit((p) => ({ ...p, media: [...p.media, media] }));
        if (place) this.addMedia(media, where);
        if (asset.quiet) this.notify({ text: this.say('tooLargeForSound') });
      } catch {
        this.notify({ text: `${name}: ${this.say('cannotOpen')}` });
      }
      this.loading -= 1;
      this.changed();
    }
  }
  async addSample(id: string, where?: TrackKind) {
    const media = this.project.media.find((m) => m.sample === id) ?? sampleMedia(id, this.locale);
    if (!this.project.media.includes(media)) this.edit((p) => ({ ...p, media: [...p.media, media] }));
    await this.fill([media]);
    this.addMedia(this.project.media.find((m) => m.id === media.id)!, where);
  }
  /** Loads the files a project names. Several at a time, each shown as soon as it is there. */
  private async fill(list: Media[]) {
    await Promise.all(list.filter((m) => !this.assets.has(m.id)).map(async (media) => {
      this.loading += 1;
      this.changed();
      try {
        const blob = media.sample ? await sampleBlob(media.sample, this.locale) : await readFile(media.id);
        if (!blob) throw new Error('missing');
        const { asset } = await loadAsset(blob, media.name, media.id);
        this.assets.set(media.id, asset);
      } catch {
        this.notify({ text: `${media.name}: ${this.say('missingFile')}` });
      }
      this.loading -= 1;
      this.changed();
      this.draw();
    }));
  }
  open(project: Project) {
    this.player.pause();
    this.history = start(project);
    this.selected = [];
    this.silence = null;
    this.saved = 'yes';
    this.player.seek(0, project);
    this.changed();
    this.draw();
    return this.fill(project.media);
  }
  async begin(sample: boolean, aspect?: Project['format']['aspect']) {
    void loadFonts().then(this.draw);
    const last = sample ? undefined : (await listProjects().catch(() => []))[0]?.project;
    this.ready = true;
    await this.open(sample ? sampleProject(this.locale, aspect) : (last ?? emptyProject(this.say('untitled'))));
  }
  async save() {
    const { project } = this;
    if (!project.clips.length && !project.media.length) return void ((this.saved = 'yes'), this.changed());
    try {
      await saveProject({ id: project.id, name: project.name, updated: Date.now(), length: totalLength(project), thumb: this.thumb(), project });
      this.saved = 'yes';
    } catch {
      this.saved = 'no';
    }
    this.changed();
  }
  private thumb(): string {
    const first = this.project.clips.filter((c) => c.kind === 'video' || c.kind === 'image').sort((a, b) => a.start - b.start)[0];
    const image = first && cover(this.assets.get(first.mediaId!));
    if (!image) return '';
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 144 });
    const [w, h] = [(image as HTMLCanvasElement).width, (image as HTMLCanvasElement).height];
    const s = Math.max(256 / w, 144 / h);
    canvas.getContext('2d')!.drawImage(image, 128 - (w * s) / 2, 72 - (h * s) / 2, w * s, h * s);
    return canvas.toDataURL('image/jpeg', 0.7);
  }
}

export const SessionContext = createContext<Session | null>(null);

/** The session, and a new render whenever it changes. */
export function useSession(): Session {
  const session = useContext(SessionContext)!;
  useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  return session;
}

/** The playhead, rounded so that only components that show time render during playback. */
export function useTime(step = 0.05): number {
  const session = useContext(SessionContext)!;
  const read = () => Math.round(session.time / step) * step;
  return useSyncExternalStore(session.watchTime, read, () => 0);
}

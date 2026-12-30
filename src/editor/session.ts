/* The open project and everything around it: history, selection, clock, files and autosave, outside of React's render cycle.
   Work: A long job, shown wherever it was started from. `left` is seconds, measured, or null while unknown.
   aim: When set, the next press on the picture chooses a spot instead of a clip.
   halted: True when the last long job was stopped or failed.
   heard: Integrated loudness of the film when it was last measured, in LUFS.
   keeps: False where the project is only a demonstration and must not be stored.
   addMedia: Puts a file on the track that suits it: footage in a row, pictures on top when asked, sound
   underneath.
   spoken: Words on the timeline and which of them could go. Worked out once per state of the project.
   talking: The recording that is being talked in: the selected one, then the voice track, then the first
   video with sound.
   listen: Writes down the recording with the speech model. False when there is no model or nothing to listen
   to.
   getModel: Loads the speech model when this device does not have it yet.
   follow: Points the frame at the action, a face or a chosen spot, with keyframes that can be changed
   afterwards.
   findPerson: Finds the person in every clip of a recording and keeps the masks on the device.
   tidy: The whole way from a raw recording to a clip. Stops where the user stops it; what is done stays and
   can be undone.
   main: A separate voice recording has no picture, so the frame follows whatever is on the picture tracks.
   caption: Captions out of the words, in the look of the present ones or the given one.
   untouched: The sample stands on a chosen frame until somebody plays it or moves the playhead.
   Sliders bound to the clock learn the new time at once: an arrow key sends two events in a row, and the
   second would undo the first.
   target: What a panel changes: the selected clips that suit it, or else the clip under the playhead.
   fill: Loads the files a project names: first what the playhead stands on, then the rest together.
   inspect: Listens to a recording and looks through it. The result stays until the page is closed.
   glances: The thumbnails that lie inside the clip, or the nearest one for a very short clip.
   improve: Mends only what the check has found, each scene with its own light and colours, and gives the voice the podcast tone unless it has one.
   useTime: The playhead, rounded so that only components that show time render during playback. */
import { createContext, useContext, useSyncExternalStore } from 'react';
import { captionClips, captionsFromWords, type Caption } from '@/lib/captions';
import { CAPTION_STYLES, captionY } from '@/lib/caption-styles';
import { push, redo, start, undo, type History } from '@/lib/history';
import { cutRanges, DEFAULT_SILENCE, silenceIn, type Range, type SilenceSettings } from '@/lib/silence';
import { emptyProject, frameSize, newClip, newId, type Clip, type Locale, type Media, type Project, type TrackKind } from '@/lib/project';
import { isLocked, addClip, endOf, mapClips, paste, removeClips, rippleDelete, split, totalLength } from '@/lib/timeline';
import { alignText, captionWords, cutsIn, cutWords, findMarks, longPauses, spokenWords, transcriptFrom, type MarkKind, type Spoken } from '@/lib/transcript';
import { standUp } from '@/lib/layouts';
import { sourceSpan } from '@/lib/motion';
import { loudnessOf } from '@/lib/loudness';
import { cover, loadAsset, type Asset, type Assets } from './engine/assets';
import { cleanAll, cleanSound } from './engine/clean';
import { findPerson, packMasks, unpackMasks } from './engine/matte';
import { installModel, modelState } from './engine/models';
import { openModel, transcribe } from './engine/recogniser';
import { RATE, renderSound } from './engine/sound';
import { compose, layersAt, loadFonts } from './engine/compose';
import { Grader } from './engine/gl';
import { facesSupported, reframe, type Spot } from './engine/reframe';
import { Player } from './engine/player';
import { OPENS_AT, sampleBlob, sampleMedia, sampleProject } from './engine/sample';
import { GREEN_OPENS_AT, greenProject } from './engine/green';
import { TRAILER_OPENS_AT, trailerProject } from './engine/trailer';
import { listProjects, readFile, saveFile, saveProject } from './engine/store';
import { scan, type Scan } from './engine/scan';
import { autoGrade, findingsOf, frameOf, FRAME, sceneCuts, soundOf, splitSource, type Frame, type SoundReport } from '@/lib/recording';
import { voiceOf } from '@/lib/voice';
import type { Note } from '@/ui/ui';
import { speak, type Key } from './strings';

export type Report = Scan & { sound: SoundReport | null };
export type PanelId = 'check' | 'transcript' | 'clips' | 'media' | 'text' | 'captions' | 'stickers' | 'sound' | 'transitions' | 'looks' | 'templates' | 'record' | 'silence';

export type Work = { name: Key; share: number | null; left: number | null; stop: (() => void) | null };
export type Aim = { name: Key; pick: (x: number, y: number) => void };

export type Chores = { words: boolean; fillers: boolean; pauses: boolean; noise: boolean; level: boolean; vertical: boolean; captions: boolean };

export class Session {
  work: Work | null = null;
  aim: Aim | null = null;
  private halted = false;
  heard: number | null = null;
  assets: Assets = new Map();
  reports = new Map<string, Report>();
  history: History<Project> = start(emptyProject());
  selected: string[] = [];
  panel: PanelId | null = 'media';
  loading = 0;
  saved: 'yes' | 'busy' | 'no' = 'yes';
  ready = false;
  keeps = true;
  snapping = true;
  guide: number | null = null;
  safe: 'none' | 'tiktok' | 'reels' | 'shorts' = 'none';
  silence: { settings: SilenceSettings; ranges: Range[]; ids: string[] } | null = null;
  notify: (note: Note) => void = () => undefined;
  send: (projects: Project[]) => void = () => undefined;
  pick: () => void = () => undefined;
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
  target(fits: (clip: Clip) => boolean): Clip[] {
    const picked = this.clips.filter(fits);
    if (picked.length) return picked;
    const { project, time } = this;
    const row = (kind: TrackKind) => project.clips.filter((c) => fits(c) && !isLocked(project, c) && project.tracks.some((t) => t.id === c.trackId && t.kind === kind)).sort((a, b) => a.start - b.start);
    const main = row('video');
    const found = main.find((c) => time >= c.start && time < endOf(c)) ?? row('overlay').find((c) => time >= c.start && time < endOf(c)) ?? main.findLast((c) => c.start <= time) ?? main[0];
    return found ? [found] : [];
  }
  editTarget(clips: Clip[], change: (clip: Clip) => Clip, tag = '') {
    const ids = clips.map((c) => c.id);
    if (ids.some((id) => !this.selected.includes(id))) this.selected = ids;
    this.edit((p) => mapClips(p, ids, change), tag);
  }
  media = (clip?: Clip): Media | undefined => this.project.media.find((m) => m.id === clip?.mediaId);

  subscribe = (watch: () => void) => (this.watchers.add(watch), () => void this.watchers.delete(watch));
  watchTime = (watch: () => void) => (this.clocks.add(watch), () => void this.clocks.delete(watch));
  snapshot = () => this.version;
  changed() {
    this.version += 1;
    for (const watch of this.watchers) watch();
  }
  set(values: Partial<Pick<Session, 'panel' | 'snapping' | 'guide' | 'safe' | 'silence' | 'selected' | 'aim'>>) {
    Object.assign(this, values);
    this.changed();
    this.draw();
  }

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

  async run<T>(name: Key, job: (report: (share: number | null, left?: number | null) => void, signal: AbortSignal) => Promise<T>): Promise<T | null> {
    if (this.work) return null;
    const stop = new AbortController();
    this.halted = false;
    const work: Work = { name, share: null, left: null, stop: () => stop.abort() };
    this.work = work;
    this.changed();
    try {
      return await job((share, left = null) => {
        work.share = share;
        work.left = left;
        this.changed();
      }, stop.signal);
    } catch (error) {
      this.halted = true;
      if (!stop.signal.aborted) {
        console.warn(error);
        this.notify({ text: this.say('workFailed') });
      }
      return null;
    } finally {
      this.work = null;
      this.changed();
    }
  }

  private words: { of: Project; list: Spoken[]; marks: Map<number, MarkKind> } | null = null;
  spoken() {
    if (this.words?.of !== this.project) {
      const list = spokenWords(this.project);
      const language = this.project.transcripts[list[0]?.mediaId]?.language ?? this.locale;
      this.words = { of: this.project, list, marks: findMarks(list, language) };
    }
    return this.words;
  }
  talking(): { media: Media; asset: Asset } | null {
    const heard = (clip: Clip) => Boolean(clip.mediaId && this.assets.get(clip.mediaId)?.levels);
    const on = (kind: TrackKind) => this.project.clips.filter((c) => heard(c) && this.project.tracks.some((t) => t.id === c.trackId && t.kind === kind)).sort((a, b) => a.start - b.start);
    const clip = this.clips.find(heard) ?? on('voice')[0] ?? on('video')[0] ?? on('overlay')[0];
    const media = this.media(clip);
    return media ? { media, asset: this.assets.get(media.id)! } : null;
  }
  setTranscript(mediaId: string, transcript: Project['transcripts'][string]) {
    this.edit((p) => ({ ...p, transcripts: { ...p.transcripts, [mediaId]: transcript } }));
  }
  async listen(language: Locale): Promise<boolean> {
    const found = this.talking();
    const state = await modelState('speech');
    if (!found?.asset.sound || state.state !== 'ready') return false;
    const { media, asset } = found;
    const made = await this.run('listening', async (report, signal) => {
      const recogniser = await openModel(state.manifest, state.model);
      try {
        return await transcribe(recogniser, asset.sound!, asset.levels!, language, signal, report);
      } finally {
        recogniser.close();
      }
    });
    if (made?.words.length) this.setTranscript(media.id, made);
    else if (made) this.notify({ text: this.say('nothingHeard') });
    return Boolean(made?.words.length);
  }
  layText(text: string, language: Locale) {
    const found = this.talking();
    if (found && text.trim()) this.setTranscript(found.media.id, alignText(text, found.asset.levels!, language));
  }
  layLines(lines: Caption[], language: Locale) {
    const found = this.talking();
    if (found && lines.length) this.setTranscript(found.media.id, transcriptFrom(lines, language));
  }
  cutPicked(picked: Iterable<number>) {
    const { list } = this.spoken();
    const [first] = [...picked].sort((a, b) => a - b);
    this.pause();
    this.edit((p) => cutWords(p, list, picked));
    if (list[first]) this.seek(Math.max(0, list[first].at - 0.05));
  }
  cutMarked(kinds: MarkKind[]) {
    const picked = [...this.spoken().marks].filter(([, kind]) => kinds.includes(kind)).map(([i]) => i);
    if (picked.length) this.cutPicked(picked);
    return picked.length;
  }
  cutPauses(least = 0.7, keep = 0.25) {
    const ranges = longPauses(this.spoken().list, least, keep);
    if (ranges.length) this.edit((p) => cutRanges(p, ranges));
    return ranges.length;
  }
  async getModel(): Promise<boolean> {
    const state = await modelState('speech');
    if (state.state !== 'offered') return state.state === 'ready';
    return Boolean(await this.run('downloading', async (report, signal) => (await installModel(state.manifest, state.model, signal, report), true)));
  }

  async follow(clip: Clip, by: 'motion' | 'face' | Spot): Promise<'done' | 'still' | 'tight' | 'stopped'> {
    const media = this.media(clip);
    const asset = media && this.assets.get(media.id);
    if (!asset) return 'still';
    const keys = await this.run('following', (report, signal) => reframe(this.project, clip, media, asset.url, by, report, signal));
    if (!keys) return this.halted ? 'stopped' : 'still';
    if ([...keys.x, ...keys.y].every((k) => Math.abs(k.v - 0.5) < 0.002)) return 'tight';
    this.edit((p) => mapClips(p, [clip.id], (c) => ({ ...c, keys: { ...c.keys, x: keys.x, y: keys.y } })));
    return 'done';
  }

  async findPerson(clip: Clip): Promise<boolean> {
    const media = this.media(clip);
    const asset = media && this.assets.get(media.id);
    const state = await modelState('person');
    if (!asset || state.state === 'absent') return false;
    const uses = this.project.clips.filter((c) => c.mediaId === media.id && c.kind === 'video');
    const from = Math.min(...uses.map((c) => c.from));
    const to = Math.min(media.duration, Math.max(...uses.map((c) => c.from + sourceSpan(c))));
    const masks = await this.run('findingPerson', async (report, signal) => {
      if (state.state === 'offered') await installModel(state.manifest, state.model, signal, report);
      const finder = await openModel(state.manifest, state.model);
      try {
        return await findPerson(finder, asset.url, media, from, to, signal, report);
      } finally {
        finder.close();
      }
    });
    if (!masks) return false;
    asset.masks = masks;
    await saveFile(`${media.id}#masks`, packMasks(masks)).catch(() => undefined);
    return true;
  }

  async tidy(chores: Chores, language: Locale): Promise<boolean> {
    const found = this.talking();
    if (!found) return false;
    this.pause();
    this.selected = [];
    if (chores.words && !((await this.getModel()) && (await this.listen(language)))) return false;
    const own = () => this.project.clips.filter((c) => c.mediaId === found.media.id);
    if (chores.noise) {
      await this.setClean(2, own().map((c) => c.id));
      if (this.halted) return false;
    }
    if (chores.vertical) {
      this.edit(standUp);
      const faces = await facesSupported();
      const main = new Set(this.project.tracks.filter((t) => t.kind === 'video').map((t) => t.id));
      const seen = own().some((c) => c.kind === 'video') ? own() : this.project.clips.filter((c) => main.has(c.trackId));
      for (const clip of seen.filter((c) => c.kind === 'video' && !Object.keys(c.keys).length)) {
        if ((faces && (await this.follow(clip, 'face')) === 'done') || this.halted) continue;
        await this.follow(clip, 'motion');
      }
      if (this.halted) return false;
    }
    const heard = this.spoken().list.length > 0;
    if (chores.pauses && heard) this.cutPauses();
    else if (chores.pauses) {
      this.findSilence();
      const ranges = this.silence?.ranges ?? [];
      this.silence = null;
      this.edit((p) => cutRanges(p, ranges));
    }
    if (chores.fillers) this.cutMarked(['filler', 'repeat']);
    if (chores.captions) this.caption();
    if (chores.level) {
      await this.measure(-14);
      if (this.halted) return false;
    }
    this.seek(0);
    return true;
  }
  cuts = () => cutsIn(this.project);
  caption(look?: Clip['text']) {
    this.edit((p) => this.captioned(p, look));
  }
  captioned(project: Project, look?: Clip['text']): Project {
    const old = captionClips(project)[0];
    return captionsFromWords(project, captionWords(project), look ?? old?.text ?? { ...CAPTION_STYLES.spotlight, text: '' }, old?.y ?? captionY(frameSize(project)));
  }

  async setClean(clean: Clip['clean'], chosen?: string[]) {
    const ids = chosen ?? (this.selected.length ? this.selected : this.project.clips.filter((c) => c.mediaId === this.talking()?.media.id).map((c) => c.id));
    const assets = this.project.clips.filter((c) => ids.includes(c.id) && c.mediaId).flatMap((c) => this.assets.get(c.mediaId!) ?? []);
    if (clean) {
      const done = await this.run('cleaning', async (report) => {
        for (const asset of new Set(assets)) await cleanSound(asset, clean, report);
        return true;
      });
      if (!done) return;
    }
    this.edit((p) => mapClips(p, ids, (c) => (c.mediaId ? { ...c, clean } : c)));
  }
  async measure(target: number | null = this.project.loudness) {
    const lufs = await this.run('measuring', async () => {
      await cleanAll(this.project, this.assets);
      const total = totalLength(this.project);
      return total ? loudnessOf(await renderSound({ ...this.project, loudness: null }, this.assets, 0, total), RATE) : null;
    });
    this.heard = lufs;
    this.player.extra = target !== null && lufs !== null ? Math.min(16, 10 ** ((target - lufs) / 20)) : 1;
    if (target !== this.project.loudness) this.edit((p) => ({ ...p, loudness: target }));
    this.changed();
  }

  async inspect(mediaId: string): Promise<Report | null> {
    const media = this.project.media.find((m) => m.id === mediaId);
    const asset = this.assets.get(mediaId);
    if (!media || !asset) return null;
    this.pause();
    const made = await this.run('inspecting', async (report, signal) => {
      await new Promise((done) => setTimeout(done, 30));
      const sound = asset.sound && asset.levels ? soundOf(asset.sound.channels, asset.sound.sampleRate, asset.levels) : null;
      const seen: Scan = media.kind === 'video' ? await scan(asset.url, media.duration, report, signal) : { frames: [], edges: new Map() };
      return { ...seen, sound };
    });
    if (made) {
      this.reports.set(mediaId, made);
      this.changed();
    }
    return made;
  }
  private glances(clip: Clip): Frame[] {
    const { thumbs = [] } = this.assets.get(clip.mediaId ?? '') ?? {};
    const length = this.media(clip)?.duration || 1;
    const inside = thumbs.filter((_, i) => {
      const t = ((i + 0.5) / thumbs.length) * length;
      return t >= clip.from && t <= clip.from + sourceSpan(clip);
    });
    const middle = Math.min(thumbs.length - 1, Math.floor(((clip.from + sourceSpan(clip) / 2) / length) * thumbs.length));
    const ctx = Object.assign(document.createElement('canvas'), FRAME).getContext('2d', { willReadFrequently: true })!;
    return (clip.kind === 'image' ? thumbs : inside.length ? inside : thumbs.slice(middle, middle + 1)).map((image) => {
      ctx.drawImage(image, 0, 0, FRAME.width, FRAME.height);
      return frameOf(ctx.getImageData(0, 0, FRAME.width, FRAME.height).data, 0);
    });
  }
  autoColour(ids = this.selected) {
    this.edit((p) => mapClips(p, ids, (c) => {
      if (c.kind !== 'video' && c.kind !== 'image') return c;
      const { exposure, contrast, temperature, tint, vibrance } = autoGrade(this.glances(c));
      return { ...c, grade: { ...c.grade, exposure, contrast, temperature, tint, vibrance } };
    }));
  }
  divide(mediaId: string, times: number[]) {
    this.pause();
    this.edit((p) => splitSource(p, mediaId, times));
  }
  async improve(mediaId: string) {
    const media = this.project.media.find((m) => m.id === mediaId);
    const report = this.reports.get(mediaId);
    if (!media || !report) return;
    const own = () => this.project.clips.filter((c) => c.mediaId === mediaId).map((c) => c.id);
    const wrong = new Set(findingsOf(report.sound, report.frames, media).filter((f) => f.state === 'fix').map((f) => f.id));
    if (wrong.has('light') || wrong.has('cast')) {
      this.divide(mediaId, sceneCuts(report.frames).map((i) => report.edges.get(i) ?? report.frames[i].t));
      this.autoColour(own());
    }
    const ids = own();
    if (report.sound?.lufs != null) {
      if (wrong.has('noise')) await this.setClean(report.sound.speech - report.sound.floor < 20 ? 3 : 2, ids);
      if (this.halted) return;
      this.edit((p) => mapClips(p, ids, (c) => (c.voice ? c : { ...c, voice: voiceOf('podcast') })));
      await this.measure(-14);
      if (this.halted) return;
    }
    this.notify({ text: this.say('mended') });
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
    this.edit((p) => cutRanges(p, ranges));
  }

  async toggle(rate = 1) {
    if (this.player.playing && rate === this.player.rate) this.player.pause();
    else {
      if (rate > 0 && (this.untouched || this.time >= totalLength(this.project) - 0.05)) this.player.seek(0, this.project);
      this.untouched = false;
      await this.player.play(this.project, rate);
      this.loop();
    }
    this.changed();
  }
  private until: number | null = null;
  private untouched = false;
  playRange(from: number, to: number) {
    this.pause();
    this.seek(from);
    this.until = to;
    void this.toggle();
  }
  pause() {
    this.until = null;
    if (!this.player.playing) return;
    this.player.pause();
    this.changed();
  }
  seek(time: number) {
    this.untouched = false;
    this.player.seek(time, this.project);
    for (const tick of this.clocks) tick();
    this.draw();
  }
  private loop = () => {
    const time = this.time;
    this.paint();
    const total = totalLength(this.project);
    if ((this.player.rate > 0 && (time >= total || (this.until !== null && time >= this.until))) || (this.player.rate < 0 && time <= 0)) this.pause();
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
        if (!this.project.clips.length && this.project.name === this.say('untitled') && file instanceof File) this.edit((p) => ({ ...p, name: name.replace(/\.[^.]+$/, '') }));
        if (place) this.addMedia(media, where);
        if (asset.quiet) this.notify({ text: this.say('tooLargeForSound') });
        else if (place && media.kind !== 'image' && media.duration > 5) this.notify({ text: this.say('wantCheck'), action: { label: this.say('checkIt'), run: () => (this.set({ panel: 'check' }), void this.inspect(media.id)) } });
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
  private async fill(list: Media[]) {
    const { time } = this;
    const wanted = list.filter((m) => !this.assets.has(m.id));
    const [seen, rest] = [true, false].map((now) => wanted.filter((m) => this.project.clips.some((c) => c.mediaId === m.id && time >= c.start && time < endOf(c)) === now));
    const load = async (media: Media) => {
      try {
        const blob = media.sample ? await sampleBlob(media.sample) : await readFile(media.id);
        if (!blob) throw new Error('missing');
        const { asset } = await loadAsset(blob, media.name, media.id);
        this.assets.set(media.id, asset);
        const masks = this.project.clips.some((c) => c.mediaId === media.id && c.matte) ? await readFile(`${media.id}#masks`).catch(() => undefined) : undefined;
        if (masks) asset.masks = await unpackMasks(masks).catch(() => null);
      } catch {
        this.notify({ text: `${media.name}: ${this.say('missingFile')}` });
      }
      this.loading -= 1;
      this.changed();
      this.draw();
    };
    this.loading += wanted.length;
    this.changed();
    await Promise.all(seen.map(load));
    await Promise.all(rest.map(load));
  }
  open(project: Project, at = 0) {
    this.player.pause();
    this.history = start(project);
    this.selected = [];
    this.silence = null;
    this.saved = 'yes';
    this.untouched = false;
    this.player.seek(at, project);
    this.player.extra = 1;
    this.heard = null;
    this.changed();
    this.draw();
    return this.fill(project.media).then(() => void cleanAll(project, this.assets).catch(() => undefined));
  }
  async begin(sample: boolean | 'film' | 'green', aspect?: Project['format']['aspect'], short = false) {
    void loadFonts().then(this.draw);
    const last = sample ? undefined : (await listProjects().catch(() => []))[0]?.project;
    this.ready = true;
    const at = sample === 'film' ? TRAILER_OPENS_AT : sample === 'green' ? GREEN_OPENS_AT : sample ? OPENS_AT : 0;
    const opened = this.open(sample === 'film' ? trailerProject(this.locale, aspect) : sample === 'green' ? greenProject(this.locale, aspect) : sample ? sampleProject(this.locale, aspect, short) : (last ?? emptyProject(this.say('untitled'))), at);
    this.untouched = Boolean(sample);
    await opened;
  }
  async save() {
    const { project } = this;
    if (!this.keeps || (!project.clips.length && !project.media.length)) return void ((this.saved = 'yes'), this.changed());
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

export function useSession(): Session {
  const session = useContext(SessionContext)!;
  useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  return session;
}

export function useTime(step = 0.05): number {
  const session = useContext(SessionContext)!;
  const read = () => Math.round(session.time / step) * step;
  return useSyncExternalStore(session.watchTime, read, () => 0);
}

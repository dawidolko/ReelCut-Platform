/* The editing project as plain data: tracks, clips on a free timeline, markers and the output format. Sources are never modified. */

export type Locale = 'en' | 'pl';

export type Media = {
  id: string;
  name: string;
  kind: 'video' | 'audio' | 'image';
  size: number;
  duration: number;
  width: number;
  height: number;
  /** Set for the bundled sample files, which are fetched again instead of being stored. */
  sample?: string;
};

export type TrackKind = 'video' | 'overlay' | 'text' | 'music' | 'voice';
export type Track = { id: string; kind: TrackKind; muted: boolean; solo: boolean; locked: boolean; hidden: boolean };

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'hold';
export type Prop = 'x' | 'y' | 'scale' | 'rotation' | 'opacity' | 'volume';
/** `t` is seconds from the start of the clip; `ease` shapes the way to the next key. */
export type Key = { t: number; v: number; ease: Ease };

export type Wheel = { x: number; y: number; level: number };
export type Grade = {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
  tint: number;
  fade: number;
  vignette: number;
  shadows: Wheel;
  midtones: Wheel;
  highlights: Wheel;
};
export type Chroma = { color: string; range: number; soft: number; spill: number };

export type TransitionKind = 'cut' | 'dissolve' | 'dip' | 'slide' | 'zoom' | 'wipe';

export type TextStyle = 'plain' | 'title' | 'outline' | 'box' | 'lower' | 'shadow' | 'marker' | 'neon' | 'soft' | 'clean';
export type TextMotion = 'none' | 'fade' | 'rise' | 'pop' | 'slide' | 'blur';
/** How the words of a line behave as they are spoken. `single` shows one word at a time, `bar` moves a plate behind the spoken word, `fill` pours the second colour through it. */
export type WordMotion = 'none' | 'appear' | 'highlight' | 'type' | 'single' | 'bar' | 'fill' | 'pop' | 'underline' | 'dim';
export type TextFont = 'grotesk' | 'narrow' | 'serif' | 'slant' | 'mono';
export type TextProps = {
  text: string;
  style: TextStyle;
  /** Letter height as a share of the shorter side of the frame. */
  size: number;
  color: string;
  accent: string;
  align: 'left' | 'center' | 'right';
  upper: boolean;
  motionIn: TextMotion;
  motionOut: TextMotion;
  words: WordMotion;
  font: TextFont;
  /** The widest a line may get, as a share of the frame. */
  wide: number;
};

/** One spoken word of a caption: when it starts and how long it lasts, from the start of the clip. */
export type Cue = { id: string; text: string; t: number; d: number; accent?: boolean };

/** A word of a recording, in seconds of the recording itself, so cuts on the timeline never change it. */
export type Word = { id: string; text: string; start: number; end: number; speaker?: number };
export type Transcript = {
  language: Locale;
  words: Word[];
  /** Names given by hand, by number. */
  speakers: string[];
  /** `heard` times come from speech recognition, `estimated` ones from the loudness of the sound. */
  timing: 'heard' | 'estimated';
};

/** Cutting a person out of the background. The masks are worked out on the device and kept outside the project. */
export type Matte = { mode: 'remove' | 'blur'; amount: number };

export type StickerId = 'arrow' | 'ring' | 'underline' | 'star' | 'heart' | 'bubble' | 'check' | 'cross' | 'burst' | 'progress';
export type ClipKind = 'video' | 'image' | 'audio' | 'text' | 'sticker';

export type Clip = {
  id: string;
  trackId: string;
  kind: ClipKind;
  mediaId: string | null;
  start: number;
  length: number;
  /** Where the clip begins in its source, in source seconds. */
  from: number;
  speed: number;
  speedEnd: number;
  keepPitch: boolean;
  enabled: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  volume: number;
  fit: 'cover' | 'contain';
  crop: { l: number; t: number; r: number; b: number };
  flip: boolean;
  keys: Partial<Record<Prop, Key[]>>;
  fadeIn: number;
  fadeOut: number;
  /** Noise gate threshold in dBFS, or null when off. */
  gate: number | null;
  /** Noise reduction: 0 is off, then light, medium and strong. */
  clean: 0 | 1 | 2 | 3;
  matte: Matte | null;
  grade: Grade;
  look: string;
  lookMix: number;
  chroma: Chroma | null;
  transition: { kind: TransitionKind; length: number };
  text: TextProps | null;
  sticker: StickerId | null;
  caption: boolean;
  /** Word times of a caption. Null means the time is shared by the length of the words. */
  cues: Cue[] | null;
  /** `main` for a clip shown in a split layout, and its id on the copy that shows the other part. */
  layout: string | null;
};

export type Marker = { id: string; t: number; color: string };

export type AspectId = 'source' | 'vertical' | 'portrait' | 'square' | 'wide';
export const ASPECTS: Record<AspectId, number | null> = { source: null, vertical: 9 / 16, portrait: 4 / 5, square: 1, wide: 16 / 9 };
export type Resolution = 480 | 720 | 1080 | 1440 | 2160;
export type Format = { aspect: AspectId; resolution: Resolution; fps: 24 | 25 | 30 | 50 | 60; background: string };

export type Project = {
  version: 3;
  id: string;
  name: string;
  media: Media[];
  /** Bottom of the picture first. */
  tracks: Track[];
  clips: Clip[];
  markers: Marker[];
  format: Format;
  /** Export range, or null for everything. */
  range: { from: number; to: number } | null;
  /** How far music drops under speech, in dB. 0 turns ducking off. */
  duck: number;
  master: number;
  /** Loudness the finished sound is brought to, in LUFS, or null to leave it alone. */
  loudness: number | null;
  /** What is said in each file, by media id. */
  transcripts: Record<string, Transcript>;
};

const FLAT: Wheel = { x: 0, y: 0, level: 0 };
export const NEUTRAL: Grade = {
  exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, fade: 0, vignette: 0,
  shadows: FLAT, midtones: FLAT, highlights: FLAT,
};

export const DEFAULT_TEXT: TextProps = {
  text: '', style: 'plain', size: 0.09, color: '#ffffff', accent: '#ff5a4f', align: 'center', upper: false,
  motionIn: 'fade', motionOut: 'fade', words: 'none', font: 'grotesk', wide: 0.86,
};

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function newTrack(kind: TrackKind): Track {
  return { id: newId(), kind, muted: false, solo: false, locked: false, hidden: false };
}

export function emptyProject(name = ''): Project {
  return {
    version: 3,
    id: newId(),
    name,
    media: [],
    // Fixed ids: the page made ahead of time and the live one must agree.
    tracks: (['video', 'overlay', 'text', 'voice', 'music'] as const).map((kind) => ({ ...newTrack(kind), id: kind })),
    clips: [],
    markers: [],
    format: { aspect: 'source', resolution: 1080, fps: 30, background: '#000000' },
    range: null,
    duck: 0,
    master: 1,
    loudness: null,
    transcripts: {},
  };
}

export function newClip(trackId: string, kind: ClipKind, values: Partial<Clip> = {}): Clip {
  return {
    id: newId(), trackId, kind, mediaId: null, start: 0, length: 4, from: 0, speed: 1, speedEnd: 1, keepPitch: true, enabled: true,
    x: 0.5, y: 0.5, scale: 1, rotation: 0, opacity: 1, volume: 1, fit: 'cover', crop: { l: 0, t: 0, r: 0, b: 0 }, flip: false,
    keys: {}, fadeIn: 0, fadeOut: 0, gate: null, clean: 0, matte: null, grade: NEUTRAL, look: 'none', lookMix: 1, chroma: null,
    transition: { kind: 'cut', length: 0.6 }, text: null, sticker: null, caption: false, cues: null, layout: null, ...values,
  };
}

/** Fills in whatever a project saved by an earlier version does not have yet. */
export function complete(saved: Project): Project {
  return {
    ...emptyProject(), ...saved,
    clips: saved.clips.map((clip) => ({ ...newClip(clip.trackId, clip.kind), ...clip, text: clip.text ? { ...DEFAULT_TEXT, ...clip.text } : null })),
  };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** m:ss.d, for lengths in running text. */
export function timecode(seconds: number): string {
  const tenths = Math.round((Number.isFinite(seconds) && seconds > 0 ? seconds : 0) * 10);
  return `${Math.floor(tenths / 600)}:${pad(Math.floor(tenths / 10) % 60)}.${tenths % 10}`;
}

/** mm:ss:ff, the clock of the editor. */
export function frameCode(seconds: number, fps: number): string {
  const frames = Math.round(Math.max(0, seconds) * fps);
  const whole = Math.floor(frames / fps);
  return `${pad(Math.floor(whole / 60))}:${pad(whole % 60)}:${pad(frames % fps)}`;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Output pixels, always even: the resolution names the shorter side. */
export function outputSize(format: Format, sourceWidth: number, sourceHeight: number): { width: number; height: number } {
  const ratio = ASPECTS[format.aspect] ?? (sourceWidth > 0 && sourceHeight > 0 ? sourceWidth / sourceHeight : 16 / 9);
  const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);
  return ratio >= 1
    ? { width: even(format.resolution * ratio), height: format.resolution }
    : { width: format.resolution, height: even(format.resolution / ratio) };
}

export function frameSize(project: Project): { width: number; height: number } {
  const first = project.clips.filter((c) => c.kind === 'video' || c.kind === 'image').sort((a, b) => a.start - b.start)[0];
  const media = project.media.find((m) => m.id === first?.mediaId);
  return outputSize(project.format, media?.width ?? 1920, media?.height ?? 1080);
}

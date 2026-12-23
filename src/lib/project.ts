/* The editing project: a description of what to keep and how it should look. Sources are never modified. */

export type Locale = 'en' | 'pl';

export type Media = {
  id: string;
  name: string;
  kind: 'video' | 'audio';
  size: number;
  duration: number;
  width: number;
  height: number;
};

export type TransitionId = 'cut' | 'crossfade' | 'dip' | 'slide';

/** Where the output frame looks inside the source: centre as 0..1, zoom 1 = the largest frame that fits. */
export type Framing = { x: number; y: number; zoom: number };
/** A framing pinned to a source time, so it stays on the same picture after a trim. */
export type Keyframe = Framing & { t: number };

export type Piece = {
  id: string;
  mediaId: string;
  from: number;
  to: number;
  enabled: boolean;
  speed: number;
  /** How this piece arrives from the one before it. */
  transition: TransitionId;
  keys: Keyframe[];
};

/** Times are on the finished timeline, the same clock an SRT file uses. */
export type Caption = { id: string; start: number; end: number; text: string };

export type CaptionStyleId = 'pop' | 'highlight' | 'bar' | 'outline' | 'type';

export type CaptionLook = { style: CaptionStyleId; y: number; size: number; accent: string };

export type Music = { mediaId: string; volume: number; fadeIn: number; fadeOut: number; offset: number };

export type Adjust = { brightness: number; contrast: number; saturation: number; volume: number; muted: boolean };

export type AspectId = 'source' | 'vertical' | 'portrait' | 'square' | 'wide';

export const ASPECTS: Record<AspectId, number | null> = {
  source: null,
  vertical: 9 / 16,
  portrait: 4 / 5,
  square: 1,
  wide: 16 / 9,
};

export type Format = { aspect: AspectId; resolution: 480 | 720 | 1080; fps: 24 | 30 | 60 };

export type Project = {
  version: 2;
  media: Media[];
  pieces: Piece[];
  captions: Caption[];
  look: CaptionLook;
  music: Music | null;
  adjust: Adjust;
  format: Format;
};

export const DEFAULT_FRAMING: Framing = { x: 0.5, y: 0.5, zoom: 1 };
export const DEFAULT_ADJUST: Adjust = { brightness: 1, contrast: 1, saturation: 1, volume: 1, muted: false };
export const DEFAULT_LOOK: CaptionLook = { style: 'pop', y: 0.72, size: 0.085, accent: '#ffb224' };
export const DEFAULT_FORMAT: Format = { aspect: 'source', resolution: 720, fps: 30 };

export function emptyProject(): Project {
  return {
    version: 2,
    media: [],
    pieces: [],
    captions: [],
    look: { ...DEFAULT_LOOK },
    music: null,
    adjust: { ...DEFAULT_ADJUST },
    format: { ...DEFAULT_FORMAT },
  };
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function newPiece(media: Media): Piece {
  return { id: newId(), mediaId: media.id, from: 0, to: media.duration, enabled: true, speed: 1, transition: 'cut', keys: [] };
}

/** m:ss.d, because tenths matter when trimming. */
export function timecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const tenths = Math.round(safe * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

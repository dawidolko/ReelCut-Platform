/* Opens projects saved by the earlier, single-track editor. */
import { complete, DEFAULT_TEXT, emptyProject, newClip, type Format, type Media, type Project, type TransitionKind } from './project.ts';

type OldPiece = { mediaId: string; from: number; to: number; enabled: boolean; speed: number; transition: string; keys: { x: number; y: number; zoom: number }[] };
type Old = {
  version: 2;
  media: Media[];
  pieces: OldPiece[];
  captions: { start: number; end: number; text: string }[];
  look: { y: number; size: number; accent: string };
  music: { mediaId: string; volume: number; fadeIn: number; fadeOut: number; offset: number } | null;
  adjust: { brightness: number; contrast: number; saturation: number; volume: number; muted: boolean };
  format: { aspect: Format['aspect']; resolution: 480 | 720 | 1080; fps: 24 | 30 | 60 };
};

const TRANSITIONS: Record<string, TransitionKind> = { crossfade: 'dissolve', dip: 'dip', slide: 'slide' };

export function openSaved(saved: Project | Old): Project {
  if (saved.version === 3) return complete(saved);
  const project = emptyProject('ReelCut 1');
  const track = (kind: string) => project.tracks.find((t) => t.kind === kind)!.id;
  let at = 0;
  const grade = { ...newClip('', 'video').grade, exposure: saved.adjust.brightness - 1, contrast: saved.adjust.contrast - 1, saturation: saved.adjust.saturation - 1 };
  for (const piece of saved.pieces) {
    const length = (piece.to - piece.from) / piece.speed;
    project.clips.push(newClip(track('video'), 'video', {
      mediaId: piece.mediaId, start: at, length, from: piece.from, speed: piece.speed, speedEnd: piece.speed, enabled: piece.enabled,
      scale: piece.keys[0]?.zoom ?? 1, volume: saved.adjust.muted ? 0 : saved.adjust.volume, grade,
      transition: { kind: TRANSITIONS[piece.transition] ?? 'cut', length: 0.6 },
    }));
    at += length;
  }
  for (const line of saved.captions) {
    project.clips.push(newClip(track('text'), 'text', { start: line.start, length: line.end - line.start, y: saved.look.y, caption: true, text: { ...DEFAULT_TEXT, style: 'outline', words: 'highlight', text: line.text, size: saved.look.size, accent: saved.look.accent } }));
  }
  if (saved.music) {
    const { mediaId, offset, ...rest } = saved.music;
    const media = saved.media.find((m) => m.id === mediaId);
    project.clips.push(newClip(track('music'), 'audio', { mediaId, from: offset, ...rest, length: Math.max(0.1, Math.min(at || 1, (media?.duration ?? at) - offset)) }));
  }
  return { ...project, media: saved.media, format: { ...project.format, ...saved.format } };
}

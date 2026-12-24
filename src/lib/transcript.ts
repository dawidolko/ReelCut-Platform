/* Editing by text: where each spoken word sits on the timeline, what could go, and cuts made by deleting words. */
import { captionRules, cueClips, wordTimes, type Caption } from './captions.ts';
import { clipTimeOf, sourceAt } from './motion.ts';
import { newId, type Clip, type Locale, type Project, type Transcript, type Word } from './project.ts';
import { cutRanges, WINDOW, type Range } from './silence.ts';
import { endOf, onTrack } from './timeline.ts';

/** A word as it is heard now: `at` and `until` are seconds of the timeline. */
export type Spoken = Word & { clipId: string; mediaId: string; at: number; until: number };

/** Every word still in the film, in the order it is heard. */
export function spokenWords(project: Project): Spoken[] {
  const out: Spoken[] = [];
  const seen = new Set<string>();
  // A voice track comes first, so sound moved off a video is not listed twice.
  const rank = (clip: Clip) => (project.tracks.find((t) => t.id === clip.trackId)?.kind === 'voice' ? 0 : 1);
  const clips = project.clips.filter((c) => c.enabled && c.mediaId && project.transcripts[c.mediaId] && c.volume > 0).sort((a, b) => rank(a) - rank(b));
  for (const clip of clips) {
    const end = sourceAt(clip, clip.length);
    for (const word of project.transcripts[clip.mediaId!].words) {
      const middle = (word.start + word.end) / 2;
      if (middle < clip.from || middle >= end) continue;
      const at = clip.start + Math.max(0, clipTimeOf(clip, word.start));
      const until = clip.start + Math.min(clip.length, clipTimeOf(clip, word.end));
      const key = `${word.id}@${Math.round(at * 10)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...word, clipId: clip.id, mediaId: clip.mediaId!, at, until });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The words captions are made of: everything heard except hesitation sounds, which nobody wants to read. */
export function captionWords(project: Project): Spoken[] {
  const words = spokenWords(project);
  return words.filter((w) => !SOUND.test(clean(w.text)));
}

const LEAD = 0.05;
const TRAIL = 0.35;

/** The stretches of time to remove so that the given words, by position, are gone and the rhythm stays natural. */
export function rangesFor(words: Spoken[], picked: Iterable<number>): Range[] {
  const set = [...new Set(picked)].filter((i) => words[i]).sort((a, b) => a - b);
  const runs: [number, number][] = [];
  for (const i of set) {
    const last = runs.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  }
  return runs.map(([first, last]) => {
    const [before, after] = [words[first - 1], words[last + 1]];
    const from = before ? Math.max(before.until + Math.max(0, words[first].at - before.until) / 2, words[first].at - LEAD) : Math.max(0, words[first].at - LEAD);
    const gap = after ? Math.max(0, after.at - words[last].until) : 0.1;
    // A long pause after the word is a breath: most of it stays.
    const to = words[last].until + (after && gap > 0.6 ? Math.min(TRAIL, gap - 0.25) : Math.max(gap / 2, gap - LEAD));
    return { from: Math.min(from, to), to };
  });
}

export const cutWords = (project: Project, words: Spoken[], picked: Iterable<number>): Project => cutRanges(project, rangesFor(words, picked));

const clean = (text: string) => text.toLocaleLowerCase('pl').replace(/[^\p{L}\p{N}' ]/gu, '').trim();
const SOUND = /^(?:y+|e{2,}|a{3,}|u?h?m+|u+h+m*|e+[hrm]+|h+m+|m+h+m+|y+h?m+|ah+|er+m*)$/;
const PHRASES: Record<Locale, string[]> = {
  pl: ['no więc', 'że tak powiem', 'tak jakby', 'w sensie', 'jak gdyby', 'powiedzmy że', 'jakby', 'znaczy', 'wiesz', 'generalnie'],
  en: ['you know', 'i mean', 'sort of', 'kind of', 'so yeah', 'or something', 'basically', 'literally', 'like'],
};

export type MarkKind = 'filler' | 'phrase' | 'repeat';
/** Positions of words that can probably go, by reason. Only `filler` is safe without reading. */
export function findMarks(words: Pick<Spoken, 'text'>[], language: Locale): Map<number, MarkKind> {
  const marks = new Map<number, MarkKind>();
  const plain = words.map((w) => clean(w.text));
  const phrases = PHRASES[language].map((p) => p.split(' '));
  for (let i = 0; i < plain.length; i += 1) {
    if (SOUND.test(plain[i])) {
      marks.set(i, 'filler');
      continue;
    }
    // "tak, tak" with a comma is meant; "że że" is a stumble. Two repeated words count as well.
    for (const size of [3, 2, 1]) {
      if (marks.has(i) || i + size * 2 > plain.length) continue;
      const same = plain.slice(i, i + size).every((word, k) => word && word === plain[i + size + k]);
      if (same && !/[,.!?]$/.test(words[i + size - 1].text)) for (let k = 0; k < size; k += 1) marks.set(i + k, 'repeat');
    }
    const phrase = phrases.find((p) => p.every((word, k) => plain[i + k] === word));
    // "a place like this" is a comparison; only "it was, like, huge" is a habit, and the commas tell them apart.
    if (phrase?.[0] === 'like' && !/,$/.test(words[i].text) && !/,$/.test(words[i - 1]?.text ?? '')) continue;
    if (phrase && !marks.has(i)) phrase.forEach((_, k) => marks.set(i + k, 'phrase'));
  }
  return marks;
}

/** Pauses between words longer than `least`, shortened to `keep` seconds. */
export function longPauses(words: Spoken[], least = 0.7, keep = 0.25): Range[] {
  const out: Range[] = [];
  words.forEach((word, i) => {
    const next = words[i + 1];
    if (next && next.at - word.until >= least) out.push({ from: word.until + keep / 2, to: next.at - keep / 2 });
  });
  return out;
}

export type Cut = { left: string; right: string; at: number; words: Word[] };
/** Places where words were taken out between two neighbouring pieces of the same recording. */
export function cutsIn(project: Project): Cut[] {
  return project.tracks.flatMap((track) => {
    const row = onTrack(project, track.id);
    return row.flatMap((left, i): Cut[] => {
      const right = row[i + 1];
      const words = left.mediaId ? project.transcripts[left.mediaId]?.words : undefined;
      if (!right || !words || right.mediaId !== left.mediaId || Math.abs(endOf(left) - right.start) > 0.02) return [];
      const [from, to] = [sourceAt(left, left.length), right.from];
      const gone = words.filter((w) => (w.start + w.end) / 2 >= from && (w.start + w.end) / 2 < to);
      return to > from + 0.01 && gone.length ? [{ left: left.id, right: right.id, at: right.start, words: gone }] : [];
    });
  });
}

/** Brings back what was cut between two pieces and moves everything after it along. */
export function restoreCut(project: Project, cut: Pick<Cut, 'left' | 'right'>): Project {
  const left = project.clips.find((c) => c.id === cut.left);
  const right = project.clips.find((c) => c.id === cut.right);
  if (!left || !right) return project;
  const by = (right.from - sourceAt(left, left.length)) / left.speedEnd;
  if (by <= 0) return project;
  const at = endOf(left);
  const still = new Set(project.tracks.filter((t) => t.kind === 'music' || t.locked).map((t) => t.id));
  const same = left.speed === 1 && left.speedEnd === 1 && right.speed === 1 && right.speedEnd === 1 && !Object.keys(left.keys).length && !Object.keys(right.keys).length;
  const next: Project = {
    ...project,
    markers: project.markers.map((m) => (m.t >= at - 1e-4 ? { ...m, t: m.t + by } : m)),
    clips: project.clips.flatMap((clip): Clip[] => {
      if (clip.id === left.id) return [{ ...left, length: left.length + by + (same ? right.length : 0), fadeOut: same ? right.fadeOut : left.fadeOut }];
      if (clip.id === right.id && same) return [];
      return [!still.has(clip.trackId) && clip.start >= at - 1e-4 ? { ...clip, start: clip.start + by } : clip];
    }),
  };
  return refreshCaptions(next);
}

/** Changes the spelling of a word everywhere it is shown. No sound is touched. */
export function correctWord(project: Project, mediaId: string, id: string, text: string): Project {
  const transcript = project.transcripts[mediaId];
  const wanted = text.trim().replace(/\s+/g, ' ');
  if (!transcript || !wanted) return project;
  return {
    ...project,
    transcripts: { ...project.transcripts, [mediaId]: { ...transcript, words: transcript.words.map((w) => (w.id === id ? { ...w, text: wanted } : w)) } },
    clips: project.clips.map((clip) => {
      if (!clip.text || !clip.cues?.some((cue) => cue.id === id)) return clip;
      const cues = clip.cues.map((cue) => (cue.id === id ? { ...cue, text: wanted } : cue));
      return { ...clip, cues, text: { ...clip.text, text: cues.map((c) => c.text).join(' ') } };
    }),
  };
}

/** Gives all words from one position to the next change of speaker a number. */
export function setSpeaker(project: Project, mediaId: string, wordId: string, speaker: number): Project {
  const transcript = project.transcripts[mediaId];
  const first = transcript?.words.findIndex((w) => w.id === wordId) ?? -1;
  if (first < 0) return project;
  const was = transcript.words[first].speaker ?? 0;
  let open = true;
  const words = transcript.words.map((word, i) => {
    if (i < first) return word;
    if ((word.speaker ?? 0) !== was) open = false;
    return open ? { ...word, speaker } : word;
  });
  const speakers = [...transcript.speakers];
  while (speakers.length <= speaker) speakers.push('');
  return { ...project, transcripts: { ...project.transcripts, [mediaId]: { ...transcript, words, speakers } } };
}

/** Paragraphs for reading: a new one after a long pause, a change of speaker, or a sentence end once there is enough text. */
export function paragraphs(words: Spoken[]): { from: number; to: number; speaker: number; mediaId: string }[] {
  const out: { from: number; to: number; speaker: number; mediaId: string }[] = [];
  words.forEach((word, i) => {
    const last = out.at(-1);
    const before = words[i - 1];
    const speaker = word.speaker ?? 0;
    const full = last && i - last.from >= 28 && /[.!?…]$/.test(before.text);
    if (!last || full || speaker !== last.speaker || word.mediaId !== last.mediaId || word.at - before.until > 1.6) out.push({ from: i, to: i + 1, speaker, mediaId: word.mediaId });
    else last.to = i + 1;
  });
  return out;
}

/** Words with times out of subtitles that were made elsewhere. */
export function transcriptFrom(lines: Caption[], language: Locale): Transcript {
  return { language, speakers: [], timing: 'estimated', words: lines.flatMap((line) => wordTimes(line).map((w) => ({ id: newId(), text: w.text, start: w.start, end: w.end }))) };
}

/**
 * Lays a pasted text over the loud parts of a recording. Sentences prefer to end where the speaker pauses, and
 * within a stretch of speech every word gets time by its length. Good enough to cut by, and marked as estimated.
 */
export function alignText(text: string, levels: Float32Array, language: Locale): Transcript {
  const tokens = text.split(/\s+/).filter(Boolean);
  const peak = levels.reduce((max, v) => Math.max(max, v), 0);
  const limit = Math.max(0.004, peak * 0.09);
  const speech: Range[] = [];
  levels.forEach((level, i) => {
    if (level < limit) return;
    const last = speech.at(-1);
    if (last && i * WINDOW - last.to < 0.22) last.to = (i + 1) * WINDOW;
    else speech.push({ from: i * WINDOW, to: (i + 1) * WINDOW });
  });
  const parts = speech.filter((r) => r.to - r.from > 0.08);
  if (!parts.length) parts.push({ from: 0, to: Math.max(1, levels.length * WINDOW) });
  const weight = (word: string) => clean(word).length + 1.6 + (/[.!?…]$/.test(word) ? 1.5 : /[,;:]$/.test(word) ? 0.7 : 0);
  const total = tokens.reduce((sum, word) => sum + weight(word), 0);
  const spoken = parts.reduce((sum, r) => sum + r.to - r.from, 0);
  const words: Word[] = [];
  let part = 0;
  let room = parts[0].to - parts[0].from;
  let at = parts[0].from;
  for (const token of tokens) {
    const length = (weight(token) / total) * spoken;
    // A word belongs to one stretch of speech: when most of it falls past the end it starts the next one.
    if (room < length / 2 && parts[part + 1]) {
      part += 1;
      at = parts[part].from;
      room += parts[part].to - parts[part].from;
    }
    const end = Math.max(at + 0.04, Math.min(parts[part].to, at + length));
    words.push({ id: newId(), text: token, start: at, end });
    at = end;
    room -= length;
  }
  return { language, words, speakers: [], timing: 'estimated' };
}

/** Lines the captions made from a transcript up with the words again, keeping their style, place and accents. */
export function refreshCaptions(project: Project): Project {
  const old = project.clips.filter((c) => c.caption && c.cues?.length);
  if (!old.length) return project;
  const known = new Set(Object.values(project.transcripts).flatMap((t) => t.words.map((w) => w.id)));
  const own = old.filter((c) => c.cues!.some((cue) => known.has(cue.id)));
  if (!own.length) return project;
  const accents = new Set(own.flatMap((c) => c.cues!.filter((cue) => cue.accent).map((cue) => cue.id)));
  const [first] = own;
  const rules = { ...captionRules(first.text!), words: Math.max(...own.map((c) => c.cues!.length)), chars: Math.max(...own.map((c) => c.text!.text.length)) };
  const rest = project.clips.filter((c) => !own.includes(c));
  const made = cueClips(captionWords(project), first, rules).map((clip) => ({ ...clip, cues: clip.cues!.map((cue) => (accents.has(cue.id) ? { ...cue, accent: true } : cue)) }));
  return { ...project, clips: [...rest, ...made] };
}

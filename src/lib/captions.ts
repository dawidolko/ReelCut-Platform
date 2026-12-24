/* Captions: word timing, SRT and WebVTT in and out, and turning lines into clips on a text track. */
import { newClip, newId, type Clip, type Cue, type Project, type TextProps } from './project.ts';
import { addTrack, endOf } from './timeline.ts';
import { sticksToNext } from './typography.ts';

export type Caption = { start: number; end: number; text: string };

export type Word = { text: string; start: number; end: number };

/** Shares the caption's time between its words in proportion to their length. */
export function wordTimes(caption: Caption): Word[] {
  const words = caption.text.split(/\s+/).filter(Boolean);
  const weights = words.map((word) => word.length + 2);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let at = caption.start;
  return words.map((text, index) => {
    const length = ((caption.end - caption.start) * weights[index]) / total;
    const word = { text, start: at, end: at + length };
    at += length;
    return word;
  });
}

/** Cues for a caption that has none yet, from the length of its words. */
export const cuesFor = (text: string, length: number): Cue[] => wordTimes({ start: 0, end: length, text }).map((w) => ({ id: newId(), text: w.text, t: w.start, d: w.end - w.start }));

/** New text in a caption. Words that stay in place keep their time; when the count changes the time is shared again. */
export function retext(clip: Clip, text: string): Clip {
  if (!clip.text) return clip;
  const words = text.split(/\s+/).filter(Boolean);
  const cues = clip.cues && (words.length === clip.cues.length ? clip.cues.map((cue, i) => ({ ...cue, text: words[i] })) : cuesFor(text, clip.length));
  return { ...clip, cues, text: { ...clip.text, text } };
}

/** Turns the accent of one word on or off. */
export function toggleAccent(clip: Clip, index: number): Clip {
  if (!clip.text) return clip;
  const cues = clip.cues ?? cuesFor(clip.text.text, clip.length);
  return { ...clip, cues: cues.map((cue, i) => (i === index ? { ...cue, accent: !cue.accent } : cue)) };
}

/** How much a caption holds at once: words, letters, and the pause that starts a new one. */
export type CueRules = { words: number; chars: number; gap: number };
export function captionRules(look: TextProps): CueRules {
  if (look.words === 'single') return { words: 4, chars: 24, gap: 0.5 };
  if (look.size >= 0.1) return { words: 4, chars: 22, gap: 0.6 };
  if (look.size >= 0.07) return { words: 7, chars: 38, gap: 0.7 };
  return { words: 14, chars: 76, gap: 0.9 };
}

/** Captions cut from words with known times. `model` gives the track, the place and the look. */
export function cueClips(words: { id: string; text: string; at: number; until: number }[], model: Clip, rules: CueRules): Clip[] {
  const groups: (typeof words)[] = [];
  for (const word of words) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    const size = group?.reduce((sum, w) => sum + w.text.length + 1, 0) ?? 0;
    if (!group || !last || word.at - last.until > rules.gap || /[.!?…]$/.test(last.text) || group.length >= rules.words || size + word.text.length > rules.chars) {
      const next = [word];
      // "w" or "the" left at the end moves on with the word it belongs to.
      while (group && group.length > 1 && last && word.at - last.until <= rules.gap && sticksToNext(group.at(-1)!.text)) next.unshift(group.pop()!);
      groups.push(next);
    } else group.push(word);
  }
  // One word left over on its own shares the words with the caption before it.
  groups.forEach((group, i) => {
    const before = groups[i - 1];
    if (group.length !== 1 || !before || before.length < 3 || rules.words < 3 || /[.!?…]$/.test(before.at(-1)!.text) || group[0].at - before.at(-1)!.until > rules.gap) return;
    while (before.length > group.length + 1) group.unshift(before.pop()!);
    while (before.length > 1 && sticksToNext(before.at(-1)!.text)) group.unshift(before.pop()!);
  });
  return groups.map((group, i) => {
    const start = group[0].at;
    const next = groups[i + 1]?.[0].at ?? Infinity;
    const end = Math.min(next, group.at(-1)!.until + (next - group.at(-1)!.until < 0.5 ? 0.5 : 0.2));
    return {
      ...newClip(model.trackId, 'text'), start, length: Math.max(0.12, end - start), x: model.x, y: model.y, scale: model.scale, rotation: model.rotation, opacity: model.opacity, caption: true,
      text: { ...model.text!, text: group.map((w) => w.text).join(' ') },
      cues: group.map((w) => ({ id: w.id, text: w.text, t: w.at - start, d: Math.max(0.04, w.until - w.at) })),
    };
  });
}

/** Replaces the captions of a project with ones made from its spoken words. */
export function captionsFromWords(project: Project, words: { id: string; text: string; at: number; until: number }[], look: TextProps, y: number): Project {
  if (!words.length) return project;
  const old = captionClips(project);
  const home = project.tracks.find((t) => t.id === old[0]?.trackId && !t.locked);
  const made = home ? { project, id: home.id } : addTrack(project, 'text');
  const clips = cueClips(words, newClip(made.id, 'text', { y, text: look }), captionRules(look));
  return { ...made.project, clips: [...made.project.clips.filter((c) => !old.includes(c)), ...clips] };
}

const STAMP = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;

function seconds(stamp: string): number | null {
  const match = STAMP.exec(stamp);
  if (!match) return null;
  const [, h = '0', m, s, ms] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, '0')) / 1000;
}

/** Reads both SRT and WebVTT: a block is any group of lines with an arrow in it. */
export function parseSubtitles(source: string): Caption[] {
  return source
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .flatMap((block) => {
      const lines = block.split('\n');
      const arrow = lines.findIndex((line) => line.includes('-->'));
      if (arrow < 0) return [];
      const [left, right] = lines[arrow].split('-->');
      const start = seconds(left);
      const end = seconds(right);
      const text = lines
        .slice(arrow + 1)
        .join(' ')
        .replace(/<[^>]*>/g, '')
        .trim();
      if (start === null || end === null || end <= start || !text) return [];
      return [{ start, end, text }];
    })
    .sort((a, b) => a.start - b.start);
}

function stamp(value: number, separator: ',' | '.'): string {
  const ms = Math.max(0, Math.round(value * 1000));
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}${separator}${pad(ms % 1000, 3)}`;
}

const ordered = (captions: Caption[]) => [...captions].filter((c) => c.text.trim()).sort((a, b) => a.start - b.start);

export function toSrt(captions: Caption[]): string {
  return ordered(captions)
    .map((c, i) => `${i + 1}\n${stamp(c.start, ',')} --> ${stamp(c.end, ',')}\n${c.text.trim()}\n`)
    .join('\n');
}

export function toVtt(captions: Caption[]): string {
  return `WEBVTT\n\n${ordered(captions)
    .map((c) => `${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${c.text.trim()}\n`)
    .join('\n')}`;
}

/** Caption clips of a project in time order. */
export const captionClips = (project: Project) => project.clips.filter((c) => c.caption && c.text).sort((a, b) => a.start - b.start);

export const toCaptions = (project: Project): Caption[] => captionClips(project).map((c) => ({ start: c.start, end: endOf(c), text: c.text!.text }));

/** Puts caption lines on their own text track, all in one style. */
export function addCaptions(project: Project, lines: Caption[], look: TextProps, y: number): Project {
  if (!lines.length) return project;
  const made = addTrack(project, 'text');
  const clips = lines.map((line, i) => {
    const end = Math.min(line.end, lines[i + 1]?.start ?? Infinity);
    return newClip(made.id, 'text', { start: line.start, length: Math.max(0.2, end - line.start), y, caption: true, text: { ...look, text: line.text }, cues: cuesFor(line.text, Math.max(0.2, end - line.start)) });
  });
  return { ...made.project, clips: [...made.project.clips, ...clips] };
}

/** Splits a long text into caption lines of a readable length, timed at an even reading speed. */
export function linesFromText(text: string, start: number, perLine = 32, perSecond = 15): Caption[] {
  const lines: string[] = [];
  for (const sentence of text.split(/\n+|(?<=[.!?])\s+/)) {
    let line = '';
    for (const word of sentence.split(/\s+/).filter(Boolean)) {
      if (line && line.length + word.length + 1 > perLine) {
        lines.push(line);
        line = '';
      }
      line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
  }
  let at = start;
  return lines.map((line) => {
    const length = Math.max(1, line.length / perSecond);
    const caption = { start: at, end: at + length, text: line };
    at += length;
    return caption;
  });
}

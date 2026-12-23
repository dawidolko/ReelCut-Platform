/* Captions: word timing, SRT and WebVTT in and out, and turning lines into clips on a text track. */
import { newClip, type Project, type TextProps } from './project.ts';
import { addTrack, endOf } from './timeline.ts';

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
    return newClip(made.id, 'text', { start: line.start, length: Math.max(0.2, end - line.start), y, caption: true, text: { ...look, text: line.text } });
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

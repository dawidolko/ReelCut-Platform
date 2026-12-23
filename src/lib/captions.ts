/* Caption layers: word timing, SRT and WebVTT in and out, and keeping captions in place through a re-edit. */
import { newId, type Caption, type Piece } from './project.ts';
import { frameAt, fromSource, layout } from './timeline.ts';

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

export function captionsAt(captions: Caption[], time: number): Caption[] {
  return captions.filter((caption) => time >= caption.start && time < caption.end);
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
      return [{ id: newId(), start, end, text }];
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

/** After pieces are cut out, moves each caption to where its picture went and drops those with none left. */
export function remapCaptions(before: Piece[], after: Piece[], captions: Caption[]): Caption[] {
  const old = layout(before);
  const next = layout(after);
  return captions.flatMap((caption) => {
    let start: number | null = null;
    let end: number | null = null;
    for (let t = caption.start; t <= caption.end + 1e-6; t += 0.02) {
      const top = frameAt(old, t).layers.at(-1);
      if (!top) break;
      const moved = fromSource(next, top.segment.piece.mediaId, top.sourceTime);
      if (moved === null) continue;
      start ??= moved;
      end = moved;
    }
    return start !== null && end !== null && end - start > 0.15 ? [{ ...caption, start, end }] : [];
  });
}

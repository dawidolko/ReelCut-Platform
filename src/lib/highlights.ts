/* Short clips suggested from a long recording: whole sentences of a wanted length, scored by things that can be heard and named. */
import type { Range } from './silence.ts';
import type { Spoken } from './transcript.ts';

export type Reason = 'opens' | 'question' | 'numbers' | 'energy' | 'pace' | 'clean' | 'ends' | 'turn';
export type Suggestion = Range & { score: number; reasons: Reason[]; title: string };
export type Wanted = { least: number; most: number; count: number };

type Sentence = Range & { text: string; title: string; words: number; fillers: number };

/** Loudness of the film every 0.1 s, on the clock of the timeline. */
export type Energy = { step: number; values: Float32Array };

const average = (energy: Energy, from: number, to: number) => {
  let sum = 0;
  const [a, b] = [Math.floor(from / energy.step), Math.ceil(to / energy.step)];
  for (let i = a; i < b; i += 1) sum += energy.values[i] ?? 0;
  return sum / Math.max(1, b - a);
};

/** The words of a sentence as a title: without fillers and words said twice in a row. */
function tidyTitle(words: string[]): string {
  const bare = (word = '') => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const text = words.filter((word, i) => !bare(word) || bare(word) !== bare(words[i + 1])).join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function sentences(words: Spoken[], fillers: Set<number>): Sentence[] {
  const out: Sentence[] = [];
  let first = 0;
  words.forEach((word, i) => {
    const next = words[i + 1];
    if (next && !/[.!?…]["”']?$/.test(word.text) && next.at - word.until < 0.9) return;
    const own = words.slice(first, i + 1);
    out.push({ from: own[0].at, to: word.until, text: own.map((w) => w.text).join(' '), title: tidyTitle(own.filter((_, k) => !fillers.has(first + k)).map((w) => w.text)), words: own.length, fillers: own.filter((_, k) => fillers.has(first + k)).length });
    first = i + 1;
  });
  return out;
}

/** Without a transcript, stretches between pauses stand in for sentences. */
function stretches(energy: Energy, total: number): Sentence[] {
  const peak = energy.values.reduce((max, v) => Math.max(max, v), 0);
  const out: Sentence[] = [];
  let start = -1;
  let quiet = 0;
  for (let i = 0; i <= energy.values.length; i += 1) {
    const loud = i < energy.values.length && energy.values[i] > peak * 0.08;
    if (loud) {
      if (start < 0) start = i;
      quiet = 0;
    } else if (start >= 0 && ((quiet += 1) >= 5 || i >= energy.values.length)) {
      out.push({ from: start * energy.step, to: Math.min(total, (i - quiet + 1) * energy.step), text: '', title: '', words: 0, fillers: 0 });
      start = -1;
      quiet = 0;
    }
  }
  return out;
}

const OPENING = /^(?:dlaczego|czemu|jak|co|kiedy|nigdy|zawsze|największ|najgorsz|najlepsz|pierwsz|wyobraź|uważaj|pamiętaj|prawda|nikt|każdy|why|how|what|when|never|always|the (?:biggest|worst|best|first)|imagine|remember|nobody|everyone|stop|here'?s)/i;
const TURN = /(?:^|\s)(?:ale|jednak|tylko że|okazało się|problem|but|however|turns out|except|the problem)(?:\s|$)/i;

export function suggestClips(words: Spoken[], fillers: Set<number>, energy: Energy, total: number, wanted: Wanted): Suggestion[] {
  const rows = words.length ? sentences(words, fillers) : stretches(energy, total);
  if (!rows.length) return [];
  const loud = average(energy, 0, total) || 1e-6;
  const pace = words.length / Math.max(1, rows.reduce((sum, r) => sum + r.to - r.from, 0));
  const all: Suggestion[] = [];
  for (let a = 0; a < rows.length; a += 1) {
    for (let b = a; b < rows.length; b += 1) {
      const range = { from: Math.max(0, rows[a].from - 0.12), to: Math.min(total, rows[b].to + 0.25) };
      const length = range.to - range.from;
      if (length > wanted.most) break;
      if (length < wanted.least) continue;
      const part = rows.slice(a, b + 1);
      const text = part.map((r) => r.text).join(' ');
      const reasons: Reason[] = [];
      let score = 1;
      const add = (reason: Reason, points: number) => {
        reasons.push(reason);
        score += points;
      };
      if (text.trim()) {
        if (rows[a].text.includes('?')) add('question', 1.4);
        else if (OPENING.test(rows[a].text)) add('opens', 1.2);
        if (/\d/.test(text)) add('numbers', 0.5);
        if (TURN.test(text)) add('turn', 0.6);
        const spoken = part.reduce((sum, r) => sum + r.words, 0);
        if (spoken / length > pace * 1.12) add('pace', 0.5);
        const share = part.reduce((sum, r) => sum + r.fillers, 0) / Math.max(1, spoken);
        if (share === 0 && spoken > 12) add('clean', 0.4);
        else score -= share * 6;
      }
      const rise = average(energy, range.from, range.to) / loud;
      if (rise > 1.12) add('energy', Math.min(1, (rise - 1) * 2));
      // A pause after the last sentence is a natural place to stop.
      const gap = (rows[b + 1]?.from ?? total + 1) - rows[b].to;
      if (gap > 0.6) add('ends', 0.5);
      // Lengths near the middle of what was asked for are slightly better than the extremes.
      score -= Math.abs(length - (wanted.least + wanted.most) / 2) / (wanted.most - wanted.least + 1) / 2;
      all.push({ ...range, score, reasons, title: rows[a].title || rows[a].text });
    }
  }
  all.sort((x, y) => y.score - x.score);
  const picked: Suggestion[] = [];
  for (const one of all) {
    if (picked.length >= wanted.count) break;
    if (picked.every((p) => Math.min(p.to, one.to) - Math.max(p.from, one.from) < Math.min(p.to - p.from, one.to - one.from) * 0.2)) picked.push(one);
  }
  return picked.sort((x, y) => x.from - y.from);
}

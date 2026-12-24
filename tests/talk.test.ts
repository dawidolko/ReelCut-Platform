/* Editing by text, captions with word times, sound clean-up, suggestions and layouts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packProject, unpackProject } from '../src/lib/archive.ts';
import { cutToBeats } from '../src/lib/beatcut.ts';
import { CAPTION_STYLE_IDS, CAPTION_STYLES, styleOf } from '../src/lib/caption-styles.ts';
import { captionClips, captionRules, captionsFromWords, retext, toggleAccent } from '../src/lib/captions.ts';
import { denoise } from '../src/lib/denoise.ts';
import { suggestClips } from '../src/lib/highlights.ts';
import { applyLayout, clearLayout, cropAround } from '../src/lib/layouts.ts';
import { level, loudnessOf } from '../src/lib/loudness.ts';
import { filesOf, modelFor, readManifest, sizeOf, stretchesOf, tidyHeard } from '../src/lib/models.ts';
import { clipTimeOf, sourceAt } from '../src/lib/motion.ts';
import { DEFAULT_TEXT, emptyProject, newClip, type Project, type Word } from '../src/lib/project.ts';
import { cutRanges } from '../src/lib/silence.ts';
import { edgesOf, gainCurve } from '../src/lib/sound.ts';
import { split, totalLength } from '../src/lib/timeline.ts';
import { Tracker, type Grey } from '../src/lib/track.ts';
import { alignText, correctWord, cutsIn, cutWords, findMarks, longPauses, paragraphs, refreshCaptions, restoreCut, setSpeaker, spokenWords, transcriptFrom } from '../src/lib/transcript.ts';
import { breakRows, sticksToNext } from '../src/lib/typography.ts';

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const words = (...list: [string, number, number][]): Word[] => list.map(([text, start, end], i) => ({ id: `w${i}`, text, start, end }));

/** A ten second recording with music under it. */
function talk(list = words(['Dzisiaj', 0.5, 1], ['yyy', 1.2, 1.7], ['jedziemy', 1.8, 2.4], ['w', 2.5, 2.6], ['góry.', 2.7, 3.2], ['Na', 5, 5.2], ['długo.', 5.3, 6])): Project {
  const project = emptyProject('Talk');
  project.media = [{ id: 'm', name: 'talk.mp4', kind: 'video', size: 1, duration: 10, width: 1920, height: 1080 }, { id: 's', name: 'song', kind: 'audio', size: 1, duration: 30, width: 0, height: 0 }];
  project.clips = [{ ...newClip('video', 'video', { mediaId: 'm', length: 10 }), id: 'v' }, { ...newClip('music', 'audio', { mediaId: 's', length: 10 }), id: 'song' }];
  project.transcripts = { m: { language: 'pl', words: list, speakers: [], timing: 'heard' } };
  return project;
}

test('a clip time and a source time are each other\'s opposite, also in a ramp', () => {
  const clip = { ...newClip('video', 'video'), from: 3, length: 4, speed: 0.5, speedEnd: 2 };
  for (const t of [0, 1.3, 4]) near(clipTimeOf(clip, sourceAt(clip, t)), t);
});

test('deleting a word cuts picture and sound, keeps the music and the rest of the words in order', () => {
  const project = talk();
  const before = spokenWords(project);
  assert.equal(before.length, 7);
  const next = cutWords(project, before, [1]);
  const after = spokenWords(next);
  assert.deepEqual(after.map((w) => w.text), ['Dzisiaj', 'jedziemy', 'w', 'góry.', 'Na', 'długo.']);
  assert.ok(totalLength(next) < 10 && totalLength(next) > 9.2);
  // The gap that is left is shorter than the one with the word in it, and no word is clipped.
  assert.ok(after[1].at > after[0].until && after[1].at - after[0].until < 0.3);
  near(after[1].until - after[1].at, 0.6, 0.02);
  assert.equal(next.clips.filter((c) => c.trackId === 'music').length, 1);
});

test('a cut can be taken back and the film is as it was', () => {
  const project = talk();
  const next = cutWords(project, spokenWords(project), [1]);
  const [cut] = cutsIn(next);
  assert.deepEqual(cut.words.map((w) => w.text), ['yyy']);
  const back = restoreCut(next, cut);
  assert.equal(back.clips.filter((c) => c.trackId === 'video').length, 1);
  near(back.clips[0].length, 10, 1e-3);
  assert.equal(cutsIn(back).length, 0);
});

test('fillers, repeats and pauses are found, and meant repeats are left alone', () => {
  const pl = findMarks([{ text: 'No' }, { text: 'więc' }, { text: 'eee,' }, { text: 'że' }, { text: 'że' }, { text: 'tak,' }, { text: 'tak' }, { text: 'Emilia' }], 'pl');
  assert.deepEqual([...pl], [[0, 'phrase'], [1, 'phrase'], [2, 'filler'], [3, 'repeat']]);
  const en = findMarks([{ text: 'Um,' }, { text: 'you' }, { text: 'know' }, { text: 'I' }, { text: 'am' }, { text: 'I' }, { text: 'am' }, { text: 'here' }], 'en');
  assert.deepEqual([...en.values()], ['filler', 'phrase', 'phrase', 'repeat', 'repeat']);
  const [pause] = longPauses(spokenWords(talk()), 0.7, 0.3);
  near(pause.from, 3.35);
  near(pause.to, 4.85);
});

test('a corrected word changes in captions, a speaker runs to the next one, paragraphs follow', () => {
  let project = captionsFromWords(talk(), spokenWords(talk()), { ...DEFAULT_TEXT }, 0.8);
  project = correctWord(project, 'm', 'w2', 'lecimy');
  assert.ok(captionClips(project).some((c) => c.text!.text.includes('lecimy') && c.cues!.some((q) => q.text === 'lecimy')));
  project = setSpeaker(project, 'm', 'w5', 1);
  assert.deepEqual(project.transcripts.m.words.map((w) => w.speaker ?? 0), [0, 0, 0, 0, 0, 1, 1]);
  assert.equal(paragraphs(spokenWords(project)).length, 2);
});

test('captions carry word times, break where people breathe and never leave "w" behind', () => {
  const project = talk();
  const next = captionsFromWords(project, spokenWords(project), { ...DEFAULT_TEXT, size: 0.1 }, 0.7);
  const lines = captionClips(next);
  assert.ok(lines.every((c) => !sticksToNext(c.text!.text.split(' ').at(-1)!)), lines.map((c) => c.text!.text).join('|'));
  assert.ok(lines.every((c, i) => i === 0 || c.start >= lines[i - 1].start + lines[i - 1].length - 1e-6));
  // Making them again replaces them instead of adding a second set.
  assert.equal(captionClips(captionsFromWords(next, spokenWords(next), { ...DEFAULT_TEXT, size: 0.1 }, 0.7)).length, lines.length);
  assert.ok(captionRules({ ...DEFAULT_TEXT, words: 'single' }).words < captionRules({ ...DEFAULT_TEXT, size: 0.05 }).words);
});

test('a caption loses the word that was cut and keeps the times of the others', () => {
  const project = captionsFromWords(talk(), spokenWords(talk()), { ...DEFAULT_TEXT, size: 0.05 }, 0.8);
  const next = cutWords(project, spokenWords(project), [1]);
  const [line] = captionClips(next);
  assert.equal(line.text!.text, 'Dzisiaj jedziemy w góry.');
  const heard = spokenWords(next);
  line.cues!.forEach((cue, i) => near(line.start + cue.t, heard[i].at, 0.03));
  // Accents survive when the lines are made again.
  const marked = refreshCaptions({ ...next, clips: next.clips.map((c) => (c.id === line.id ? toggleAccent(c, 1) : c)) });
  assert.equal(captionClips(marked)[0].cues!.find((c) => c.accent)!.text, 'jedziemy');
});

test('splitting a caption shares its words, and new text keeps times when the count is the same', () => {
  const project = captionsFromWords(talk(), spokenWords(talk()), { ...DEFAULT_TEXT, size: 0.05 }, 0.8);
  const [line] = captionClips(project);
  const [a, b] = captionClips(split(project, line.start + 1.8, [line.id]));
  assert.equal(`${a.text!.text} ${b.text!.text}`, line.text!.text);
  near(retext(line, 'Jutro yyy jedziemy w lasy.').cues![4].t, line.cues![4].t);
  assert.equal(retext(line, 'Dwa słowa').cues!.length, 2);
});

test('rows are even and short words move down', () => {
  const text = 'Jedziemy razem w góry i nad morze'.split(' ');
  const rows = breakRows(text, text.map((w) => w.length), 1, 18);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.width <= 18));
  assert.ok(!sticksToNext(text[rows[0].to - 1]));
  assert.deepEqual(breakRows(['Niezapominajka'], [30], 1, 10), [{ from: 0, to: 1, width: 30 }]);
});

test('every caption style is different and can be told from the others', () => {
  assert.ok(CAPTION_STYLE_IDS.length >= 16);
  for (const id of CAPTION_STYLE_IDS) assert.equal(styleOf({ ...CAPTION_STYLES[id], text: 'x' }), id);
});

test('pasted text lands on the loud parts and stays in order', () => {
  // Two seconds of speech, one of silence, two of speech.
  const levels = Float32Array.from({ length: 250 }, (_, i) => (i < 100 || i >= 150 ? 0.2 : 0.0005));
  const made = alignText('Pierwsze zdanie jest tutaj. Drugie zdanie jest tam.', levels, 'pl');
  assert.equal(made.words.length, 8);
  assert.equal(made.timing, 'estimated');
  made.words.forEach((w, i) => assert.ok(w.end > w.start && (!i || w.start >= made.words[i - 1].end - 1e-6)));
  assert.ok(made.words.every((w) => w.end <= 2.01 || w.start >= 2.99), JSON.stringify(made.words.map((w) => [w.text, w.start, w.end])));
  near(made.words[4].start, 3, 0.05);
  assert.equal(transcriptFrom([{ start: 0, end: 2, text: 'Dwa słowa' }], 'pl').words[1].text, 'słowa');
});

test('cuts cross over, plain splits run straight on', () => {
  const project = talk();
  const parted = split(project, 4, ['v']);
  const [left, right] = parted.clips.filter((c) => c.trackId === 'video');
  assert.deepEqual([edgesOf(parted, left).out, edgesOf(parted, right).in], ['join', 'join']);
  assert.equal(gainCurve(left, null, null, edgesOf(parted, left)).at(-1), 1);
  const cut = cutWords(project, spokenWords(project), [1]);
  const [one, two] = cut.clips.filter((c) => c.trackId === 'video').sort((a, b) => a.start - b.start);
  assert.deepEqual([edgesOf(cut, one).out, edgesOf(cut, two).in], ['cross', 'cross']);
  assert.equal(gainCurve(two, null, null, edgesOf(cut, two))[0], 0);
});

test('loudness: a known tone, a target that is met, and peaks under the ceiling', () => {
  const rate = 48000;
  // A 997 Hz sine at -23 dBFS in both channels is -23 LUFS by definition of the scale.
  const tone = (db: number, seconds = 5) => Float32Array.from({ length: rate * seconds }, (_, i) => 10 ** (db / 20) * Math.sin((2 * Math.PI * 997 * i) / rate));
  near(loudnessOf([tone(-23), tone(-23)], rate)!, -23, 0.1);
  const quiet = [tone(-30), tone(-30)];
  level(quiet, rate, -14);
  near(loudnessOf(quiet, rate)!, -14, 0.2);
  const spiky = tone(-30);
  for (let i = 1000; i < spiky.length; i += 24000) spiky[i] = 0.9;
  const both = [spiky, spiky.slice()];
  level(both, rate, -14);
  assert.ok(both[0].every((v) => Math.abs(v) <= 10 ** (-1 / 20) + 1e-6));
  assert.equal(loudnessOf([new Float32Array(rate)], rate), null);
});

test('noise goes down and the voice stays', () => {
  const rate = 16000;
  let seed = 3;
  const hiss = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.04;
  const speaking = (i: number) => Math.floor(i / rate) % 2 === 1;
  const input = Float32Array.from({ length: rate * 6 }, (_, i) => hiss() + (speaking(i) ? 0.3 * Math.sin((2 * Math.PI * 220 * i) / rate) : 0));
  const out = denoise(input, 2);
  const rms = (list: Float32Array, from: number, to: number) => Math.sqrt(list.subarray(from * rate, to * rate).reduce((sum, v) => sum + v * v, 0) / ((to - from) * rate));
  assert.equal(out.length, input.length);
  assert.ok(rms(out, 2.3, 2.7) < rms(input, 2.3, 2.7) * 0.35, `${rms(out, 2.3, 2.7)} ${rms(input, 2.3, 2.7)}`);
  near(rms(out, 3.3, 3.7) / rms(input, 3.3, 3.7), 1, 0.06);
});

test('clips are suggested from whole sentences, without overlaps, with reasons', () => {
  const list: [string, number, number][] = [];
  let at = 0;
  const say = (text: string) => { for (const w of text.split(' ')) { list.push([w, at, at + 0.35]); at += 0.4; } at += 1; };
  say('To jest zwykły wstęp do dzisiejszego odcinka i nic takiego.');
  say('Dlaczego 90 procent osób robi to źle?');
  for (let i = 0; i < 4; i += 1) say('Bo nikt nie powiedział im jednej ważnej rzeczy o tym jak to działa.');
  say('A teraz pogoda na jutro i kilka spraw organizacyjnych na koniec.');
  const project = { ...talk(words(...list)) };
  project.clips[0].length = 60;
  const spoken = spokenWords(project);
  const energy = { step: 0.1, values: new Float32Array(600).fill(0.1) };
  const found = suggestClips(spoken, new Set(), energy, at, { least: 12, most: 25, count: 3 });
  assert.ok(found.length >= 1);
  const best = [...found].sort((a, b) => b.score - a.score)[0];
  assert.ok(best.title.startsWith('Dlaczego') && best.reasons.includes('question') && best.reasons.includes('numbers'));
  found.forEach((f, i) => assert.ok(f.to - f.from >= 12 && f.to - f.from <= 25 && (!i || f.from >= found[i - 1].from)));
  // Titles leave out fillers and words said twice.
  const messy = { ...talk(words(...'yyy czemu czemu to działa tak dobrze w domu?'.split(' ').map((w, i) => [w, i * 0.5, i * 0.5 + 0.4] as [string, number, number]))) };
  assert.equal(suggestClips(spokenWords(messy), new Set([0]), energy, 6, { least: 3, most: 6, count: 1 })[0]?.title, 'Czemu to działa tak dobrze w domu?');
  // Without words the pauses in the sound are used.
  const waves = { step: 0.1, values: Float32Array.from({ length: 600 }, (_, i) => (i % 100 < 85 ? 0.2 : 0)) };
  assert.ok(suggestClips([], new Set(), waves, 60, { least: 8, most: 20, count: 5 }).length >= 2);
});

test('clips end on beats and stay in a row', () => {
  const project = emptyProject();
  project.media = [{ id: 'm', name: 'm', kind: 'video', size: 1, duration: 20, width: 1, height: 1 }];
  project.clips = [0, 2.1, 4.4].map((start, i) => ({ ...newClip('video', 'video', { mediaId: 'm', start, length: [2.1, 2.3, 2][i] }), id: `c${i}` }));
  const beats = Array.from({ length: 20 }, (_, i) => i * 0.5);
  const next = cutToBeats(project, 'video', beats);
  let at = 0;
  for (const clip of next.clips) {
    near(clip.start, at);
    at += clip.length;
    near((at / 0.5) % 1, 0, 1e-6);
  }
});

test('a chosen spot is followed across the picture', () => {
  const draw = (cx: number, cy: number): Grey => {
    const [width, height] = [120, 68];
    return { width, height, data: Float32Array.from({ length: width * height }, (_, i) => { const x = i % width; const y = Math.floor(i / width); const d = Math.hypot(x - cx, y - cy); return d < 6 ? 220 - d * 12 : 60 + ((x * 7 + y * 13) % 11); }) };
  };
  const tracker = new Tracker(draw(30, 30), 30 / 119, 30 / 67);
  let last = { x: 0, y: 0, weight: 0, t: 0 };
  for (let i = 1; i <= 20; i += 1) last = tracker.next(draw(30 + i * 3, 30 + i), i * 0.2);
  near(last.x * 119, 90, 2);
  near(last.y * 67, 50, 2);
  assert.ok(last.weight > 0.6);
});

test('split layouts show two parts of one recording and can be undone', () => {
  const crop = cropAround({ width: 1920, height: 1080 }, 9 / 8, 0.25, 0.5);
  near(((1 - crop.l - crop.r) * 1920) / ((1 - crop.t - crop.b) * 1080), 9 / 8, 1e-6);
  const project = talk();
  const two = applyLayout(project, ['v'], 'two', { width: 1080, height: 1920 }, { a: 0.25, b: 0.75 });
  const copy = two.clips.find((c) => c.layout === 'v')!;
  assert.equal(copy.volume, 0);
  assert.equal(two.tracks.find((t) => t.id === copy.trackId)!.kind, 'overlay');
  assert.ok(copy.crop.l > two.clips.find((c) => c.id === 'v')!.crop.l);
  assert.equal(spokenWords(two).length, 7);
  assert.equal(applyLayout(two, ['v'], 'screen', { width: 1080, height: 1920 }, { a: 0.85, b: 0.8 }).clips.length, two.clips.length);
  const back = clearLayout(two, ['v']);
  assert.equal(back.clips.length, project.clips.length);
  assert.equal(back.clips.find((c) => c.id === 'v')!.fit, 'cover');
});

test('the model list is read strictly', () => {
  const good = { version: 1, runtime: { entry: 'runtime/t.js', files: [{ path: 'runtime/t.js', bytes: 10 }] }, models: [{ id: 'w', job: 'speech', folder: 'w', name: 'W', licence: 'MIT', files: [{ path: 'a.onnx', bytes: 90 }] }] };
  const manifest = readManifest(good)!;
  assert.equal(sizeOf(filesOf(manifest, modelFor(manifest, 'speech')!)), 100);
  assert.equal(modelFor(manifest, 'person'), null);
  for (const bad of [null, {}, { ...good, version: 2 }, { ...good, models: [] }, { ...good, runtime: { entry: '../x.js', files: [] } }, { ...good, models: [{ ...good.models[0], files: [{ path: 'https://x', bytes: 1 }] }] }]) assert.equal(readManifest(bad), null);
});

test('long sound is parted in quiet places and heard words are tidied', () => {
  const levels = Float32Array.from({ length: 100 * 50 }, (_, i) => (i % 500 < 20 ? 0 : 0.2));
  const parts = stretchesOf(levels, 0.02);
  assert.ok(parts.every((p) => p.to - p.from <= 28.001));
  parts.slice(0, -1).forEach((p) => assert.ok(((p.to / 0.02) % 500) < 21));
  near(parts.at(-1)!.to, 100, 1e-6);
  const tidy = tidyHeard([{ text: ' Raz', start: 0, end: 0.4 }, { text: '[muzyka]', start: 0.4, end: 1 }, { text: 'dwa', start: 0.3, end: 9 }, ...Array.from({ length: 9 }, () => ({ text: 'la', start: 3, end: 3.1 }))], 0, 10);
  assert.deepEqual(tidy.slice(0, 2).map((w) => [w.text, w.start]), [['Raz', 0], ['dwa', 0.4]]);
  assert.equal(tidy.filter((w) => w.text === 'la').length, 4);
});

test('a project file keeps the transcript and drops a damaged one', async () => {
  const project = captionsFromWords(talk(), spokenWords(talk()), { ...DEFAULT_TEXT }, 0.8);
  const open = async (p: Project) => (await unpackProject(packProject(p, new Map([['m', new Blob(['x'])]])))).project;
  const next = await open(project);
  assert.equal(spokenWords(next).length, 7);
  assert.equal(captionClips(next)[0].cues![0].text, 'Dzisiaj');
  const broken = { ...project, transcripts: { m: { ...project.transcripts.m, words: [{ id: 1 }] } } } as unknown as Project;
  assert.deepEqual((await open(broken)).transcripts, {});
});

test('cuts leave no holes: scraps too short to be a clip go with the cut', () => {
  const next = cutRanges(talk(), [{ from: 0.04, to: 1 }, { from: 4, to: 5 }, { from: 5.05, to: 6 }, { from: 9, to: 9.95 }]);
  const row = next.clips.filter((c) => c.trackId === 'video').sort((a, b) => a.start - b.start);
  let at = 0;
  for (const clip of row) {
    near(clip.start, at);
    at += clip.length;
  }
  near(at, 6);
});

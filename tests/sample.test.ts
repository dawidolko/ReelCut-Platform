/* The sample project is a real recording: its words, its marks, its files and its credits have to stay true. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { CREDITS, SOURCES } from '../src/content/credits.ts';
import { standUp } from '../src/lib/layouts.ts';
import { clipBox } from '../src/lib/motion.ts';
import { frameSize } from '../src/lib/project.ts';
import { totalLength } from '../src/lib/timeline.ts';
import { cutsIn, cutWords, findMarks, longPauses, restoreCut, spokenWords } from '../src/lib/transcript.ts';

registerHooks({ resolve: (name, context, next) => next(name.startsWith('@/') ? new URL(`../src/${name.slice(2)}.ts`, import.meta.url).href : name, context) });
const { FILM, OPENS_AT, SCENES, TALK, sampleMedia, sampleProject } = await import('../src/editor/engine/sample.ts');
const { TITLE_AT, TRAILER_LENGTH, trailerProject } = await import('../src/editor/engine/trailer.ts');

const near = (a: number, b: number, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('the transcript is in order and inside the recording', () => {
  assert.equal(TALK.words.length, 90);
  TALK.words.forEach((word, i) => {
    assert.ok(word.end > word.start, word.text);
    assert.ok(i === 0 || word.start >= TALK.words[i - 1].end - 0.001, word.text);
  });
  assert.ok(TALK.words.at(-1)!.end < 29.9);
});

test('what is marked is really in the recording', () => {
  const words = spokenWords(sampleProject('en'));
  assert.equal(words.length, TALK.words.length);
  const marked = [...findMarks(words, 'en')].map(([i, kind]) => `${words[i].text} ${kind}`);
  assert.deepEqual(marked, ['really repeat', 'sort phrase', 'of phrase']);
  assert.equal(longPauses(words).length, 1);
});

test('cutting a word shortens the film, the voice and the captions, and it can come back', () => {
  for (const short of [true, false]) {
    const project = sampleProject('pl', 'wide', short);
    const words = spokenWords(project);
    const i = words.findIndex((w) => w.text === 'cosmic');
    const cut = cutWords(project, words, [i]);
    assert.ok(!spokenWords(cut).some((w) => w.text === 'cosmic'));
    assert.ok(!cut.clips.some((c) => c.text?.text.includes('cosmic')), 'the captions follow');
    if (short) assert.ok(totalLength(cut) < totalLength(project) - 0.3);
    const back = restoreCut(cut, cutsIn(cut)[0]);
    assert.equal(spokenWords(back).length, words.length);
    near(totalLength(back), totalLength(project));
  }
});

test('upright, the text is in the middle and the presenter stands on the lower edge', () => {
  const project = standUp(sampleProject('en'));
  assert.equal(project.format.aspect, 'vertical');
  assert.ok(project.clips.filter((c) => c.kind === 'text').every((c) => c.x === 0.5));
  const presenter = project.clips.find((c) => c.mediaId === 'sample-presenter')!;
  const frame = frameSize(project);
  const box = clipBox(presenter, 0, frame, project.media.find((m) => m.id === 'sample-presenter')!);
  near(box.y + box.height / 2, frame.height, 1);
});

test('the presenter stands only on the plain ground, also after the film is tidied and turned', () => {
  for (const aspect of ['wide', 'vertical'] as const) {
    const whole = sampleProject('en', aspect);
    const words = spokenWords(whole);
    for (const project of [whole, standUp(whole), cutWords(whole, words, [2, 3, 40])]) {
      const presenter = project.clips.find((c) => c.mediaId === 'sample-presenter')!;
      const under = project.clips.filter((c) => c !== presenter && (c.kind === 'video' || c.kind === 'image') && c.start < presenter.start + presenter.length - 0.001 && c.start + c.length > presenter.start + 0.001);
      assert.deepEqual(under.map((c) => c.mediaId), ['sample-ground']);
      near(under[0].start, presenter.start, 0.001);
      near(under[0].length, presenter.length, 0.001);
    }
  }
});

test('the sample opens before anything moves on the picture, on the first words', () => {
  assert.ok(OPENS_AT > 0.3 && OPENS_AT < TALK.words[2].end);
});

test('every recording has its files and a complete credit in both languages', () => {
  const files = [...[...SCENES, ...FILM].flatMap((id) => [`${id}.mp4`, `${id}.webm`, `${id}.webp`]), 'music.mp3', 'score.mp3', 'ground.webp', 'film.webp', 'film-m.webp'];
  assert.deepEqual(readdirSync('public/sample').sort(), files.sort());
  const size = (id: string) => statSync(`public/sample/${id}`).size;
  for (const type of ['mp4', 'webm']) assert.ok(['talk', 'stars', 'suits', 'lift'].reduce((sum, id) => sum + size(`${id}.${type}`), 0) < 4_000_000, type);
  for (const type of ['mp4', 'webm']) assert.ok(FILM.reduce((sum, id) => sum + size(`${id}.${type}`), 0) < 9_000_000, type);
  for (const id of [...SCENES, ...FILM, 'music', 'score']) assert.ok(SOURCES.some((s) => s.files.split(', ').includes(id)), id);
  for (const source of SOURCES) {
    // Either nobody has to be named, or the page names them and links to the terms.
    if (/^CC BY/.test(source.licence)) assert.match(source.terms ?? '', /^https:\/\/creativecommons\.org\/licenses\/by\//);
    else assert.match(source.licence, /^Public domain/);
    for (const part of [source.shows, source.changes]) assert.ok(part.en && part.pl, source.title);
  }
  for (const { meta } of Object.values(CREDITS)) {
    assert.ok(meta.title.length < 60, `${meta.title.length}: ${meta.title}`);
    assert.ok(meta.description.length < 155, `${meta.description.length}: ${meta.description}`);
  }
  assert.ok(!JSON.stringify([SOURCES, CREDITS]).includes('—'));
  assert.ok(existsSync('src/app/(en)/credits/page.tsx') && existsSync('src/app/(pl)/pl/zrodla/page.tsx'));
});

test('the trailer is cut on the beat, without holes, inside its shots, and carries no sound of the film', () => {
  for (const aspect of ['wide', 'square', 'vertical'] as const) {
    const project = trailerProject('pl', aspect);
    const shots = project.clips.filter((c) => c.trackId === 'video');
    assert.deepEqual(shots.map((c) => c.mediaId), FILM.map((id) => `sample-${id}`));
    let end = 0;
    for (const shot of shots) {
      near(shot.start, end, 0.001);
      assert.equal((shot.start * 2) % 1, 0, shot.id);
      assert.equal(shot.volume, 0, shot.id);
      assert.ok(shot.from + shot.length <= sampleMedia(shot.mediaId!.slice(7), 'pl').duration + 0.001, shot.id);
      end = shot.start + shot.length;
      // The frame is never wider than the picture in it.
      const frame = frameSize(project);
      const box = clipBox(shot, 0, frame, project.media.find((m) => m.id === shot.mediaId)!);
      assert.ok(box.x - box.width / 2 <= 1 && box.x + box.width / 2 >= frame.width - 1, `${aspect} ${shot.id}`);
    }
    near(end, TITLE_AT, 0.001);
    near(totalLength(project), TRAILER_LENGTH, 0.001);
    const titles = project.clips.filter((c) => c.kind === 'text');
    assert.equal(new Set(titles.map((c) => c.trackId)).size, titles.length, 'both lines are seen at once');
    assert.ok(titles.every((c) => project.tracks.some((t) => t.id === c.trackId)));
  }
});

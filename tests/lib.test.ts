/* The framework-free logic of the editor. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packProject, unpackProject } from '../src/lib/archive.ts';
import { beats, peaks, stretch } from '../src/lib/audio.ts';
import { addCaptions, linesFromText, parseSubtitles, toCaptions, toSrt, toVtt, wordTimes } from '../src/lib/captions.ts';
import { bitrateFor, estimate, pickCodec } from '../src/lib/codecs.ts';
import { followKeys, motionCentre, smoothPath } from '../src/lib/follow.ts';
import { mixGrade, needsShader, wheelRgb } from '../src/lib/grade.ts';
import { push, redo, start, undo } from '../src/lib/history.ts';
import { openSaved } from '../src/lib/migrate.ts';
import { alignBox, clipBox, holdOf, insideBox, removeKey, setKey, setValue, sourceAt, sourceSpan, valueAt } from '../src/lib/motion.ts';
import { DEFAULT_TEXT, emptyProject, frameCode, NEUTRAL, newClip, outputSize, timecode, type Clip, type Project } from '../src/lib/project.ts';
import { cutRanges, detectSilence, envelope, silenceIn } from '../src/lib/silence.ts';
import { duckCurve, gainCurve, speechCurve } from '../src/lib/sound.ts';
import { addClip, closeGaps, endOf, freeStart, moveClips, paste, removeTime, rippleDelete, setSpeed, snap, split, stepClip, totalLength, trim } from '../src/lib/timeline.ts';
import { wavBytes } from '../src/lib/wav.ts';

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

function sample(...lengths: number[]): Project {
  const project = emptyProject('Test');
  project.media = [{ id: 'm', name: 'm.mp4', kind: 'video', size: 1, duration: 20, width: 1920, height: 1080 }];
  let at = 0;
  for (const [i, length] of lengths.entries()) {
    project.clips.push({ ...newClip('video', 'video', { mediaId: 'm', start: at, length, from: 5 }), id: `c${i}` });
    at += length;
  }
  return project;
}
const get = (project: Project, id: string) => project.clips.find((c) => c.id === id)!;

test('clocks', () => {
  assert.equal(timecode(59.96), '1:00.0');
  assert.equal(frameCode(61.5, 30), '01:01:15');
  assert.equal(frameCode(0.9999, 25), '00:01:00');
});

test('split keeps the picture continuous, also inside a speed ramp', () => {
  const project = sample(4);
  project.clips[0] = { ...project.clips[0], speed: 1, speedEnd: 3 };
  const next = split(project, 1.5);
  const [left, right] = next.clips;
  near(sourceAt(left, left.length), right.from);
  near(left.speedEnd, right.speed);
  near(sourceSpan(left) + sourceSpan(right), sourceSpan(project.clips[0]));
  assert.equal(split(project, 4.01), project);
});

test('trim stops at neighbours and at the ends of the source', () => {
  const project = sample(4, 4);
  near(get(trim(project, 'c0', 'end', 9), 'c0').length, 4);
  near(get(trim(project, 'c1', 'end', 99), 'c1').length, 15);
  near(get(trim(project, 'c1', 'start', 5), 'c1').from, 6);
  const alone = sample(4);
  alone.clips[0].start = 10;
  const pulled = get(trim(alone, 'c0', 'start', 0), 'c0');
  near(pulled.start, 5);
  near(pulled.from, 0);
});

test('moving finds room, changes track only where the kind fits, and respects locks', () => {
  const project = sample(3, 3, 3);
  near(freeStart(project.clips.slice(0, 2), 1, 3), 6);
  assert.equal(get(moveClips(project, ['c0'], 0, 'overlay'), 'c0').trackId, 'overlay');
  assert.equal(get(moveClips(project, ['c0'], 0, 'music'), 'c0').trackId, 'video');
  assert.equal(moveClips(project, ['c0', 'c1'], 2), project);
  project.tracks[0].locked = true;
  assert.equal(moveClips(project, ['c0'], 5), project);
  assert.equal(rippleDelete(project, ['c0']).clips.length, 3);
});

test('ripple, order, gaps and speed keep the row tidy', () => {
  const project = sample(2, 3, 4);
  near(get(rippleDelete(project, ['c0']), 'c2').start, 3);
  const swapped = stepClip(project, 'c0', 1);
  near(get(swapped, 'c1').start, 0);
  near(get(swapped, 'c0').start, 3);
  const faster = setSpeed(project, 'c1', 2, 2);
  near(get(faster, 'c1').length, 1.5);
  near(get(faster, 'c2').start, 3.5);
  project.clips[2].start = 9;
  near(get(closeGaps(project, 'video'), 'c2').start, 5);
});

test('taking time out cuts every given track and shifts the rest', () => {
  const project = sample(10);
  project.clips.push({ ...newClip('text', 'text', { start: 6, length: 2, text: DEFAULT_TEXT }), id: 't' });
  project.markers = [{ id: 'a', t: 5, color: '#fff' }, { id: 'b', t: 8, color: '#fff' }];
  const next = removeTime(project, 4, 7, ['video', 'text']);
  near(totalLength(next), 7);
  const video = next.clips.filter((c) => c.trackId === 'video');
  assert.equal(video.length, 2);
  near(video[1].start, 4);
  near(video[1].from, 12);
  near(get(next, 't').start, 4);
  near(get(next, 't').length, 1);
  assert.deepEqual(next.markers.map((m) => m.t), [5]);
});

test('paste makes room on another track, and adding does the same', () => {
  const project = sample(4);
  const pasted = paste(project, project.clips, 1);
  assert.equal(pasted.project.clips.length, 2);
  assert.notEqual(pasted.project.clips[1].trackId, 'video');
  const twice = addClip(addClip(project, newClip('', 'text', { start: 0 }), 'text'), newClip('', 'text', { start: 1 }), 'text');
  assert.equal(twice.tracks.filter((t) => t.kind === 'text').length, 2);
});

test('snapping takes the closest edge within reach', () => {
  assert.deepEqual(snap([1.02, 5], [1, 4.99], 0.05), { by: -0.009999999999999787, at: 4.99 });
  assert.deepEqual(snap([2], [1, 3], 0.05), { by: 0, at: null });
});

test('keyframes ease, are edited at the playhead and leave their value behind', () => {
  let clip: Clip = newClip('video', 'video', { x: 0.2 });
  assert.equal(setValue(clip, 'x', 0.4, 1).x, 0.4);
  clip = setKey(setKey(clip, 'x', 0, 0, 'linear'), 'x', 2, 1);
  near(valueAt(clip, 'x', 1), 0.5);
  clip = setValue(clip, 'x', 0.9, 1);
  assert.equal(clip.keys.x!.length, 3);
  near(removeKey(removeKey(removeKey(clip, 'x', 0), 'x', 1), 'x', 2).x, 1);
});

test('boxes: fill, whole, hit test and alignment', () => {
  const frame = { width: 1080, height: 1920 };
  const clip = newClip('video', 'video');
  near(clipBox(clip, 0, frame, { width: 1920, height: 1080 }).height, 1920);
  near(clipBox({ ...clip, fit: 'contain' }, 0, frame, { width: 1920, height: 1080 }).width, 1080);
  const box = { x: 100, y: 100, width: 100, height: 20, rotation: 90 };
  assert.ok(insideBox(box, 100, 140) && !insideBox(box, 140, 100));
  const pull = alignBox({ x: 536, y: 300, width: 100, height: 100, rotation: 0 }, frame, 8);
  assert.deepEqual([pull.dx, pull.lineX, pull.lineY], [4, 540, null]);
  assert.deepEqual(outputSize({ aspect: 'vertical', resolution: 1080, fps: 30, background: '#000000' }, 1920, 1080), { width: 1080, height: 1920 });
});

test('silence: found with a margin, cut from the timeline, music ends with the picture', () => {
  const rate = 8000;
  const samples = Float32Array.from({ length: rate * 6 }, (_, i) => (i > rate * 2 && i < rate * 4 ? 0 : Math.sin(i) * 0.5));
  const levels = envelope(samples, rate);
  const settings = { threshold: -38, minSilence: 0.5, padding: 0.1 };
  near(detectSilence(levels, settings)[0].from, 2.1, 0.03);
  const project = sample(6);
  project.clips[0].from = 0;
  project.clips.push(newClip('music', 'audio', { mediaId: 'm', start: 0, length: 6 }));
  const ranges = silenceIn(project.clips[0], levels, settings);
  const next = cutRanges(project, ranges);
  near(totalLength(next), 4.2, 0.05);
  assert.equal(next.clips.filter((c) => c.trackId === 'music').length, 1);
});

test('sound: fades, gate and ducking', () => {
  const clip = newClip('music', 'audio', { length: 4, fadeIn: 1, fadeOut: 1, volume: 0.5 });
  const curve = gainCurve(clip, null, null);
  near(curve[0], 0);
  near(curve[25], 0.25, 0.01);
  near(curve[100], 0.5, 0.001);
  const quiet = new Float32Array(300).fill(0.001);
  near(Math.max(...gainCurve({ ...clip, gate: -30 }, quiet, null).slice(20)), 0, 0.001);
  const project = sample(4);
  project.clips[0].from = 0;
  const loud = new Float32Array(1000).fill(0.2);
  const duck = duckCurve(speechCurve(project, new Map([['m', loud]]), 6), 20);
  near(duck[100], 0.1, 0.01);
  assert.ok(duck[duck.length - 1] > 0.9);
  assert.equal(speechCurve({ ...project, tracks: project.tracks.map((t) => ({ ...t, muted: true })) }, new Map([['m', loud]]), 6)[50], 0);
});

test('stretch changes the length, also along a ramp', () => {
  const input = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 10));
  assert.equal(stretch(input, 2, 16000).length, 8000);
  assert.equal(stretch(input, 1, 16000, 3).length, 8000);
  assert.equal(stretch(input, 1, 16000), input);
  assert.equal(peaks(input, 16000, 0, 1, 10).length, 10);
});

test('beats are found on a click track', () => {
  const clicks = Float32Array.from({ length: 8000 * 4 }, (_, i) => (i % 4000 < 80 ? 0.9 : 0));
  assert.ok(Math.abs(beats(clicks, 8000).length - 7) <= 1);
});

test('subtitles survive a round trip and text becomes timed lines', () => {
  const lines = [{ start: 1, end: 2.5, text: 'Zażółć gęślą' }, { start: 3, end: 4, text: 'jaźń' }];
  assert.deepEqual(parseSubtitles(toSrt(lines)), lines);
  assert.deepEqual(parseSubtitles(toVtt(lines)), lines);
  const project = addCaptions(emptyProject(), lines, DEFAULT_TEXT, 0.8);
  assert.deepEqual(toCaptions(project), lines);
  const made = linesFromText('One short sentence. Then a much longer one that has to be broken into two lines.', 2);
  assert.ok(made.length >= 3 && made.every((l) => l.text.length <= 32));
  near(made[0].start, 2);
  near(wordTimes(lines[0]).at(-1)!.end, 2.5);
});

test('looks mix by strength and flat clips skip the shader', () => {
  near(mixGrade(NEUTRAL, 'mono', 0.5).saturation, -0.5);
  const clip = newClip('video', 'video');
  assert.equal(needsShader(clip), false);
  assert.equal(needsShader({ ...clip, look: 'film' }), true);
  near(wheelRgb({ x: 0.4, y: 0.2, level: 0 }).reduce((a, b) => a + b), 0, 0.25);
});

test('following: movement is located, smoothed and kept inside the picture', () => {
  const [before, after] = [new Uint8ClampedArray(400), new Uint8ClampedArray(400)];
  after[10 * 20 + 15] = 255;
  const seen = motionCentre(before, after, 20, 20);
  near(seen.x, 0.775);
  assert.equal(motionCentre(before, before, 20, 20).weight, 0);
  const path = [0, 1, 2, 3].map((t) => ({ t, x: 0.9, y: 0.5, weight: 1 }));
  near(smoothPath(path)[1].x, 0.9, 0.001);
  const keys = followKeys(path, 'x', 1.5);
  assert.ok(keys.every((k) => k.v >= 0.25 && k.v <= 0.75));
  assert.equal(followKeys(path, 'x', 1)[0].v, 0.5);
});

test('a project file opens as an independent copy and damaged ones are refused', async () => {
  const project = sample(4);
  const files = new Map([['m', new Blob(['video'], { type: 'video/mp4' })]]);
  const blob = packProject(project, files);
  const opened = await unpackProject(blob);
  assert.notEqual(opened.project.id, project.id);
  const id = opened.project.media[0].id;
  assert.notEqual(id, 'm');
  assert.equal(opened.project.clips[0].mediaId, id);
  assert.equal(await opened.files.get(id)!.text(), 'video');
  await assert.rejects(unpackProject(new Blob(['nonsense nonsense'])));
  await assert.rejects(unpackProject(blob.slice(0, blob.size - 3)));
  const bad = packProject({ ...project, clips: [{ ...project.clips[0], length: Number.NaN }] }, files);
  await assert.rejects(unpackProject(bad));
});

test('projects of the first editor open on tracks', () => {
  const next = openSaved({
    version: 2, media: sample(1).media, pieces: [{ mediaId: 'm', from: 2, to: 6, enabled: true, speed: 2, transition: 'crossfade', keys: [] }], captions: [{ start: 0, end: 1, text: 'Hi' }], look: { y: 0.7, size: 0.08, accent: '#ffb224' },
    music: { mediaId: 'm', volume: 0.5, fadeIn: 1, fadeOut: 1, offset: 0 }, adjust: { brightness: 1, contrast: 1, saturation: 1, volume: 1, muted: false }, format: { aspect: 'vertical', resolution: 720, fps: 30 },
  });
  assert.equal(next.clips.length, 3);
  near(endOf(next.clips[0]), 2);
  assert.equal(next.clips[0].transition.kind, 'dissolve');
  assert.equal(next.format.aspect, 'vertical');
});

test('history merges a drag into one step', () => {
  let h = start(0);
  h = push(h, 1, 'drag', 1000);
  h = push(h, 2, 'drag', 1200);
  h = push(h, 3, '', 5000);
  assert.equal(undo(undo(h)).present, 0);
  assert.equal(redo(undo(h)).present, 3);
});

test('codecs, bitrate and size', async () => {
  assert.equal(await pickCodec(['a', 'b'], async (c) => (c === 'a' ? Promise.reject(new Error('no')) : true)), 'b');
  const limited = bitrateFor(1920, 1080, 30, 'high', 60, 16);
  assert.ok(estimate(limited, 60) < 16 * 1024 * 1024);
  assert.ok(bitrateFor(1920, 1080, 30, 'balanced', 60, 0, 0.55) < bitrateFor(1920, 1080, 30, 'balanced', 60));
});

test('WAV headers match', () => {
  const wav = new DataView(wavBytes([new Float32Array(10), new Float32Array(10)], 48000));
  assert.equal(wav.getUint16(22, true), 2);
  assert.equal(wav.byteLength, 44 + 40);
});

test('the frame of a clip and its handles stay inside the picture', () => {
  const frame = { width: 400, height: 200 };
  const big = holdOf({ x: 200, y: 100, width: 812, height: 406, rotation: 0 }, frame);
  assert.deepEqual([big.x, big.y, big.width, big.height], [0, 0, 400, 200]);
  assert.deepEqual(big.grips.map(({ x, y }) => [x, y]), [[0, 0], [400, 0], [0, 200], [400, 200]]);
  assert.deepEqual(big.spin, { x: 200, y: 24 });

  const small = holdOf({ x: 200, y: 100, width: 100, height: 50, rotation: 0 }, frame);
  assert.deepEqual([small.x, small.y, small.width, small.height], [150, 75, 100, 50]);
  assert.deepEqual(small.spin, { x: 200, y: 51 });

  const aside = holdOf({ x: 0, y: 100, width: 200, height: 100, rotation: 0 }, frame);
  assert.deepEqual([aside.x, aside.width], [0, 100]);

  for (const rotation of [0, 30, 90, 180, -135]) {
    const hold = holdOf({ x: 350, y: 20, width: 900, height: 500, rotation }, frame);
    for (const { x, y } of [...hold.grips, hold.spin]) assert.ok(x >= 0 && x <= 400 && y >= -24 && y <= 224, `${rotation}: ${x}, ${y}`);
  }
});

/* Checking a recording: scenes, light, speech, and the voice presets. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, mixGrade, needsShader } from '../src/lib/grade.ts';
import { complete, emptyProject, NEUTRAL, newClip, type Project } from '../src/lib/project.ts';
import { autoGrade, difference, findingsOf, FRAME, frameOf, onTimeline, sceneCuts, soundOf, splitSource, voiceLimit, voiceSpans } from '../src/lib/recording.ts';
import { cutRanges, envelope } from '../src/lib/silence.ts';
import { totalLength } from '../src/lib/timeline.ts';
import { isPlain, PLAIN, repitch, roomSound, shapeOf, VOICE_IDS, voiceOf } from '../src/lib/voice.ts';

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const RATE = 8000;

function picture(paint: (x: number, y: number) => [number, number, number], t = 0) {
  const data = new Uint8ClampedArray(FRAME.width * FRAME.height * 4);
  for (let y = 0; y < FRAME.height; y += 1) for (let x = 0; x < FRAME.width; x += 1) data.set([...paint(x, y), 255], (y * FRAME.width + x) * 4);
  return frameOf(data, t);
}
const ramp = (low: number, high: number, tone = [1, 1, 1]) => picture((x) => tone.map((v) => (low + ((high - low) * x) / FRAME.width) * v) as [number, number, number]);

function speech(...parts: [seconds: number, level: number][]) {
  const total = parts.reduce((sum, [s]) => sum + s, 0);
  const out = new Float32Array(Math.round(total * RATE));
  let at = 0;
  for (const [seconds, level] of parts) for (let i = Math.round(seconds * RATE); i > 0; i -= 1, at += 1) out[at] = Math.sin(at * 0.35) * level;
  return out;
}

function filmed(): Project {
  const project = emptyProject('Test');
  project.media = [{ id: 'm', name: 'm.mp4', kind: 'video', size: 1, duration: 20, width: 1920, height: 1080 }];
  project.clips = [newClip('video', 'video', { mediaId: 'm', start: 2, length: 10, from: 5 })];
  return project;
}

test('a new scene is found, a slow pan and a small movement are not', () => {
  const wall = (t: number) => picture((x) => [90 + ((x + t * 4) % 64), 80, 70], t);
  const sea = (t: number) => picture((_, y) => [10, 60 + y * 2, 170], t);
  const frames = [0, 1, 2, 3, 4].map(wall).concat([5, 6, 7, 8].map(sea));
  assert.deepEqual(sceneCuts(frames), [5]);
  assert.deepEqual(sceneCuts(frames.slice(0, 5), 1), []);
  assert.equal(difference(frames[0], frames[0]), 0);
  assert.ok(difference(frames[4], frames[5]) > 0.6);
});

test('correction opens a dark picture, calms a bright one and leaves a good one alone', () => {
  const dark = autoGrade([ramp(0, 90)]);
  assert.ok(dark.exposure > 0.2 && dark.exposure < 0.7, String(dark.exposure));
  assert.ok(autoGrade([ramp(170, 255)]).exposure < -0.1);
  const good = autoGrade([ramp(2, 252)]);
  assert.ok(Math.abs(good.exposure) < 0.12 && good.contrast < 0.05 && good.temperature === 0);
  assert.deepEqual(autoGrade([picture(() => [0, 0, 0])]), NEUTRAL);
  assert.deepEqual(autoGrade([]), NEUTRAL);
});

test('a colour cast is pulled back towards grey, never past it', () => {
  const warm = autoGrade([ramp(0, 230, [1, 0.9, 0.72])]);
  assert.ok(warm.temperature < -0.13);
  const [red, blue] = [1 + warm.temperature * 0.24, 0.72 * (1 - warm.temperature * 0.24)];
  assert.ok(red > blue && red - blue < 0.28);
  assert.ok(autoGrade([ramp(0, 230, [0.8, 1, 0.8])]).tint > 0.13);
});

test('speech is parted from the background by the recording itself', () => {
  const samples = speech([1, 0.004], [2, 0.3], [1.5, 0.004], [3, 0.25], [1, 0.004]);
  const levels = envelope(samples, RATE);
  const limit = voiceLimit(levels);
  assert.ok(limit > -48 && limit < -14, String(limit));
  const spans = voiceSpans(levels);
  assert.equal(spans.length, 2);
  near(spans[0].from, 0.88, 0.05);
  near(spans[0].to, 3.12, 0.05);
  near(spans[1].to - spans[1].from, 3.24, 0.06);
  assert.deepEqual(voiceSpans(new Float32Array(0)), []);
});

test('the report names what is wrong and only that', () => {
  const say = (samples: Float32Array, frames = [ramp(2, 252)], size = { width: 1920, height: 1080 }) => {
    const found = findingsOf(soundOf([samples], RATE, envelope(samples, RATE)), frames, size);
    return Object.fromEntries(found.map((f) => [f.id, f.says]));
  };
  const quiet = say(speech([2, 0.0005], [4, 0.02]));
  assert.equal(quiet.loud, 'quiet');
  assert.equal(quiet.clipped, 'no');
  const noisy = say(speech([2, 0.03], [4, 0.2]));
  assert.equal(noisy.noise, 'strong');
  const crushed = say(speech([1, 0.001], [3, 3]).map((v) => Math.max(-1, Math.min(1, v))), [ramp(0, 70)], { width: 640, height: 360 });
  assert.deepEqual([crushed.clipped, crushed.loud, crushed.light, crushed.size], ['yes', 'hot', 'dark', 'small']);
  assert.equal(findingsOf(null, [], { width: 0, height: 0 }).length, 0);
});

test('a recording is split and cut by its own clock', () => {
  const project = filmed();
  const divided = splitSource(project, 'm', [1, 8, 11.5, 14.98, 19]);
  assert.deepEqual(divided.clips.map((c) => [c.start, c.from]).sort((a, b) => a[0] - b[0]), [[2, 5], [5, 8], [8.5, 11.5]]);
  near(totalLength(divided), 12);
  assert.deepEqual(onTimeline(divided, 'm', [{ from: 0, to: 6 }]), [{ from: 2, to: 3 }]);
  const kept = cutRanges(divided, onTimeline(divided, 'm', [{ from: 8, to: 11.5 }]));
  near(totalLength(kept), 8.5);
  assert.equal(splitSource(project, 'other', [8]), project);
  const fast = { ...project, clips: [{ ...project.clips[0], speed: 2, speedEnd: 2, length: 5 }] };
  near(splitSource(fast, 'm', [9]).clips[0].length, 2);
});

test('voice presets stay inside the sliders and change something', () => {
  assert.ok(isPlain(null) && isPlain({ ...PLAIN }));
  for (const id of VOICE_IDS) {
    const voice = voiceOf(id);
    assert.ok(!isPlain(voice), id);
    for (const name of ['low', 'mid', 'high'] as const) assert.ok(Math.abs(voice[name]) <= 12);
    for (const name of ['press', 'soft', 'room', 'echo'] as const) assert.ok(voice[name] >= 0 && voice[name] <= 1);
    const shape = shapeOf(voice);
    assert.ok(shape.feedback < 0.7 && shape.ratio >= 1 && shape.ratio <= 20 && shape.bottom < shape.top);
  }
});

test('pitch moves by the factor and the room dies away', () => {
  const tone = Float32Array.from({ length: 4000 }, (_, i) => Math.sin(i * 0.05));
  const higher = repitch(tone, 2, 2000);
  const crossings = (wave: Float32Array) => wave.reduce((n, v, i) => n + (i > 0 && wave[i - 1] < 0 && v >= 0 ? 1 : 0), 0);
  near(crossings(higher) / 2000, (2 * crossings(tone)) / 4000, 0.001);
  const [left, right] = roomSound(RATE);
  const power = (wave: Float32Array) => wave.reduce((sum, v) => sum + v * v, 0);
  assert.ok(power(left.subarray(0, 2000)) > 50 * power(left.subarray(-2000)));
  assert.notEqual(left[500], right[500]);
});

test('every look changes the picture and old projects get the new values', () => {
  for (const look of Object.keys(LOOKS)) assert.equal(needsShader({ ...newClip('video', 'video'), look }), look !== 'none', look);
  near(mixGrade(NEUTRAL, 'dream', 0.5).glow, 0.3);
  const old = filmed();
  const { exposure, contrast } = NEUTRAL;
  const saved = { ...old, clips: old.clips.map((clip) => ({ ...clip, grade: { exposure, contrast } as typeof NEUTRAL, voice: undefined as never })) };
  assert.equal(complete(saved).clips[0].grade.grain, 0);
});

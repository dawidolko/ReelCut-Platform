/* Unit tests for the editing logic: node --test, no framework. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyProject, newPiece, timecode, type Media, type Piece, DEFAULT_ADJUST } from '../src/lib/project.ts';
import { frameAt, layout, movePiece, snap, snapCutsToBeats, splitAt, totalLength, trimPiece } from '../src/lib/timeline.ts';
import { bitrateFor, pickCodec, VIDEO_CODECS } from '../src/lib/codecs.ts';
import { beatLoop, wavBytes } from '../src/lib/wav.ts';
import { cutRanges, detectSilence, envelope } from '../src/lib/silence.ts';
import { parseSubtitles, remapCaptions, toSrt, toVtt, wordTimes } from '../src/lib/captions.ts';
import { framingAt, outputSize, setKey, sourceRect } from '../src/lib/crop.ts';
import { push, redo, start, undo } from '../src/lib/history.ts';
import { beats, mixDown, musicGain, stretch } from '../src/lib/audio.ts';

const media: Media = { id: 'm', name: 'a.mp4', kind: 'video', size: 1, duration: 10, width: 1920, height: 1080 };
const piece = (from: number, to: number, extra: Partial<Piece> = {}): Piece => ({ ...newPiece(media), from, to, ...extra });

test('timecode rounds to tenths and carries minutes', () => {
  assert.equal(timecode(59.96), '1:00.0');
  assert.equal(timecode(-1), '0:00.0');
});

test('layout applies speed, skips disabled pieces and overlaps crossfades', () => {
  const segments = layout([piece(0, 4, { speed: 2 }), piece(4, 6, { enabled: false }), piece(6, 10, { transition: 'crossfade' })]);
  assert.equal(segments.length, 2);
  assert.equal(segments[1].start, 1.5);
  assert.equal(totalLength(segments), 5.5);
  const mid = frameAt(segments, 1.75);
  assert.equal(mid.layers.length, 2);
  assert.equal(mid.layers[1].alpha, 0.5);
});

test('dip darkens both sides of the cut', () => {
  const segments = layout([piece(0, 4), piece(4, 8, { transition: 'dip' })]);
  assert.equal(frameAt(segments, 4).dark, 1);
  assert.ok(frameAt(segments, 3.9).dark > 0.5);
  assert.equal(frameAt(segments, 2).dark, 0);
});

test('split, trim, move and snap', () => {
  const two = splitAt([piece(0, 10)], 4);
  assert.deepEqual(two.map((p) => [p.from, p.to]), [[0, 4], [4, 10]]);
  assert.equal(splitAt(two, 4).length, 2);
  assert.equal(trimPiece(two, two[1].id, 'to', 99, 10)[1].to, 10);
  assert.equal(trimPiece(two, two[0].id, 'from', 99, 10)[0].from, 3.9);
  assert.equal(movePiece(two, 0, 1)[0].from, 4);
  assert.equal(snap(3.95, [4, 7], 0.1), 4);
  assert.equal(snap(3.5, [4, 7], 0.1), 3.5);
});

test('silence is found with padding and cut out of the timeline', () => {
  const rate = 1000;
  const samples = new Float32Array(5 * rate);
  for (let i = 0; i < samples.length; i += 1) if (i < rate || i >= 3 * rate) samples[i] = 0.5 * Math.sin(i);
  const found = detectSilence(envelope(samples, rate), { threshold: -30, minSilence: 0.5, padding: 0.1 });
  assert.equal(found.length, 1);
  assert.ok(Math.abs(found[0].from - 1.1) < 0.05 && Math.abs(found[0].to - 2.9) < 0.05);
  const cut = cutRanges([piece(0, 5)], 'm', found);
  assert.equal(cut.length, 2);
  assert.ok(Math.abs(totalLength(layout(cut)) - 3.2) < 0.1);
});

test('SRT and VTT round trip, word timing covers the caption', () => {
  const parsed = parseSubtitles('1\r\n00:00:01,500 --> 00:00:03,000\r\nZażółć <b>gęślą</b>\r\njaźń\r\n\r\nWEBVTT junk\n\n00:04.000 --> 00:05.000\nhi');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].text, 'Zażółć gęślą jaźń');
  assert.equal(parsed[1].start, 4);
  assert.deepEqual(parseSubtitles(toSrt(parsed)).map((c) => c.text), parsed.map((c) => c.text));
  assert.ok(toVtt(parsed).startsWith('WEBVTT\n\n00:00:01.500 --> 00:00:03.000'));
  const words = wordTimes(parsed[0]);
  assert.equal(words[0].start, 1.5);
  assert.ok(Math.abs(words.at(-1)!.end - 3) < 1e-9);
});

test('captions follow their picture when a range is removed', () => {
  const before = [piece(0, 10)];
  const after = cutRanges(before, 'm', [{ from: 2, to: 5 }]);
  const moved = remapCaptions(before, after, [
    { id: 'a', start: 6, end: 7, text: 'kept' },
    { id: 'b', start: 3, end: 4, text: 'gone' },
  ]);
  assert.equal(moved.length, 1);
  assert.ok(Math.abs(moved[0].start - 3) < 0.05);
});

test('output sizes and crop stay inside the source', () => {
  assert.deepEqual(outputSize({ aspect: 'vertical', resolution: 1080, fps: 30 }, 1920, 1080), { width: 1080, height: 1920 });
  assert.deepEqual(outputSize({ aspect: 'source', resolution: 720, fps: 30 }, 1920, 1080), { width: 1280, height: 720 });
  const rect = sourceRect(1920, 1080, 9 / 16, { x: 1, y: 0.5, zoom: 1 });
  assert.ok(Math.abs(rect.sx + rect.sw - 1920) < 1e-6);
  const keys = setKey(setKey([], 0, { x: 0.2, y: 0.5, zoom: 1 }), 2, { x: 0.8, y: 0.5, zoom: 2 });
  assert.equal(framingAt(keys, 1).x, 0.5);
  assert.equal(framingAt(keys, 9).zoom, 2);
  assert.equal(setKey(keys, 2.1, { x: 0.5, y: 0.5, zoom: 1 }).length, 2);
});

test('history merges a drag into one step and redoes it', () => {
  let h = start(0);
  h = push(h, 1, 'drag', 1000);
  h = push(h, 2, 'drag', 1100);
  assert.equal(undo(h).present, 0);
  assert.equal(redo(undo(h)).present, 2);
  assert.equal(push(undo(h), 5).future.length, 0);
});

test('stretch changes length, mix follows the edit and music fades', () => {
  const tone = new Float32Array(8000).map((_, i) => 0.5 * Math.sin(i / 3));
  assert.equal(stretch(tone, 2, 8000).length, 4000);
  const sounds = new Map([['m', { channels: [tone], sampleRate: 8000 }]]);
  const [left, right] = mixDown([piece(0, 1, { speed: 0.5 })], sounds, null, DEFAULT_ADJUST, 8000);
  assert.equal(left.length, 16000);
  assert.equal(right.length, 16000);
  assert.ok(Math.max(...left.subarray(2000, 3000)) > 0.3);
  const music = { mediaId: 'x', volume: 0.8, fadeIn: 2, fadeOut: 2, offset: 0 };
  assert.equal(musicGain(music, 1, 10), 0.4);
  assert.equal(musicGain(music, 10, 10), 0);
  assert.equal(emptyProject().pieces.length, 0);
});

test('beats are found on a click track', () => {
  const rate = 8000;
  const clicks = new Float32Array(rate * 3);
  for (const second of [0.5, 1.0, 1.5, 2.0]) clicks.fill(0.8, second * rate, second * rate + 200);
  const found = beats(clicks, rate);
  assert.equal(found.length, 4);
  assert.ok(Math.abs(found[0] - 0.5) < 0.02);
});

test('cuts are pulled onto nearby beats', () => {
  const pieces = [piece(0, 2.2), piece(3, 6)];
  const snapped = snapCutsToBeats(pieces, [2, 4], () => 10);
  assert.ok(Math.abs(layout(snapped)[0].end - 2) < 1e-9);
  assert.deepEqual(snapCutsToBeats(pieces, [9], () => 10), pieces);
});

test('codec choice and size-limited bitrate', async () => {
  const chosen = await pickCodec(VIDEO_CODECS, async (entry) => {
    if (entry.mux === 'avc') throw new Error('unknown');
    return entry.mux === 'vp9';
  });
  assert.equal(chosen?.label, 'VP9');
  const free = bitrateFor(1280, 720, 30, 'balanced', 60);
  const capped = bitrateFor(1280, 720, 30, 'balanced', 60, 5);
  assert.ok(capped < free);
  assert.ok((capped + 128_000) * 60 / 8 <= 5 * 1024 * 1024);
});

test('a WAV header matches its data', () => {
  const view = new DataView(wavBytes(beatLoop(1, 8000), 8000));
  assert.equal(view.byteLength, 44 + 16000);
  assert.equal(view.getUint32(40, true), 16000);
});

/* Makes the sample clip in the browser, so the editor can be tried without a file. */
import { drawScene, speechSamples, SAMPLE_DURATION, SAMPLE_HEIGHT, SAMPLE_LINES, SAMPLE_WIDTH } from '@/lib/scene';
import { beatLoop, wavBytes } from '@/lib/wav';
import { newId, type Caption, type Locale } from '@/lib/project';
import { mp4Support, writeMp4, RATE } from './mp4';
import { record } from './record';

export async function makeSample(locale: Locale, onProgress: (share: number) => void): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_WIDTH;
  canvas.height = SAMPLE_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const speech = speechSamples(RATE, locale);
  const fps = 30;
  const bitrate = 4_000_000;
  const draw = (time: number) => drawScene(ctx, SAMPLE_WIDTH, SAMPLE_HEIGHT, time);
  const support = await mp4Support(SAMPLE_WIDTH, SAMPLE_HEIGHT, fps, bitrate);
  const blob = support
    ? await writeMp4({ width: SAMPLE_WIDTH, height: SAMPLE_HEIGHT, fps, bitrate, frames: SAMPLE_DURATION * fps, canvas, draw: (i) => draw(i / fps), sound: [speech, speech], support, onProgress })
    : await record({ canvas, fps, bitrate, seconds: SAMPLE_DURATION, sound: [speech, speech], draw, onProgress });
  return new File([blob], `sample-ride.${blob.type === 'video/mp4' ? 'mp4' : 'webm'}`, { type: blob.type });
}

export function sampleCaptions(locale: Locale): Caption[] {
  return SAMPLE_LINES.map((line) => ({ id: newId(), start: line.start, end: line.end, text: line.text[locale] }));
}

export function sampleMusic(locale: Locale): File {
  const name = locale === 'pl' ? 'przykladowy-rytm.wav' : 'sample-beat.wav';
  return new File([wavBytes(beatLoop(20, 22050), 22050)], name, { type: 'audio/wav' });
}

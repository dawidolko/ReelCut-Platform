/* The sample project: five rendered scenes, synthesised sound and an edit that shows most of what the editor does. */
import { DEFAULT_TEXT, emptyProject, NEUTRAL, newClip, newId, type Clip, type Locale, type Media, type Project, type Transcript } from '@/lib/project';
import { CAPTION_STYLES } from '@/lib/caption-styles';
import { captionsFromWords, wordTimes } from '@/lib/captions';
import { captionWords } from '@/lib/transcript';
import { wavBytes } from '@/lib/wav';
import { musicBed, seaNoise, spokenLines } from '@/lib/synth';

export const SCENES = ['sea', 'peaks', 'cup', 'rain', 'boat'] as const;
export type Scene = (typeof SCENES)[number];

const NAMES: Record<Locale, Record<string, string>> = {
  en: { sea: 'Open sea', peaks: 'Ridge at dawn', cup: 'Morning cup', rain: 'Rain on the window', boat: 'Toy boat, green screen', music: 'Slow tide', voice: 'Voice stand-in', waves: 'Waves' },
  pl: { sea: 'Otwarte morze', peaks: 'Grań o świcie', cup: 'Poranna kawa', rain: 'Deszcz na szybie', boat: 'Łódka, zielone tło', music: 'Spokojny przypływ', voice: 'Lektor zastępczy', waves: 'Fale' },
};

/** What the stand-in voice says, with a hesitation and a stumble in it, so there is something to tidy. */
export const LINES: Record<Locale, { start: number; end: number; text: string }[]> = {
  en: [
    { start: 0.6, end: 3.2, text: 'Every trip, um, starts small.' },
    { start: 4.3, end: 6.6, text: 'A cup, a map, no plan.' },
    { start: 8.3, end: 11.2, text: 'And then then the ridge at first light.' },
    { start: 12.3, end: 14.6, text: 'And rain all the way home.' },
  ],
  pl: [
    { start: 0.6, end: 3.2, text: 'Każda podróż, yyy, zaczyna się skromnie.' },
    { start: 4.3, end: 6.6, text: 'Kubek, mapa i żadnego planu.' },
    { start: 8.3, end: 11.2, text: 'A potem potem grań o świcie.' },
    { start: 12.3, end: 14.6, text: 'I deszcz przez całą drogę powrotną.' },
  ],
};

/** The words of the sample with a little air between them. Their ids are fixed, because the page is made ahead of time. */
export function sampleTranscript(locale: Locale): Transcript {
  let i = 0;
  const words = LINES[locale].flatMap((line) => wordTimes(line).map((w) => ({ id: `sample-word-${i++}`, text: w.text, start: w.start, end: w.start + (w.end - w.start) * 0.82 })));
  return { language: locale, speakers: [], timing: 'heard', words };
}

/** Safari and most phones take H.264; browsers built without it get VP9. */
export function sceneUrl(scene: string): string {
  const h264 = document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"');
  return `/sample/${scene}.${h264 ? 'mp4' : 'webm'}`;
}

export async function sampleBlob(id: string, locale: Locale): Promise<Blob> {
  const rate = 32000;
  const wav = (samples: Float32Array) => new Blob([wavBytes([samples], rate)], { type: 'audio/wav' });
  if (id === 'music') return wav(musicBed(24, rate));
  if (id === 'voice') return wav(spokenLines(sampleTranscript(locale).words, 16, rate));
  if (id === 'waves') return wav(seaNoise(8, rate));
  const response = await fetch(sceneUrl(id));
  if (!response.ok) throw new Error('media');
  return response.blob();
}

export const sampleName = (id: string, locale: Locale) => NAMES[locale][id] ?? id;

export function sampleMedia(id: string, locale: Locale): Media {
  const sound = id === 'music' ? 24 : id === 'voice' ? 16 : id === 'waves' ? 8 : 0;
  return { id: `sample-${id}-${locale}`, sample: id, name: sampleName(id, locale), kind: sound ? 'audio' : 'video', size: 0, duration: sound || 6, width: sound ? 0 : 1280, height: sound ? 0 : 720 };
}

export function sampleProject(locale: Locale, aspect: Project['format']['aspect'] = 'wide'): Project {
  const pl = locale === 'pl';
  const project = emptyProject(pl ? 'Weekend za miastem' : 'Weekend away');
  const track = (kind: string) => project.tracks.find((t) => t.kind === kind)!.id;
  project.media = [...SCENES, 'music', 'voice', 'waves'].map((id) => sampleMedia(id, locale));
  const id = (name: string) => `sample-${name}-${locale}`;
  const video = (name: string, start: number, length: number, from: number, more: Partial<Clip> = {}) =>
    newClip(track('video'), 'video', { mediaId: id(name), start, length, from, ...more });
  project.clips = [
    video('sea', 0, 3.6, 0.4, { keys: { scale: [{ t: 0, v: 1, ease: 'inOut' }, { t: 3.6, v: 1.12, ease: 'inOut' }] } }),
    video('cup', 3.6, 4.2, 1, { transition: { kind: 'dissolve', length: 0.7 }, look: 'film', lookMix: 0.8 }),
    video('peaks', 7.8, 4.2, 0.6, { transition: { kind: 'wipe', length: 0.6 }, look: 'sunlit', lookMix: 0.7 }),
    video('rain', 12, 4, 0.5, { transition: { kind: 'zoom', length: 0.5 }, grade: { ...NEUTRAL, contrast: 0.08 } }),
    newClip(track('overlay'), 'video', {
      mediaId: id('boat'), start: 0.4, length: 3.2, from: 0, fit: 'contain', scale: 0.74, x: 0.32, y: 0.6, chroma: { color: '#2bb04f', range: 0.32, soft: 0.25, spill: 0.8 }, fadeIn: 0,
      keys: { x: [{ t: 0, v: 0.2, ease: 'out' }, { t: 3.2, v: 0.62, ease: 'inOut' }] }, transition: { kind: 'dissolve', length: 0.4 },
    }),
    newClip(track('text'), 'text', { start: 0.5, length: 2.9, y: 0.24, text: { ...DEFAULT_TEXT, style: 'title', size: 0.15, text: pl ? 'Weekend za miastem' : 'Weekend away', motionIn: 'rise', motionOut: 'fade' } }),
    newClip(track('text'), 'text', { start: 8.3, length: 3, x: 0.24, y: 0.2, text: { ...DEFAULT_TEXT, style: 'lower', size: 0.062, text: pl ? 'Grań, 5:40' : 'The ridge, 5:40', align: 'left', motionIn: 'slide', motionOut: 'fade' } }),
    newClip(track('voice'), 'audio', { mediaId: id('voice'), start: 0, length: 15.4, volume: 0.9 }),
    newClip(track('music'), 'audio', { mediaId: id('music'), start: 0, length: 16, volume: 0.7, fadeIn: 0.8, fadeOut: 2 }),
  ];
  project.markers = [{ id: newId(), t: 7.8, color: '#4c8dff' }];
  project.duck = 10;
  project.format = { ...project.format, aspect, resolution: 720 };
  project.transcripts = { [id('voice')]: sampleTranscript(locale) };
  return captionsFromWords(project, captionWords(project), { ...CAPTION_STYLES.spotlight, text: '' }, aspect === 'vertical' ? 0.7 : 0.84);
}

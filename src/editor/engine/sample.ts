/*
 * The first sample project (the second, a film trailer, is in trailer.ts and shares the files listed here): a real interview with an astrophysicist, real shots of the telescope they talk about, and a real piano.
 * Sources and licences are in src/content/credits.ts. The words are exactly what is said, with the times they are said at.
 * The presenter stands on a plain ground of our own and never on a real place, because she was not there.
 */
import { DEFAULT_TEXT, emptyProject, newClip, type Clip, type Locale, type Media, type Project, type Transcript } from '@/lib/project';
import { CAPTION_STYLES } from '@/lib/caption-styles';
import { captionsFromWords } from '@/lib/captions';
import { captionWords } from '@/lib/transcript';

export const SCENES = ['talk', 'stars', 'suits', 'lift', 'mirror', 'presenter'] as const;
/** Shots of the open film Tears of Steel, in the order the trailer uses them. */
export const FILM = ['engines', 'launch', 'eye', 'lab', 'dome', 'canal', 'arm', 'tower', 'hall'] as const;

const FILES: Record<string, { duration: number; width: number; height: number; name: Record<Locale, string> }> = {
  talk: { duration: 29.9, width: 1280, height: 720, name: { en: 'Interview', pl: 'Wywiad' } },
  stars: { duration: 4.5, width: 1280, height: 720, name: { en: 'Webb image of a stellar nursery', pl: 'Kolebka gwiazd z teleskopu' } },
  suits: { duration: 5.5, width: 1280, height: 720, name: { en: 'In front of the mirror', pl: 'Przed zwierciadłem' } },
  lift: { duration: 5.5, width: 1280, height: 720, name: { en: 'Clean room, lift', pl: 'Hala montażu, podnośnik' } },
  mirror: { duration: 5.5, width: 1280, height: 720, name: { en: 'Gold mirror, close', pl: 'Złote zwierciadło z bliska' } },
  presenter: { duration: 5, width: 640, height: 654, name: { en: 'Presenter on green', pl: 'Prezenterka na zielonym tle' } },
  ground: { duration: 0, width: 1280, height: 720, name: { en: 'Plain yellow ground', pl: 'Gładkie żółte tło' } },
  music: { duration: 40, width: 0, height: 0, name: { en: 'Gymnopédie No. 1, piano', pl: 'Gymnopedia nr 1, fortepian' } },
  engines: { duration: 4.375, width: 1280, height: 534, name: { en: 'Engines firing', pl: 'Start silników' } },
  launch: { duration: 2.5, width: 1280, height: 534, name: { en: 'Launch over the city', pl: 'Start nad miastem' } },
  eye: { duration: 4.2083, width: 1280, height: 534, name: { en: 'The mechanical eye', pl: 'Mechaniczne oko' } },
  lab: { duration: 3.75, width: 1280, height: 534, name: { en: 'Lab, sparks', pl: 'Laboratorium' } },
  dome: { duration: 6.7083, width: 1280, height: 534, name: { en: 'Dome of light', pl: 'Kopuła światła' } },
  canal: { duration: 6.9166, width: 1280, height: 534, name: { en: 'Robot on the canal', pl: 'Robot nad kanałem' } },
  arm: { duration: 5, width: 1280, height: 534, name: { en: 'Mechanical hand', pl: 'Mechaniczna dłoń' } },
  tower: { duration: 2.4166, width: 1280, height: 534, name: { en: 'Machine on the tower', pl: 'Maszyna na wieży' } },
  hall: { duration: 5.4166, width: 1280, height: 534, name: { en: 'They are inside', pl: 'Są w środku' } },
  score: { duration: 26, width: 0, height: 0, name: { en: 'A Mission, orchestra', pl: 'A Mission, orkiestra' } },
};
/** Projects saved with the first sample keep opening: each old scene has a new one in its place. */
const BEFORE: Record<string, string> = { sea: 'stars', peaks: 'mirror', cup: 'suits', rain: 'lift', boat: 'presenter', voice: 'talk', waves: 'music' };
const file = (id: string) => (FILES[id] ? id : (BEFORE[id] ?? 'talk'));

const SAID = `So 0.1 0.23|what 0.23 0.41|we're 0.41 0.68|seeing 0.79 1.03|here 1.03 1.53|is 1.89 2.05|a 2.05 2.21|beautiful 2.21 2.71|stellar 2.82 3.29|nursery. 3.29 3.62
This 4.39 4.47|is 4.47 4.65|a 4.65 4.73|region 4.73 5.03|in 5.03 5.35|space 5.35 5.61|filled 5.61 5.93|with 5.93 6.23|cosmic 6.23 6.63|dust 6.63 7.15|where 7.47 7.67|new 7.67 8.11|stars 8.11 8.47|are 8.47 8.71|being 8.71 8.94|born. 9.05 9.35
And 9.81 10.09|in 10.09 10.25|fact, 10.25 10.49|our 10.49 10.61|own 10.61 11.05|Sun 11.05 11.37|was 11.37 11.73|born 11.73 12.05|in 12.05 12.31|a 12.31 12.37|place 12.48 12.66|in 12.74 12.91|space 12.91 13.14|like 13.25 13.37|this 13.47 13.69|billions 13.81 14.15|of 14.15 14.45|years 14.45 14.75|ago. 14.75 15.05
And 15.57 15.63|so 15.63 15.67|for 15.77 15.87|me, 15.87 16.39|I 16.57 16.75|am 16.75 17.03|really 17.03 17.33|really 17.33 17.65|interested 17.65 18.09|in 18.09 18.47|seeing 18.63 18.79|more, 18.79 19.25|learning 19.25 19.69|more 19.69 20.08|about 20.35 20.59|how 20.59 21.01|those 21.01 21.37|very 21.37 21.67|first 21.67 21.99|galaxies 22.13 22.74|formed. 23.17 23.54
And 23.77 23.94|so 23.94 24.22|we're 24.38 24.58|sort 24.58 24.7|of 24.7 24.86|missing 24.86 25.03|this 25.16 25.45|piece 25.58 25.82|of 25.82 25.98|the 25.98 26.04|puzzle, 26.18 26.46|and 26.46 26.7|we're 26.7 26.98|starting 26.98 27.4|to 27.4 27.54|get 27.54 27.8|a 27.8 27.86|glimpse 27.86 28|at 28.15 28.24|how 28.24 28.44|these 28.44 28.66|early 28.66 28.88|galaxies 28.88 29.17|formed. 29.32 29.78`;

/** The recording was made in English, on both versions of the site. Word ids are fixed, because the page is made ahead of time. */
export const TALK: Transcript = {
  language: 'en', speakers: [], timing: 'heard',
  words: SAID.split(/[|\n]/).map((line, i) => {
    const [text, start, end] = line.split(' ');
    return { id: `sample-word-${i}`, text, start: Number(start), end: Number(end) };
  }),
};

/** Safari and most phones take H.264; browsers built without it get VP9. */
export function sceneUrl(id: string): string {
  if (!FILES[id].width) return `/sample/${id}.mp3`;
  if (id === 'ground') return '/sample/ground.webp';
  const h264 = document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"');
  return `/sample/${id}.${h264 ? 'mp4' : 'webm'}`;
}

export async function sampleBlob(id: string): Promise<Blob> {
  const response = await fetch(sceneUrl(file(id)));
  if (!response.ok) throw new Error('media');
  return response.blob();
}

export const sampleName = (id: string, locale: Locale) => FILES[file(id)].name[locale];

export function sampleMedia(id: string, locale: Locale): Media {
  const { duration, width, height } = FILES[file(id)];
  return { id: `sample-${id}`, sample: id, name: sampleName(id, locale), kind: !width ? 'audio' : duration ? 'video' : 'image', size: 0, duration, width, height };
}

/** Seconds at which the answers of the interview meet. The recording is one file; each answer is a clip of its own. */
const ANSWERS = [0, 15.2667, 23.6, 29.9];
/** The first moment with the eyes of the speaker open. The sample opens here and plays from its start. */
export const OPENS_AT = 0.4;

/** `short` leaves out the ending and the music, so the home page loads only what it shows. */
export function sampleProject(locale: Locale, aspect: Project['format']['aspect'] = 'wide', short = false): Project {
  const pl = locale === 'pl';
  const tall = aspect === 'vertical';
  const project = emptyProject(pl ? 'Kolebka gwiazd' : 'Stellar nursery');
  const clip = (track: string, name: string, start: number, length: number, more: Partial<Clip> = {}) =>
    newClip(track, name === 'music' ? 'audio' : name === 'ground' ? 'image' : 'video', { id: `sample-${name}-${start}`, mediaId: `sample-${name}`, start, length, ...more });
  const cutaway = (name: string, start: number, length: number, from: number, zoom = 1.06) =>
    clip('overlay', name, start, length, { from, volume: 0, keys: { scale: [{ t: 0, v: 1, ease: 'inOut' }, { t: length, v: zoom, ease: 'inOut' }] } });
  const text = (start: number, length: number, more: Partial<Clip>, props: Partial<typeof DEFAULT_TEXT>) =>
    newClip('text', 'text', { id: `sample-text-${start}`, start, length, ...more, text: { ...DEFAULT_TEXT, ...props } });
  project.clips = [
    ...ANSWERS.slice(0, 3).map((from, i) => clip('video', 'talk', from, ANSWERS[i + 1] - from, { from })),
    cutaway('stars', 4.4, 4.4, 0.05),
    cutaway('suits', 13.2, 3.4, 0.3),
    cutaway('lift', 22.1, 4.2, 0.4, 1),
  ];
  if (!short) {
    project.clips.push(
      clip('video', 'mirror', 29.9, 2.7, { from: 0.6, transition: { kind: 'dissolve', length: 0.5 } }),
      clip('video', 'ground', 32.6, 4),
      clip('overlay', 'presenter', 32.6, 4, { from: 0.6, fit: 'contain', ...(tall ? { scale: 1.1, x: 0.4, y: 0.684 } : { scale: 1, x: 0.24, y: 0.5 }), chroma: { color: '#2fdc52', range: 0.54, soft: 0.14, spill: 1 } }),
      text(0.6, 3.4, { x: tall ? 0.45 : 0.225, y: 0.1 }, { style: 'lower', size: 0.044, align: 'left', motionIn: 'slide', text: pl ? 'Rok z teleskopem Webba' : 'A year with the Webb telescope' }),
      text(32.8, 3.8, { x: tall ? 0.5 : 0.67, y: tall ? 0.24 : 0.31 }, { style: 'box', accent: '#f7c331', size: 0.15, wide: tall ? 0.86 : 0.54, motionIn: 'rise', text: pl ? 'Dowolne tło' : 'Any background' }),
      clip('music', 'music', 0, 36.6, { volume: 0.55, fadeIn: 0.6, fadeOut: 2.5 }),
    );
    project.markers = [{ id: 'sample-marker', t: 23.6, color: '#4c8dff' }];
  }
  project.media = [...SCENES, 'ground', 'music'].filter((id) => !short || project.clips.some((c) => c.mediaId === `sample-${id}`)).map((id) => sampleMedia(id, locale));
  project.duck = 12;
  project.format = { ...project.format, aspect, resolution: 720 };
  project.transcripts = { 'sample-talk': TALK };
  return captionsFromWords(project, captionWords(project), { ...CAPTION_STYLES.subtitle, text: '', size: 0.056 }, tall ? 0.7 : 0.88);
}

/*
 * The first sample project: the last forty seconds before and after the launch of Artemis II, with the voice of the launch commentator, and the crew, the rocket and the Moon over it.
 * The film trailer is in trailer.ts and the green screen in green.ts; both share the files listed here. Sources and licences are in src/content/credits.ts.
 * The words are exactly what is said, with the times they are said at.
 */
import { DEFAULT_TEXT, emptyProject, newClip, type Clip, type Locale, type Media, type Project, type Transcript } from '@/lib/project';
import { CAPTION_STYLES } from '@/lib/caption-styles';
import { captionsFromWords } from '@/lib/captions';
import { captionWords } from '@/lib/transcript';

export const SCENES = ['count', 'crew', 'pad', 'climb', 'moon', 'presenter'] as const;
/** Shots of the open film Tears of Steel, in the order the trailer uses them. */
export const FILM = ['engines', 'launch', 'eye', 'lab', 'dome', 'canal', 'arm', 'tower', 'hall'] as const;

const FILES: Record<string, { duration: number; width: number; height: number; name: Record<Locale, string> }> = {
  count: { duration: 40.3, width: 1920, height: 1080, name: { en: 'Countdown and liftoff', pl: 'Odliczanie i start' } },
  crew: { duration: 5.5, width: 1920, height: 1080, name: { en: 'Crew walkout', pl: 'Załoga przed startem' } },
  pad: { duration: 6, width: 1920, height: 1080, name: { en: 'Rocket against the sun', pl: 'Rakieta pod słońce' } },
  climb: { duration: 6.2, width: 1920, height: 1080, name: { en: 'Liftoff from a drone', pl: 'Start z drona' } },
  moon: { duration: 6.5, width: 1920, height: 1080, name: { en: 'Earth sets behind the Moon', pl: 'Ziemia za Księżycem' } },
  presenter: { duration: 5, width: 640, height: 654, name: { en: 'Presenter on green', pl: 'Prezenterka na zielonym tle' } },
  ground: { duration: 0, width: 1280, height: 720, name: { en: 'Plain yellow ground', pl: 'Gładkie żółte tło' } },
  music: { duration: 46, width: 0, height: 0, name: { en: 'Gymnopédie No. 1, piano', pl: 'Gymnopedia nr 1, fortepian' } },
  engines: { duration: 4.375, width: 1920, height: 800, name: { en: 'Engines firing', pl: 'Start silników' } },
  launch: { duration: 2.5, width: 1920, height: 800, name: { en: 'Launch over the city', pl: 'Start nad miastem' } },
  eye: { duration: 4.2083, width: 1920, height: 800, name: { en: 'The mechanical eye', pl: 'Mechaniczne oko' } },
  lab: { duration: 3.75, width: 1920, height: 800, name: { en: 'Lab, sparks', pl: 'Laboratorium' } },
  dome: { duration: 6.7083, width: 1920, height: 800, name: { en: 'Dome of light', pl: 'Kopuła światła' } },
  canal: { duration: 6.9166, width: 1920, height: 800, name: { en: 'Robot on the canal', pl: 'Robot nad kanałem' } },
  arm: { duration: 5, width: 1920, height: 800, name: { en: 'Mechanical hand', pl: 'Mechaniczna dłoń' } },
  tower: { duration: 2.4166, width: 1920, height: 800, name: { en: 'Machine on the tower', pl: 'Maszyna na wieży' } },
  hall: { duration: 5.4166, width: 1920, height: 800, name: { en: 'They are inside', pl: 'Są w środku' } },
  score: { duration: 26, width: 0, height: 0, name: { en: 'A Mission, orchestra', pl: 'A Mission, orkiestra' } },
};
/** Projects saved with an earlier sample keep opening: each old scene has a new one in its place. */
const BEFORE: Record<string, string> = { sea: 'moon', peaks: 'climb', cup: 'crew', rain: 'pad', boat: 'presenter', voice: 'count', waves: 'music', talk: 'count', stars: 'moon', suits: 'crew', lift: 'pad', mirror: 'climb' };
const file = (id: string) => (FILES[id] ? id : (BEFORE[id] ?? 'count'));

const SAID = `The 0.16 0.32|rocket 0.32 0.56|is 0.56 0.82|on 0.82 0.94|its 0.94 1.08|own. 1.08 1.52
Four 1.76 2.06|brave 2.12 2.38|explorers 2.38 3|ready 3.14 3.48|to 3.48 3.66|ride 3.66 3.9|the 3.9 4.04|most 4.04 4.3|powerful 4.3 4.72|rocket 4.72 5.18|NASA 7.98 8.32|has 8.35 8.54|ever 8.72 9.12|launched. 9.48 9.9
Sound 13.3 13.6|suppression 13.6 13.98|water's 13.98 14.3|flowing. 14.3 14.66
And 17.05 17.24|here 17.24 17.44|we 17.44 17.56|go. 17.56 17.8
Ten, 18.98 19.3|nine, 20.02 20.32|eight, 21.02 21.32|seven, 21.92 22.36|RS-25 22.98 23.68|engines 23.68 24.2|lit, 24.2 24.6|four, 26.02 26.32|three, 26.78 27.06|two, 27.52 27.84|one, 28.44 28.74|booster 29.28 29.68|ignition, 29.72 30.06|and 30.82 30.96|liftoff! 31.22 31.8
The 33.14 33.26|crew 33.28 33.5|of 33.5 33.64|Artemis 33.64 33.94|II, 33.94 34.14|now 34.48 34.72|bound 34.78 35.06|for 35.18 35.32|the 35.32 35.46|Moon. 35.46 35.78
Humanity's 36.16 36.66|next 36.78 37.02|great 37.16 37.34|voyage 37.48 37.84|begins. 37.9 38.28`;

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

/** Seconds at which the recording is cut: before the countdown, and before the engines of the boosters. One file, a clip for each part. */
const PARTS = [0, 15.9, 29.1, 40.3];
/** The sample opens here, on the first words, and plays from its start. */
export const OPENS_AT = 0.4;

/** `short` leaves out the ending and the music, so the home page loads only what it shows. */
export function sampleProject(locale: Locale, aspect: Project['format']['aspect'] = 'wide', short = false): Project {
  const pl = locale === 'pl';
  const tall = aspect === 'vertical';
  const project = emptyProject(pl ? 'Start Artemis II' : 'Artemis II launch');
  const clip = (track: string, name: string, start: number, length: number, more: Partial<Clip> = {}) =>
    newClip(track, name === 'music' ? 'audio' : 'video', { id: `sample-${name}-${start}`, mediaId: `sample-${name}`, start, length, ...more });
  const cutaway = (name: string, start: number, length: number, from: number, zoom = 1.06) =>
    clip('overlay', name, start, length, { from, volume: 0, keys: { scale: [{ t: 0, v: 1, ease: 'inOut' }, { t: length, v: zoom, ease: 'inOut' }] } });
  const text = (start: number, length: number, more: Partial<Clip>, props: Partial<typeof DEFAULT_TEXT>) =>
    newClip('text', 'text', { id: `sample-text-${start}`, start, length, ...more, text: { ...DEFAULT_TEXT, ...props } });
  project.clips = [
    ...PARTS.slice(0, 3).map((from, i) => clip('video', 'count', from, PARTS[i + 1] - from, { from })),
    cutaway('crew', 1.7, 3.9, 0.3),
    cutaway('pad', 10, 4.2, 0.4),
    cutaway('climb', 35.9, 4.4, 0.2, 1),
  ];
  if (!short) {
    project.clips.push(
      clip('video', 'moon', 40.3, 5, { from: 0.6, transition: { kind: 'dissolve', length: 0.5 } }),
      text(5.9, 3.6, { x: tall ? 0.45 : 0.225, y: 0.1 }, { style: 'lower', size: 0.044, align: 'left', motionIn: 'slide', text: pl ? 'Artemis II, 1 kwietnia 2026' : 'Artemis II, 1 April 2026' }),
      text(40.9, 4.4, { y: 0.8 }, { style: 'clean', size: tall ? 0.07 : 0.085, wide: 0.9, motionIn: 'blur', text: pl ? 'Ziemia zachodzi za Księżycem' : 'Earth sets behind the Moon' }),
      clip('music', 'music', 0, 45.3, { volume: 0.5, fadeIn: 0.6, fadeOut: 2.5 }),
    );
    project.markers = [{ id: 'sample-marker', t: 31.2, color: '#4c8dff' }];
  }
  project.media = [...SCENES, 'music'].filter((id) => id !== 'presenter' && (!short || project.clips.some((c) => c.mediaId === `sample-${id}`))).map((id) => sampleMedia(id, locale));
  project.duck = 12;
  project.format = { ...project.format, aspect, resolution: 1080 };
  project.transcripts = { 'sample-count': TALK };
  return captionsFromWords(project, captionWords(project), { ...CAPTION_STYLES.subtitle, text: '', size: 0.056 }, tall ? 0.7 : 0.88);
}

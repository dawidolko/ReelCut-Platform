/*
 * The second sample project: a trailer cut from nine shots of Tears of Steel, the open film of the Blender Foundation, to a real score.
 * The score runs at 120 beats a minute from its first bar, so every cut stands on a half or a whole second, and its last hit falls at 20 s.
 * The shots carry no sound: the soundtrack of the film may not be cut. Sources and licences are in src/content/credits.ts.
 */
import { DEFAULT_TEXT, emptyProject, newClip, newTrack, type Clip, type Locale, type Project } from '@/lib/project';
import { FILM, sampleMedia } from '@/editor/engine/sample';

type Shot = { name: (typeof FILM)[number]; start: number; length: number; from: number; look: number; transition?: Clip['transition'] };
/** `look` is where the subject stands across the picture, from 0 to 1, for frames narrower than the film. */
const SHOTS: Shot[] = [
  { name: 'engines', start: 0, length: 2, from: 1.7, look: 0.36 },
  { name: 'launch', start: 2, length: 2, from: 0.4, look: 0.5, transition: { kind: 'dissolve', length: 0.4 } },
  { name: 'eye', start: 4, length: 2, from: 0.8, look: 0.42 },
  { name: 'lab', start: 6, length: 2, from: 1, look: 0.56 },
  { name: 'dome', start: 8, length: 2, from: 0.2, look: 0.42 },
  { name: 'canal', start: 10, length: 4, from: 2.2, look: 0.6 },
  { name: 'arm', start: 14, length: 1.5, from: 0.6, look: 0.38 },
  { name: 'tower', start: 15.5, length: 1.5, from: 0.5, look: 0.36 },
  { name: 'hall', start: 17, length: 3, from: 2.4, look: 0.6 },
];
const WIDTH = 1920 / 800;
export const TITLE_AT = 20;
export const TRAILER_LENGTH = 24;
/** The robot is in the frame: the picture the trailer opens on. */
export const TRAILER_OPENS_AT = 12.5;

export function trailerProject(locale: Locale, aspect: Project['format']['aspect'] = 'wide'): Project {
  const pl = locale === 'pl';
  const project = emptyProject(pl ? 'Zwiastun: Tears of Steel' : 'Trailer: Tears of Steel');
  const frame = { source: 16 / 9, wide: 16 / 9, square: 1, portrait: 4 / 5, vertical: 9 / 16 }[aspect];
  const across = (look: number) => {
    const room = WIDTH / frame;
    return Math.min(room / 2, Math.max(1 - room / 2, 0.5 + (0.5 - look) * room));
  };
  const wide = frame > 1.5;
  // Two lines of the title are seen at once, so each has a track.
  project.tracks.splice(3, 0, { ...newTrack('text'), id: 'text-2' });
  const text = (track: string, start: number, length: number, more: Partial<Clip>, props: Partial<typeof DEFAULT_TEXT>) =>
    newClip(track, 'text', { id: `sample-title-${start}-${more.y}`, start, length, ...more, text: { ...DEFAULT_TEXT, style: 'clean', ...props } });
  project.clips = [
    ...SHOTS.map(({ name, start, length, from, look, transition }) =>
      newClip('video', 'video', {
        id: `sample-${name}-${start}`, mediaId: `sample-${name}`, start, length, from, volume: 0,
        // The whole width of the film on a wide frame, with the black bars of the cinema; its middle on any other.
        ...(wide ? { fit: 'contain' as const } : { x: across(look) }),
        ...(transition && { transition }),
      })),
    text('text-2', TITLE_AT, 4, { y: 0.47 }, { text: 'Tears of Steel', size: wide ? 0.19 : 0.13, upper: true, motionIn: 'blur', wide: 0.94 }),
    text('text', TITLE_AT + 0.5, 3.5, { y: wide ? 0.62 : 0.56 }, { text: pl ? 'Otwarty film Blender Foundation' : 'An open film by the Blender Foundation', size: 0.044, color: '#c9cdd4' }),
    newClip('music', 'audio', { id: 'sample-score-0', mediaId: 'sample-score', start: 0, length: TRAILER_LENGTH, fadeOut: 1.6 }),
  ];
  project.markers = [{ id: 'sample-hit', t: TITLE_AT, color: '#4c8dff' }];
  project.media = [...FILM, 'score'].map((id) => sampleMedia(id, locale));
  project.format = { ...project.format, aspect, resolution: 1080, fps: 24 };
  return project;
}

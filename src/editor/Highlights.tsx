'use client';

/* Short clips out of a long recording: suggestions with their reasons, a preview of each, and export of several at once. */
import { useMemo, useState } from 'react';
import { suggestClips, type Energy, type Suggestion } from '@/lib/highlights';
import { sourceAt } from '@/lib/motion';
import { timecode, type Project } from '@/lib/project';
import { WINDOW } from '@/lib/silence';
import { captionClips } from '@/lib/captions';
import { endOf, totalLength } from '@/lib/timeline';
import { Button, Checkbox, IconButton, Segments, Switch } from '@/ui/ui';
import { useSession, type Session } from './session';

/** Loudness of the speech along the timeline. */
function energyOf(session: Session): Energy {
  const { project } = session;
  const values = new Float32Array(Math.ceil(totalLength(project) * 10) + 1);
  const music = new Set(project.tracks.filter((t) => t.kind === 'music').map((t) => t.id));
  for (const clip of project.clips) {
    const levels = clip.mediaId ? session.assets.get(clip.mediaId)?.levels : null;
    if (!levels || music.has(clip.trackId) || !clip.volume) continue;
    for (let i = Math.floor(clip.start * 10); i < endOf(clip) * 10; i += 1) {
      const at = Math.floor(sourceAt(clip, i / 10 - clip.start) / WINDOW);
      let sum = 0;
      for (let k = 0; k < 5; k += 1) sum += levels[at + k] ?? 0;
      values[i] = Math.max(values[i], (sum / 5) * clip.volume);
    }
  }
  return { step: 0.1, values };
}

const LENGTHS = { short: [6, 15], medium: [15, 35], long: [30, 60], longer: [55, 95] } as const;
type Length = keyof typeof LENGTHS;

export function HighlightPanel() {
  const session = useSession();
  const { project, say } = session;
  const { list, marks } = session.spoken();
  const total = totalLength(project);
  const [length, setLength] = useState<Length>(total < 40 ? 'short' : 'medium');
  const [out, setOut] = useState<string[]>([]);
  const [vertical, setVertical] = useState(true);
  const [captions, setCaptions] = useState(true);
  const loaded = session.loading === 0;
  const found = useMemo(() => {
    const [least, most] = LENGTHS[length];
    const fillers = new Set([...marks].filter(([, k]) => k !== 'phrase').map(([i]) => i));
    return suggestClips(list, fillers, energyOf(session), total, { least, most, count: 8 });
    // `list` changes with every edit of the timeline, `loaded` when the sound arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, length, total, loaded]);
  if (!session.talking()) return <><p className="note">{say('highLead')}</p><p className="note">{say('noSoundYet')}</p></>;
  const key = (s: Suggestion) => `${s.from.toFixed(1)}-${s.to.toFixed(1)}`;
  const chosen = found.filter((s) => !out.includes(key(s)));
  const send = () => {
    session.pause();
    // The captions are made once, in the frame the clips will have, and each clip is a range of the same project.
    const before = session.project;
    const framed: Project = vertical ? { ...before, format: { ...before.format, aspect: 'vertical' } } : before;
    const base = captions && list.length && !captionClips(before).length ? session.captioned(framed) : captions ? framed : { ...framed, clips: framed.clips.filter((c) => !c.caption) };
    session.send(chosen.map((s, i) => ({ ...base, name: `${before.name || say('part')} ${i + 1}`, range: { from: s.from, to: s.to } })));
    session.notify({ text: say('sentQueue') });
  };
  return (
    <>
      <p className="note">{say(list.length ? 'highLead' : 'highBySound')}</p>
      <Segments label={say('clipLength')} value={length} onChange={setLength} options={(Object.keys(LENGTHS) as Length[]).map((value) => ({ value, label: `${LENGTHS[value][0]}-${LENGTHS[value][1]} s` }))} />
      {!found.length && <p className="sum">{say('tooShort')}</p>}
      <ol className="high">
        {found.map((s, i) => (
          <li key={key(s)}>
            <Checkbox label={s.title ? `${s.title.slice(0, 90)}${s.title.length > 90 ? '...' : ''}` : `${say('part')} ${i + 1}`} on={!out.includes(key(s))} onChange={(on) => setOut((now) => (on ? now.filter((k) => k !== key(s)) : [...now, key(s)]))} />
            <p className="num">{timecode(s.from)} - {timecode(s.to)}, {Math.round(s.to - s.from)} s</p>
            <p className="note">{s.reasons.map((r) => say(`r_${r}`)).join(', ')}</p>
            <div><Button size={32} icon="play" onClick={() => session.playRange(s.from, s.to)}>{say('playPart')}</Button><IconButton icon="crop" label={say('keepPart')} onClick={() => session.edit((p) => ({ ...p, range: { from: s.from, to: s.to } }))} /></div>
          </li>
        ))}
      </ol>
      {found.length > 0 && (
        <div className="group">
          <Switch label={say('asVertical')} on={vertical} onChange={setVertical} />
          <Switch label={say('withCaptions')} on={captions && list.length > 0} disabled={!list.length} onChange={setCaptions} />
          <Button look="main" size={40} wide icon="download" disabled={!chosen.length} onClick={send}>{say('exportParts')} ({chosen.length})</Button>
          <p className="note">{say('notPromise')}</p>
        </div>
      )}
    </>
  );
}

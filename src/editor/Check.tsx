'use client';

/* The panel that checks a recording: what is good and what can be mended, and the recording as scenes and as stretches of speech.
   Parts: Rows of scenes or of speech. Unticked rows can be cut out of the film in one go.
   VoiceShape: The tone of a voice, shown with the sound of the selected clip and in this panel. */
import { useState } from 'react';
import { isNeutral } from '@/lib/grade';
import { timecode, type Clip } from '@/lib/project';
import { findingsOf, onTimeline, sceneCuts, voiceLimit, voiceSpans } from '@/lib/recording';
import { cutRanges, type Range } from '@/lib/silence';
import { mapClips } from '@/lib/timeline';
import { isPlain, PLAIN, sameVoice, VOICE_IDS, voiceOf, type Voice } from '@/lib/voice';
import { Icon } from '@/ui/Icon';
import { Button, IconButton, Segments, Select, Slider, Switch } from '@/ui/ui';
import { useSession, type Report } from './session';
import type { Key } from './strings';
import { WorkBar } from './WorkBar';

export function CheckPanel({ onFiles }: { onFiles: () => void }) {
  const session = useSession();
  const { project, say, work } = session;
  const used = project.media.filter((m) => m.kind !== 'image' && session.assets.has(m.id) && project.clips.some((c) => c.mediaId === m.id));
  const [picked, setPicked] = useState('');
  const chosen = session.media(session.clips[0])?.id ?? picked;
  const media = used.find((m) => m.id === chosen) ?? used.find((m) => !m.sample) ?? used.find((m) => m.id === session.talking()?.media.id) ?? used[0];
  if (!media) return <><p className="note">{say('checkFirst')}</p><Button look="main" size={40} wide icon="upload" onClick={onFiles}>{say('tidyDrop')}</Button></>;
  const report = session.reports.get(media.id);
  return (
    <>
      {used.length > 1 ? <Select label={say('whichOne')} value={media.id} options={used.map((m) => ({ value: m.id, label: m.name }))} onChange={(id) => (session.select([]), setPicked(id))} /> : <p className="who"><Icon name="media" size={18} /><b>{media.name}</b></p>}
      {work ? <WorkBar /> : !report && (
        <>
          <Button look="main" size={40} wide icon="search" onClick={() => void session.inspect(media.id)}>{say('checkNow')}</Button>
          <p className="note">{say('checkNote')}</p>
        </>
      )}
      {report && !work && <Results key={media.id} id={media.id} report={report} />}
    </>
  );
}

function Results({ id, report }: { id: string; report: Report }) {
  const session = useSession();
  const { project, say } = session;
  const media = project.media.find((m) => m.id === id)!;
  const { sound, frames } = report;
  const found = findingsOf(sound, frames, media);
  const [view, setView] = useState<'scenes' | 'voice'>(frames.length ? 'scenes' : 'voice');
  const [sense, setSense] = useState(0.5);
  const levels = session.assets.get(id)?.levels ?? null;
  const [limit, setLimit] = useState(() => (levels ? voiceLimit(levels) : -38));
  const [pause, setPause] = useState(0.7);
  const edges = sceneCuts(frames, sense).map((i) => report.edges.get(i) ?? frames[i].t);
  const scenes = [0, ...edges].map((from, i) => ({ from, to: edges[i] ?? media.duration }));
  const spoken = levels ? voiceSpans(levels, limit, pause) : [];
  const number = (finding: string) => {
    if (finding === 'loud' && sound?.lufs != null) return `${sound.lufs.toFixed(1)} LUFS`;
    if (finding === 'noise' && sound) return `${Math.round(sound.floor)} dB`;
    if (finding === 'clipped' && sound) return `${sound.peak.toFixed(1)} dB`;
    return finding === 'size' ? `${media.width} × ${media.height}` : '';
  };
  const own = project.clips.filter((c) => c.mediaId === id);
  const mended = (finding: string) => own.length > 0 && (finding === 'loud' ? project.loudness !== null : finding === 'noise' ? own.every((c) => c.clean) : own.every((c) => !isNeutral(c)));
  const open = found.some((f) => f.state === 'fix' && !mended(f.id));
  return (
    <>
      <div className="group">
        <ul className="found">
          {found.map((f) => ({ ...f, done: f.state === 'fix' && mended(f.id) })).map((f) => (
            <li key={f.id} data-state={f.done ? 'good' : f.state}>
              <Icon name={f.done || f.state === 'good' ? 'check' : 'help'} size={18} />
              <p><b>{say(`r_${f.id}` as Key)}</b><span>{f.done ? `${say(`r_${f.id}_${f.says}` as Key)}, ${say('nowMended')}` : say(`r_${f.id}_${f.says}` as Key)}</span></p>
              <span className="num">{number(f.id)}</span>
            </li>
          ))}
        </ul>
        <Button look={open ? 'main' : 'plain'} size={40} wide icon="wand" onClick={() => void session.improve(id)}>{say('mendAll')}</Button>
        <p className="note">{say('mendNote')}</p>
      </div>
      {sound && (
        <div className="group">
          <h3>{say('voiceSound')}</h3>
          <VoicePicker voice={project.clips.find((c) => c.mediaId === id)?.voice ?? null} onChange={(voice) => session.edit((p) => mapClips(p, p.clips.filter((c) => c.mediaId === id).map((c) => c.id), (c) => ({ ...c, voice })))} />
        </div>
      )}
      <div className="group">
        {frames.length > 0 && spoken.length > 0 && <Segments label={say('divide')} value={view} onChange={setView} options={[{ value: 'scenes', label: `${say('scenes')} (${scenes.length})` }, { value: 'voice', label: `${say('speech')} (${spoken.length})` }]} />}
        {view === 'scenes' ? <Slider label={say('sense')} value={sense} min={0} max={1} scale={100} unit="%" reset={0.5} onChange={setSense} /> : (
          <>
            <Slider label={say('louder')} value={limit} min={-60} max={-15} step={1} unit=" dB" onChange={setLimit} />
            <Slider label={say('longer')} value={pause} min={0.2} max={3} step={0.1} digits={1} unit=" s" reset={0.7} onChange={setPause} />
          </>
        )}
        <Parts key={`${view} ${view === 'scenes' ? sense : `${limit} ${pause}`}`} id={id} parts={view === 'scenes' ? scenes : spoken} whole={view === 'scenes' ? media.duration : null} />
        {view === 'voice' && <p className="note">{say('speechNote')}</p>}
      </div>
      <Button size={32} icon="undo" onClick={() => void session.inspect(id)}>{say('checkAgain')}</Button>
    </>
  );
}

function Parts({ id, parts, whole }: { id: string; parts: Range[]; whole: number | null }) {
  const session = useSession();
  const { project, say } = session;
  const [off, setOff] = useState<number[]>([]);
  const total = project.media.find((m) => m.id === id)!.duration;
  const at = (range: Range) => onTimeline(project, id, [range])[0];
  const cut = (ranges: Range[]) => {
    const seen = onTimeline(project, id, ranges);
    if (!seen.length) return session.notify({ text: say('goneAlready') });
    session.pause();
    session.edit((p) => cutRanges(p, seen));
    session.seek(0);
    session.notify({ text: say('partsCut'), action: { label: say('undo'), run: () => session.undo() } });
  };
  const between = parts.reduce<Range[]>((out, part, i) => [...out, { from: parts[i - 1]?.to ?? 0, to: part.from }], []).concat({ from: parts.at(-1)?.to ?? 0, to: total }).filter((r) => r.to - r.from > 0.05);
  const divide = () => {
    const before = project.clips.length;
    session.divide(id, parts.flatMap((p) => [p.from, p.to]));
    const made = session.project.clips.length - before;
    session.notify(made ? { text: `${say('divided')} ${made}`, action: { label: say('undo'), run: () => session.undo() } } : { text: say('dividedAlready') });
  };
  if (!parts.length) return <p className="note">{say('noSpeech')}</p>;
  return (
    <>
      <ol className="parts">
        {parts.map((part, i) => {
          const here = at(part);
          return (
            <li key={part.from} data-off={off.includes(i) || undefined}>
              <label className="chk"><input type="checkbox" checked={!off.includes(i)} disabled={!here} onChange={() => setOff(off.includes(i) ? off.filter((n) => n !== i) : [...off, i])} /><span className="num">{timecode(part.from)} – {timecode(part.to)}</span></label>
              <span className="num">{(part.to - part.from).toFixed(1)} s</span>
              <IconButton icon="play" size={32} label={`${say('play')} ${timecode(part.from)}`} disabled={!here} onClick={() => session.playRange(here!.from, here!.to)} />
            </li>
          );
        })}
      </ol>
      <Button look="main" size={40} wide icon="split" disabled={whole !== null && parts.length < 2} onClick={divide}>{say(whole === null ? 'divideSpeech' : 'divideScenes')}</Button>
      {whole === null && <Button wide icon="ripple" disabled={!between.length} onClick={() => cut(between)}>{say('onlySpeech')}</Button>}
      <Button wide icon="trash" disabled={!off.length || off.length === parts.length} onClick={() => (cut(off.map((i) => parts[i])), setOff([]))}>{say('dropParts')}{off.length ? ` (${off.length})` : ''}</Button>
    </>
  );
}

function VoicePicker({ voice, onChange }: { voice: Voice | null; onChange: (voice: Voice | null) => void }) {
  const { say } = useSession();
  return (
    <div className="chips">
      <Button size={32} aria-pressed={isPlain(voice)} onClick={() => onChange(null)}>{say('v_none')}</Button>
      {VOICE_IDS.map((id) => <Button key={id} size={32} aria-pressed={Boolean(voice) && sameVoice(voice!, voiceOf(id))} onClick={() => onChange(voiceOf(id))}>{say(`v_${id}`)}</Button>)}
    </div>
  );
}

export function VoiceShape({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say, project } = session;
  const voice = clip.voice ?? PLAIN;
  const [open, setOpen] = useState(false);
  const change = (values: Partial<Voice>, tag: string) => session.editClips((c) => ({ ...c, voice: { ...PLAIN, ...c.voice, ...values } }), `voice ${tag}`);
  const slider = (name: 'low' | 'mid' | 'high') => <Slider label={say(`v_${name}s`)} value={voice[name]} min={-12} max={12} step={0.5} digits={1} unit=" dB" reset={0} onChange={(v) => change({ [name]: v }, name)} />;
  const share = (name: 'press' | 'soft' | 'room' | 'echo') => <Slider label={say(`v_${name}`)} value={voice[name]} min={0} max={1} scale={100} unit="%" reset={0} onChange={(v) => change({ [name]: v }, name)} />;
  const others = project.clips.filter((c) => c.mediaId === clip.mediaId && c.id !== clip.id);
  return (
    <div className="group">
      <h3>{say('voiceSound')}</h3>
      <VoicePicker voice={clip.voice} onChange={(next) => session.editClips((c) => ({ ...c, voice: next }))} />
      <Switch label={say('ownVoice')} on={open} onChange={setOpen} />
      {open && (
        <>
          {slider('low')}{slider('mid')}{slider('high')}
          {share('press')}{share('soft')}{share('room')}{share('echo')}
          <Slider label={say('v_pitch')} value={voice.pitch} min={-8} max={8} step={1} reset={0} onChange={(pitch) => change({ pitch }, 'pitch')} />
          <Segments label={say('v_band')} value={voice.band} onChange={(band) => change({ band }, 'band')} options={(['full', 'radio', 'phone'] as const).map((value) => ({ value, label: say(`b_${value}`) }))} />
        </>
      )}
      {others.length > 0 && <Button size={32} onClick={() => (session.edit((p) => mapClips(p, others.map((c) => c.id), (c) => ({ ...c, voice: clip.voice, clean: clip.clean, gate: clip.gate }))), session.notify({ text: say('sameDone') }))}>{say('sameSound')}</Button>}
    </div>
  );
}

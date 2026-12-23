'use client';

/* From a raw recording to a finished clip: what to do with it, one press, and what came out. */
import { useState } from 'react';
import { fileSize, timecode, type Locale } from '@/lib/project';
import { endOf, totalLength } from '@/lib/timeline';
import { Icon } from '@/ui/Icon';
import { Button, Checkbox, Segments } from '@/ui/ui';
import { useSession, type Chores } from './session';
import { useModel, WordSource } from './Talk';
import { WorkBar } from './WorkBar';

const ALL: Chores = { words: true, fillers: true, pauses: true, noise: true, level: true, vertical: true, captions: true };

export function Tidy({ onFiles, onClose, onExport }: { onFiles: () => void; onClose: () => void; onExport: () => void }) {
  const session = useSession();
  const { project, say, locale } = session;
  const [chores, setChores] = useState<Chores>(ALL);
  const [language, setLanguage] = useState<Locale>(locale);
  const [bring, setBring] = useState(false);
  const [done, setDone] = useState<{ was: number; is: number; lines: number } | null>(null);
  const [before, setBefore] = useState(project);
  const [busy, setBusy] = useState(false);
  const [model] = useModel('speech');
  const found = session.talking();
  const has = session.spoken().list.length > 0;
  const canListen = model?.state === 'ready' || model?.state === 'offered';
  const willHaveWords = has || (canListen && chores.words);

  if (busy) return <div className="stack tidy"><p>{say('tidying')}</p><WorkBar /></div>;
  if (session.loading > 0) return <p className="tidy-load" role="status"><i className="spin" />{say('opening')}</p>;
  if (done) {
    return (
      <div className="stack tidy">
        <p className="tidy-sum" role="status"><Icon name="check" size={20} /><b>{say('tidyDone')}</b></p>
        <dl className="tidy-was"><div><dt>{say('tidyWas')}</dt><dd className="num">{timecode(done.was)}</dd></div><div><dt>{say('tidyIs')}</dt><dd className="num">{timecode(done.is)}</dd></div>{done.lines > 0 && <div><dt>{say('captions')}</dt><dd className="num">{done.lines}</dd></div>}</dl>
        <div className="row-end">
          <Button size={44} icon="undo" onClick={() => (session.edit(() => before), setDone(null))}>{say('undo')}</Button>
          <Button size={44} icon="play" onClick={() => (onClose(), session.seek(0), void session.toggle())}>{say('look')}</Button>
          <Button look="main" size={44} icon="download" onClick={onExport}>{say('export')}</Button>
        </div>
      </div>
    );
  }
  if (!found) {
    return (
      <div className="stack tidy">
        <p>{say(project.clips.length ? 'noSoundYet' : 'tidyFirst')}</p>
        <Button look="main" size={44} wide icon="upload" onClick={onFiles}>{say('tidyDrop')}</Button>
        <p className="note">{say('dropNote')}</p>
      </div>
    );
  }
  const row = (id: keyof Chores, needs = false) => <Checkbox key={id} label={say(`d_${id}`)} on={chores[id] && (!needs || willHaveWords)} disabled={needs && !willHaveWords} onChange={(on) => setChores({ ...chores, [id]: on })} />;
  const go = async () => {
    setBefore(session.project);
    setBusy(true);
    const was = totalLength(session.project);
    const finished = await session.tidy({ ...chores, words: chores.words && !has && canListen, fillers: chores.fillers && willHaveWords, captions: chores.captions && willHaveWords }, language);
    setBusy(false);
    if (finished) setDone({ was, is: totalLength(session.project), lines: session.project.clips.filter((c) => c.caption).length });
  };
  const length = Math.max(0, ...project.clips.filter((c) => c.mediaId === found.media.id).map(endOf));
  return (
    <div className="stack tidy">
      <p className="tidy-file"><Icon name="media" /><b>{found.media.name}</b><span className="num">{timecode(length)}</span></p>
      <div className="tidy-words">
        {has ? <p><Icon name="check" />{say('haveWords')}</p> : canListen ? (
          <>
            {row('words')}
            {chores.words && <Segments label={say('spokenLang')} value={language} onChange={setLanguage} options={[{ value: 'pl', label: say('pl') }, { value: 'en', label: say('en') }]} />}
            {model.state === 'offered' && <p className="note">{say('modelNote')} {fileSize(model.bytes)}.</p>}
          </>
        ) : model && (
          <>
            <p className="note">{say('needsWordsNow')}</p>
            {bring ? <WordSource short onDone={() => setBring(false)} /> : <Button icon="text" onClick={() => setBring(true)}>{say('tidyMore')}</Button>}
          </>
        )}
      </div>
      <div className="tidy-list">
        {row('fillers', true)}{row('pauses')}{row('noise')}{row('level')}{row('vertical')}{row('captions', true)}
      </div>
      <Button look="main" size={44} wide icon="wand" onClick={() => void go()}>{say('doTidy')}</Button>
      <p className="note">{say('tidyLead')}</p>
    </div>
  );
}

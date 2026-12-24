'use client';

/* The parts of the editor that the home page shows: the words, the picture and the timeline of the sample, all of them working. */
import { useEffect, useMemo, useRef, useState } from 'react';
import './editor.css';
import { CAPTION_STYLE_IDS, CAPTION_STYLES, styleOf } from '@/lib/caption-styles';
import { captionClips } from '@/lib/captions';
import { frameCode, type Locale } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { Icon } from '@/ui/Icon';
import { Button, IconButton, Toast, useToast } from '@/ui/ui';
import { Session, SessionContext, useSession, useTime } from './session';
import { Stage } from './Stage';
import { TalkPanel } from './Talk';
import { Timeline } from './Timeline';

export function Demo({ locale, onReady }: { locale: Locale; onReady: () => void }) {
  const session = useMemo(() => new Session(locale), [locale]);
  useEffect(() => {
    // Nothing done here is written among the projects of the visitor.
    session.keeps = false;
    void session.begin(true).then(() => (session.seek(0.9), onReady()));
    return () => session.player.destroy();
    // `onReady` is a new function on every render and is only needed once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  return <SessionContext value={session}><Bench /></SessionContext>;
}

function Bench() {
  const session = useSession();
  const { project, say } = session;
  const [note, setNote] = useToast();
  session.notify = setNote;
  const node = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
  const { fps } = project.format;
  const time = useTime(1 / fps);
  const { playing } = session.player;
  const worn = captionClips(project)[0]?.text;
  const look = (worn && styleOf(worn)) || 'spotlight';
  const next = () => session.caption({ ...CAPTION_STYLES[CAPTION_STYLE_IDS[(CAPTION_STYLE_IDS.indexOf(look) + 1) % CAPTION_STYLE_IDS.length]], text: '' });
  useEffect(() => {
    const query = matchMedia('(max-width: 859px)');
    const read = () => setPhone(query.matches);
    read();
    query.addEventListener('change', read);
    // Out of sight it stops, so the page never keeps talking from below.
    const watch = new IntersectionObserver(([entry]) => !entry.isIntersecting && session.pause());
    watch.observe(node.current!);
    return () => {
      query.removeEventListener('change', read);
      watch.disconnect();
    };
  }, [session]);
  return (
    <div ref={node} className="bench" role="region" aria-label={say('h1')}>
      <section className="bench-w" aria-label={say('transcript')}>
        <div className="side-h"><h2>{say('transcript')}</h2><span><IconButton icon="undo" label={say('undo')} disabled={!session.history.past.length} onClick={() => session.undo()} /><IconButton icon="redo" label={say('redo')} disabled={!session.history.future.length} onClick={() => session.redo()} /></span></div>
        <div className="side-b stack"><TalkPanel /></div>
      </section>
      <div className="viewer">
        <Stage onFiles={() => undefined} />
        <div className="transport">
          <p className="clock num"><b>{frameCode(time, fps)}</b><span>{frameCode(totalLength(project), fps)}</span></p>
          <div className="keys"><button type="button" className="play" aria-label={say(playing ? 'pause' : 'play')} onClick={() => void session.toggle()}><Icon name={playing ? 'pause' : 'play'} size={22} /></button></div>
          <div className="ends"><Button size={32} icon="captions" aria-label={`${say('captions')}, ${say('style')}: ${say(`c_${look}`)}`} onClick={next}>{say(`c_${look}`)}</Button></div>
        </div>
      </div>
      {!phone && <Timeline phone={false} onEdit={() => undefined} />}
      <Toast note={note} close={say('close')} onClose={() => setNote(null)} />
    </div>
  );
}

'use client';

/*
 * The guided tour: seven things done on the sample film, one after another. A light stands on the control that a step is about,
 * the rest of the editor stays usable (a phone shows the tools of a marked clip in the same bar, so a step about the bar lets the clip go first), and a step is ticked off when it has really been done, not when somebody pressed Next.
 * A sheet of the phone would cover the light, so there the step only points at the tool that opens it.
 * The step decides once, when it begins.
 * Panels open and rows move while a step is on, so the light follows its control.
 * TourInvite: Offered once, on the first visit with a film already on the timeline. It takes no focus and
 * covers no control.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clamp } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { Icon } from '@/ui/Icon';
import { Button, IconButton } from '@/ui/ui';
import { useSession, type PanelId, type Session } from './session';
import type { Key } from './strings';

type Step = { id: 'play' | 'word' | 'pause' | 'split' | 'looks' | 'make' | 'export'; at: [wide: string, phone: string]; panel?: PanelId | null; before?: (session: Session) => void; done: (session: Session, first: Mark) => boolean };
type Mark = { length: number; clips: number; style: string };

const captions = (session: Session) => session.project.clips.find((c) => c.caption)?.text;
const mark = (session: Session): Mark => ({ length: totalLength(session.project), clips: session.project.clips.length, style: JSON.stringify([captions(session)?.style, captions(session)?.font, captions(session)?.color, captions(session)?.accent]) });
const shorter = (session: Session, first: Mark) => totalLength(session.project) < first.length - 0.05;
const dialog = (name: string) => Boolean(document.querySelector(`dialog[open] ${name}`));

const STEPS: Step[] = [
  { id: 'play', at: ['.transport .play', '.transport .play'], panel: null, done: (s) => s.player.playing },
  { id: 'word', at: ['.side.left', '.words-dock'], panel: 'transcript', before: (s) => (s.pause(), s.seek(1.5)), done: shorter },
  { id: 'pause', at: ['.talk-text', '.words-dock'], panel: 'transcript', done: shorter },
  { id: 'split', at: ['.tl', '.tl'], panel: null, before: (s) => (s.pause(), s.seek(23)), done: (s, first) => mark(s).clips > first.clips },
  { id: 'looks', at: ['.side.left', '[data-tool=captions]'], panel: 'captions', before: (s) => (s.select([]), s.seek(20)), done: (s, first) => mark(s).style !== first.style },
  { id: 'make', at: ['[data-tool=tidy]', '[data-tool=tidy]'], panel: null, before: (s) => s.select([]), done: () => dialog('.tidy') },
  { id: 'export', at: ['.top .b-main', '.top .b-main'], panel: null, done: () => dialog('.go') },
];
const SEEN = 'reelcut:tour';
export const tourSeen = () => {
  try {
    return localStorage.getItem(SEEN) !== null;
  } catch {
    return true;
  }
};
export const setTourSeen = () => {
  try {
    localStorage.setItem(SEEN, '1');
  } catch {
    /* Private mode: the invitation comes back next time. */
  }
};

export function Tour({ narrow, onPanel, onClose }: { narrow: boolean; onPanel: (id: PanelId | null) => void; onClose: () => void }) {
  const session = useSession();
  const { say } = session;
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(false);
  const [spot, setSpot] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const first = useRef<Mark>(mark(session));
  const card = useRef<HTMLElement>(null);
  const [place, setPlace] = useState({ left: 16, top: 16 });
  const step = STEPS[at];

  useEffect(() => {
    setDone(false);
    onPanel(narrow && step.panel !== 'transcript' ? null : (step.panel ?? null));
    step.before?.(session);
    first.current = mark(session);
    card.current?.querySelector<HTMLElement>('h2')?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, narrow]);

  useLayoutEffect(() => {
    let id = 0;
    let last = '';
    const follow = () => {
      id = requestAnimationFrame(follow);
      if (!done && step.done(session, first.current)) setDone(true);
      const box = document.querySelector(step.at[narrow ? 1 : 0])?.getBoundingClientRect();
      const own = card.current?.getBoundingClientRect();
      if (!box?.width || !own) return;
      const now = [box.x, box.y, box.width, box.height, own.width, own.height, innerWidth, innerHeight].map(Math.round).join();
      if (now === last) return;
      last = now;
      setSpot({ x: box.x - 6, y: box.y - 6, w: box.width + 12, h: box.height + 12 });
      const [w, h, gap] = [own.width, own.height, 18];
      const spots = [
        { left: box.right + gap, top: box.top + Math.min(24, box.height / 2 - 20) },
        { left: box.left + box.width / 2 - w / 2, top: box.top - h - gap },
        { left: box.left + box.width / 2 - w / 2, top: box.bottom + gap },
        { left: box.left - w - gap, top: box.top },
      ];
      const fits = spots.find((p) => p.left >= 8 && p.top >= 8 && p.left + w <= innerWidth - 8 && p.top + h <= innerHeight - 8);
      const roomy = spots.find((p, i) => (i === 1 || i === 2) && p.top >= 8 && p.top + h <= innerHeight - 8);
      const best = fits ?? roomy ?? { left: innerWidth - w - 16, top: 64 };
      setPlace({ left: clamp(best.left, 8, Math.max(8, innerWidth - w - 8)), top: clamp(best.top, 8, Math.max(8, innerHeight - h - 8)) });
    };
    follow();
    return () => cancelAnimationFrame(id);
  }, [session, step, narrow, done]);

  const end = () => (setTourSeen(), onClose());
  const last = at === STEPS.length - 1;
  return (
    <div className="tour" onKeyDown={(event) => event.key === 'Escape' && (event.stopPropagation(), end())}>
      {spot && <i className="tour-light" style={{ width: spot.w, height: spot.h, transform: `translate(${spot.x}px, ${spot.y}px)` }} />}
      <section ref={card} className="tour-card" aria-label={say('tour')} style={{ transform: `translate(${place.left}px, ${place.top}px)` }}>
        <header><p className="num">{at + 1} / {STEPS.length}</p><IconButton icon="close" label={say('tourEnd')} onClick={end} /></header>
        <h2 tabIndex={-1}>{say(`t_${step.id}` as Key)}</h2>
        <p>{say(`t_${step.id}_b` as Key)}</p>
        <p className="tour-do" data-done={done || undefined} role="status"><Icon name={done ? 'check' : 'arrow'} size={18} />{done ? say('tourDone') : say(`t_${step.id}_d` as Key)}</p>
        <div className="tour-n">
          <span className="tour-dots" aria-hidden="true">{STEPS.map((s, i) => <i key={s.id} data-on={i <= at || undefined} />)}</span>
          {at > 0 && <Button size={36} look="quiet" onClick={() => setAt(at - 1)}>{say('tourBack')}</Button>}
          <Button size={36} look={done ? 'main' : 'plain'} onClick={() => (last ? end() : setAt(at + 1))}>{say(last ? 'tourFinish' : 'tourNext')}</Button>
        </div>
      </section>
    </div>
  );
}

export function TourInvite({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  const { say } = useSession();
  return (
    <aside className="tour-ask" aria-label={say('tour')}>
      <p><b>{say('tourAsk')}</b>{say('tourAskB')}</p>
      <Button size={36} look="main" onClick={onStart}>{say('tourStart')}</Button>
      <Button size={36} look="quiet" onClick={() => (setTourSeen(), onLater())}>{say('tourNo')}</Button>
    </aside>
  );
}

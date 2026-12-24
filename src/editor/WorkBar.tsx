'use client';

/* Progress of a long job: what is happening, how far it is, how long it will take and a way to stop it. */
import { Button } from '@/ui/ui';
import { useSession } from './session';

export function WorkBar() {
  const session = useSession();
  const { work, say } = session;
  if (!work) return null;
  const { left } = work;
  const time = left === null ? null : left < 60 ? `${Math.max(1, Math.round(left))} s` : `${Math.round(left / 60)} min`;
  return (
    <div className="work">
      <p><b role="status">{say(work.name)}</b><span className="num">{work.share === null ? '' : `${Math.round(work.share * 100)}%`}{time && `, ${time} ${say('timeLeft')}`}</span></p>
      <div className="bar" data-open={work.share === null} role="progressbar" aria-label={say(work.name)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={work.share === null ? undefined : Math.round(work.share * 100)}><i key={work.name} style={{ width: `${(work.share ?? 0.3) * 100}%` }} /></div>
      {work.name === 'listening' && time === null && <p className="note">{say('firstPart')}</p>}
      {work.stop && <Button size={32} onClick={work.stop}>{say('cancel')}</Button>}
    </div>
  );
}

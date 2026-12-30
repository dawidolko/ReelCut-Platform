'use client';

/* What a panel that works on speech shows before there is any: what it is for, and three ways to give it a voice. */
import { Button } from '@/ui/ui';
import { useSession } from './session';

export function NeedVoice({ lead }: { lead: string }) {
  const session = useSession();
  const { say } = session;
  if (session.loading > 0) return <p className="tidy-load" role="status"><i className="spin" />{say('opening')}</p>;
  return (
    <div className="stack">
      <p className="note">{lead}</p>
      <Button look="main" size={40} wide icon="upload" onClick={() => session.pick()}>{say('tidyDrop')}</Button>
      <Button size={40} wide icon="record" onClick={() => session.set({ panel: 'record' })}>{say('recordOwn')}</Button>
      <button type="button" className="shot shot-try" onClick={async () => (await session.save(), await session.begin(true))}>
        <img src="/sample/count.webp" alt="" width="256" height="144" loading="lazy" />
        <span><b>{say('openSample')}</b>{say('trySpeech')}</span>
      </button>
    </div>
  );
}

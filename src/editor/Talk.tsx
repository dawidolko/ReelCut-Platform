'use client';

/* Editing by text: the words of the recording beside the picture. Deleting a word cuts the film. */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as Press } from 'react';
import { parseSubtitles } from '@/lib/captions';
import { fileSize, timecode, type Locale } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { correctWord, longPauses, paragraphs, rangesFor, restoreCut, setSpeaker, type Cut, type MarkKind, type Spoken } from '@/lib/transcript';
import { Icon } from '@/ui/Icon';
import { Button, Field, IconButton, Menu, Segments } from '@/ui/ui';
import { download } from './engine/export';
import { modelState, type ModelState } from './engine/models';
import { useSession } from './session';
import type { Key, Say } from './strings';
import { WorkBar } from './WorkBar';

const plain = (text: string) => text.toLocaleLowerCase('pl').replace(/[^\p{L}\p{N}]/gu, '');
const wordsName = (n: number, say: Say) => say(n === 1 ? 'wordsOne' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'wordsFew' : 'wordsMany');

export function useModel(job: 'speech' | 'person'): [ModelState | null, () => void] {
  const [state, setState] = useState<ModelState | null>(null);
  const read = useCallback(() => void modelState(job).then(setState), [job]);
  useEffect(read, [read]);
  return [state, read];
}

/** The ways to get words: the model on the device, pasted text, or subtitles made elsewhere. */
export function WordSource({ short, onDone }: { short?: boolean; onDone?: () => void }) {
  const session = useSession();
  const { say, locale } = session;
  const [language, setLanguage] = useState<Locale>(locale);
  const [draft, setDraft] = useState<string | null>(null);
  const [model, again] = useModel('speech');
  const file = useRef<HTMLInputElement>(null);
  const found = session.talking();
  if (!found) return <p className="note">{say('noSoundYet')}</p>;
  if (session.work) return <WorkBar />;
  const ready = model?.state === 'ready';
  const load = async () => {
    const ok = await session.getModel();
    again();
    if (ok && (await session.listen(language))) onDone?.();
  };
  return (
    <div className="stack">
      {!short && <p className="talk-src"><span>{say('spokenIn')}</span><b>{found.media.name}</b><span className="num">{timecode(found.media.duration)}</span></p>}
      <Segments label={say('spokenLang')} value={language} onChange={setLanguage} options={[{ value: 'pl', label: say('pl') }, { value: 'en', label: say('en') }]} />
      {ready && <Button look="main" size={40} wide icon="mic" onClick={async () => (await session.listen(language)) && onDone?.()}>{say('listenNow')}</Button>}
      {model?.state === 'offered' && <><Button look="main" size={40} wide icon="download" onClick={() => void load()}>{say('loadModel')} ({fileSize(model.bytes)})</Button><p className="note">{say('modelNote')}</p></>}
      {model && <p className="note">{say(model.state === 'absent' ? 'noModel' : 'orOwn')}</p>}
      {draft === null ? (
        <div className="row2"><Button icon="text" onClick={() => setDraft('')}>{say('pasteWords')}</Button><Button icon="upload" onClick={() => file.current?.click()}>SRT, VTT</Button></div>
      ) : (
        <div className="group">
          <Field label={say('pasteWords')} note={say('pasteWordsNote')}><textarea className="inp" rows={7} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus /></Field>
          <div className="row2"><Button look="main" disabled={!draft.trim()} onClick={() => (session.layText(draft, language), setDraft(null), onDone?.())}>{say('layIt')}</Button><Button onClick={() => setDraft(null)}>{say('cancel')}</Button></div>
        </div>
      )}
      <input ref={file} type="file" accept=".srt,.vtt,text/vtt" hidden onChange={async (event) => {
        const chosen = event.target.files?.[0];
        event.target.value = '';
        if (!chosen) return;
        const lines = parseSubtitles(await chosen.text());
        if (!lines.length) return session.notify({ text: say('noLines') });
        session.layLines(lines, language);
        onDone?.();
      }} />
    </div>
  );
}

const NOTHING: number[] = [];
type ParaProps = { words: Spoken[]; from: number; marks: Map<number, MarkKind>; pauses: Set<number>; picked: [number, number] | null; hits: number[]; hit: number; cuts: Map<number, Cut>; back: string; onBack: (cut: Cut) => void };

/** One paragraph. It renders again only when something inside it changes, so an hour of speech stays quick. */
const Paragraph = memo(function Paragraph({ words, from, marks, pauses, picked, hits, hit, cuts, back, onBack }: ParaProps) {
  return (
    <p className="talk-p">
      {words.map((word, k) => {
        const i = from + k;
        const cut = cuts.get(i);
        const on = picked && i >= picked[0] && i <= picked[1];
        const next = words[k + 1];
        return (
          <span key={word.id + word.clipId}>
            {cut && <button type="button" className="talk-cut" tabIndex={-1} aria-label={`${back}: ${cut.words.map((w) => w.text).join(' ')}`} title={cut.words.map((w) => w.text).join(' ')} onPointerDown={(e) => e.stopPropagation()} onClick={() => onBack(cut)}><Icon name="undo" size={12} /></button>}
            <span data-w={i} className={`w${on ? ' on' : ''}${marks.has(i) ? ` m-${marks.get(i)}` : ''}${hits.includes(i) ? ' hit' : ''}${hit === i ? ' at' : ''}`}>{word.text}</span>
            {pauses.has(i) && next && <i className="talk-pause num">{(next.at - word.until).toFixed(1)} s</i>}{' '}
          </span>
        );
      })}
    </p>
  );
}, (a, b) => a.words.length === b.words.length && a.from === b.from && a.picked?.[0] === b.picked?.[0] && a.picked?.[1] === b.picked?.[1] && a.hits === b.hits && a.hit === b.hit && a.marks === b.marks && a.pauses === b.pauses && a.cuts === b.cuts && a.words.every((w, i) => w === b.words[i]));

export function TalkPanel() {
  const session = useSession();
  const { project, say } = session;
  const { list, marks } = session.spoken();
  const area = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<[anchor: number, head: number] | null>(null);
  const [query, setQuery] = useState('');
  const [hitAt, setHitAt] = useState(0);
  const [fix, setFix] = useState<string | null>(null);
  const [naming, setNaming] = useState<{ speaker: number; mediaId: string; value: string } | null>(null);
  const [off, setOff] = useState<string[]>(['phrase']);

  const groups = useMemo(() => paragraphs(list), [list]);
  const pauseRanges = useMemo(() => longPauses(list), [list]);
  const pauses = useMemo(() => new Set(off.includes('pauses') ? [] : list.flatMap((w, i) => (list[i + 1] && list[i + 1].at - w.until >= 0.7 ? [i] : []))), [list, off]);
  const shown = useMemo(() => new Map([...marks].filter(([, kind]) => !off.includes(kind))), [marks, off]);
  const cuts = useMemo(() => {
    const at = new Map<number, Cut>();
    for (const cut of session.cuts()) {
      const i = list.findIndex((w) => w.at >= cut.at - 0.02);
      if (i >= 0) at.set(i, cut);
    }
    return at;
    // The cuts belong to the project as a whole.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, project.clips]);
  const hits = useMemo(() => {
    const wanted = query.split(/\s+/).map(plain).filter(Boolean);
    return wanted.length ? list.flatMap((_, i) => (wanted.every((q, k) => (k === wanted.length - 1 ? plain(list[i + k]?.text ?? '').startsWith(q) : plain(list[i + k]?.text ?? '') === q)) ? [i] : [])) : NOTHING;
  }, [query, list]);

  useEffect(() => setPicked(null), [list]);
  const show = (i: number) => area.current?.querySelector(`[data-w="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  const goHit = (by: number) => {
    if (!hits.length) return;
    const next = (hitAt + by + hits.length) % hits.length;
    setHitAt(next);
    session.seek(list[hits[next]].at + 0.01);
    show(hits[next]);
  };
  // The word being spoken is marked straight on the page: during playback nothing is rendered again.
  useEffect(() => {
    let last: Element | null = null;
    const mark = () => {
      const { time } = session;
      let [low, high] = [0, list.length - 1];
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (list[middle].at <= time + 0.02) low = middle;
        else high = middle - 1;
      }
      const node = list.length && list[low].at <= time + 0.02 && time < list[low].until + 0.4 ? (area.current?.querySelector(`[data-w="${low}"]`) ?? null) : null;
      if (node === last) return;
      last?.classList.remove('say');
      node?.classList.add('say');
      last = node;
      if (session.player.playing) node?.scrollIntoView({ block: 'nearest' });
    };
    mark();
    return session.watchTime(mark);
  }, [session, list]);

  if (!list.length) return <><p className="note">{say('talkLead')}</p><WordSource /></>;

  const range: [number, number] | null = picked && [Math.min(...picked), Math.max(...picked)];
  const count = (kind: MarkKind) => [...marks.values()].filter((k) => k === kind).length;
  const kinds: { id: MarkKind | 'pauses'; name: Key; n: number }[] = [{ id: 'filler', name: 'k_filler', n: count('filler') }, { id: 'repeat', name: 'k_repeat', n: count('repeat') }, { id: 'phrase', name: 'k_phrase', n: count('phrase') }, { id: 'pauses', name: 'k_pauses', n: pauseRanges.length }];
  const marked = kinds.reduce((sum, k) => sum + (off.includes(k.id) ? 0 : k.n), 0);

  const cut = (indexes: number[]) => {
    const seconds = rangesFor(list, indexes).reduce((sum, r) => sum + r.to - r.from, 0);
    session.cutPicked(indexes);
    session.notify({ text: `${say('cutDone')} ${seconds.toFixed(1)} s.`, action: { label: say('undo'), run: () => session.undo() } });
    area.current?.focus({ preventScroll: true });
  };
  const cutRange = () => range && cut(Array.from({ length: range[1] - range[0] + 1 }, (_, i) => range[0] + i));
  const cutAll = () => {
    // Pauses first: their times belong to the words as they are now.
    const before = session.project;
    const was = totalLength(before);
    if (!off.includes('pauses')) session.cutPauses();
    session.cutMarked((['filler', 'repeat', 'phrase'] as const).filter((k) => !off.includes(k)));
    if (session.project !== before) session.notify({ text: `${say('cutDone')} ${(was - totalLength(session.project)).toFixed(1)} s.`, action: { label: say('undo'), run: () => session.edit(() => before) } });
  };
  const indexAt = (event: { clientX: number; clientY: number }) => {
    const node = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-w]');
    return node ? Number(node.dataset.w) : null;
  };
  const press = (event: Press) => {
    if (event.button) return;
    const i = indexAt(event);
    if (i === null) return setPicked(null);
    session.pause();
    setFix(null);
    const anchor = event.shiftKey && picked ? picked[0] : i;
    setPicked([anchor, i]);
    session.seek(list[i].at + 0.01);
    // On touch a drag scrolls the text; the selection grows with a second press.
    if (event.pointerType === 'touch') return void (picked && i !== picked[1] && !event.shiftKey && Math.abs(i - picked[1]) < 40 && Math.min(...picked) !== i && setPicked([picked[0], i]));
    const move = (e: PointerEvent) => {
      const to = indexAt(e);
      if (to !== null) setPicked([anchor, to]);
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  };
  const key = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    const run = (work: () => void) => (event.preventDefault(), event.stopPropagation(), work());
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[event.key];
    if (by && !event.altKey) {
      return run(() => {
        const head = Math.max(0, Math.min(list.length - 1, (picked?.[1] ?? -1) + by));
        setPicked([event.shiftKey && picked ? picked[0] : head, head]);
        session.pause();
        session.seek(list[head].at + 0.01);
        show(head);
      });
    }
    if ((event.key === 'Delete' || event.key === 'Backspace') && range) return run(cutRange);
    if (event.key === 'Enter' && range) return run(() => setFix(list[range[0]].text));
    if (event.key === 'Escape' && range) return run(() => setPicked(null));
  };

  const first = range ? list[range[0]] : null;
  const transcript = project.transcripts[list[0].mediaId];
  const nameOf = (mediaId: string, n: number) => project.transcripts[mediaId]?.speakers[n] || `${say('speaker')} ${n + 1}`;
  const many = groups.some((g) => g.speaker > 0) || transcript.speakers.some(Boolean);
  const rename = () => {
    if (naming) session.edit((p) => {
      const t = p.transcripts[naming.mediaId];
      const speakers = Array.from({ length: Math.max(t.speakers.length, naming.speaker + 1) }, (_, i) => (i === naming.speaker ? naming.value.trim().slice(0, 40) : (t.speakers[i] ?? '')));
      return { ...p, transcripts: { ...p.transcripts, [naming.mediaId]: { ...t, speakers } } };
    });
    setNaming(null);
  };
  return (
    <div className="talk">
      <div className="talk-top">
        <div className="find">
          <Icon name="search" size={16} />
          <input className="inp" type="search" aria-label={say('searchWords')} placeholder={say('searchWords')} value={query} onChange={(e) => (setQuery(e.target.value), setHitAt(0))} onKeyDown={(e) => e.key === 'Enter' && goHit(e.shiftKey ? -1 : hits[hitAt] === undefined ? 0 : 1)} />
          {query && <span className="num" role="status">{hits.length ? `${hitAt + 1}/${hits.length}` : '0'}</span>}
          {hits.length > 1 && <><IconButton icon="back" label={say('prevHit')} onClick={() => goHit(-1)} /><IconButton icon="forward" label={say('nextHit')} onClick={() => goHit(1)} /></>}
        </div>
        <Menu label={say('more')} align="end" className="b b-icon b-36 b-quiet" trigger={<Icon name="more" />} items={[
          { label: say('fromWords'), icon: 'captions', onPick: () => (session.caption(), session.set({ panel: 'captions' })) },
          { label: say('clips'), icon: 'clips', onPick: () => session.set({ panel: 'clips' }) },
          { label: say('saveText'), icon: 'download', onPick: () => download(new Blob([groups.map((g) => `${many ? `${nameOf(g.mediaId, g.speaker)}: ` : ''}${list.slice(g.from, g.to).map((w) => w.text).join(' ')}`).join('\n\n')], { type: 'text/plain' }), `${project.name || 'transcript'}.txt`) },
          'line',
          { label: say('forgetWords'), icon: 'trash', onPick: () => session.edit((p) => ({ ...p, transcripts: Object.fromEntries(Object.entries(p.transcripts).filter(([id]) => !list.some((w) => w.mediaId === id))) })) },
        ]} />
      </div>
      <div className="talk-tidy" role="group" aria-label={say('tidyTitle')}>
        {kinds.every((k) => !k.n) && <p className="note">{say('nothingMarked')}</p>}
        {kinds.filter((k) => k.n).map(({ id, name, n }) => <button key={id} type="button" className={`chip m-${id}`} aria-pressed={!off.includes(id)} onClick={() => setOff((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))}>{say(name)} <b className="num">{n}</b></button>)}
        {kinds.some((k) => k.n) && <Button size={32} look={marked ? 'main' : 'plain'} icon="split" disabled={!marked} onClick={cutAll}>{say('cutMarked')}</Button>}
      </div>
      {!off.includes('phrase') && count('phrase') > 0 && <p className="note">{say('readFirst')}</p>}
      {transcript.timing === 'estimated' && <p className="note">{say('estimatedNote')}</p>}
      <div ref={area} className="talk-text" role="textbox" aria-multiline="true" aria-readonly="true" tabIndex={0} aria-label={say('wordsLabel')} onPointerDown={press} onKeyDown={key} onDoubleClick={() => range && setFix(list[range[0]].text)}>
        {groups.map((g) => {
          const inside = range && range[1] >= g.from && range[0] < g.to ? range : null;
          const own = hits.length && hits.some((h) => h >= g.from && h < g.to);
          return (
            <section key={`${g.from}-${list[g.from].id}`}>
              <div className="talk-h"><span className="num">{timecode(list[g.from].at)}</span>{many && (naming && naming.speaker === g.speaker && naming.mediaId === g.mediaId
                ? <input className="inp" aria-label={say('speakerName')} autoFocus value={naming.value} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => setNaming({ ...naming, value: e.target.value })} onBlur={rename} onKeyDown={(e) => e.key === 'Enter' && rename()} />
                : <button type="button" className={`who-${g.speaker % 4}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => setNaming({ speaker: g.speaker, mediaId: g.mediaId, value: project.transcripts[g.mediaId]?.speakers[g.speaker] ?? '' })}>{nameOf(g.mediaId, g.speaker)}</button>)}</div>
              <Paragraph words={list.slice(g.from, g.to)} from={g.from} marks={shown} pauses={pauses} picked={inside} hits={own ? hits : NOTHING} hit={own ? (hits[hitAt] ?? -1) : -1} cuts={cuts} back={say('bringBack')} onBack={(c) => session.edit((p) => restoreCut(p, c))} />
            </section>
          );
        })}
      </div>
      {range && first && (
        <div className="talk-bar">
          {fix === null ? (
            <>
              <span><b className="num">{range[1] - range[0] + 1}</b> {wordsName(range[1] - range[0] + 1, say)}, <span className="num">{(list[range[1]].until - first.at).toFixed(1)} s</span></span>
              <Button size={32} look="main" icon="split" onClick={cutRange}>{say('cutWord')}</Button>
              <IconButton icon="play" label={say('playPart')} onClick={() => session.playRange(Math.max(0, first.at - 0.05), list[range[1]].until + 0.05)} />
              <IconButton icon="text" label={say('correct')} onClick={() => setFix(first.text)} />
              <Menu label={say('speaker')} align="end" className="b b-icon b-32 b-quiet" trigger={<Icon name="people" />} items={[...Array.from({ length: Math.max(1, ...groups.map((g) => g.speaker + 1)) }, (_, n) => ({ label: nameOf(first.mediaId, n), icon: (first.speaker ?? 0) === n ? ('check' as const) : undefined, onPick: () => session.edit((p) => setSpeaker(p, first.mediaId, first.id, n)) })), 'line' as const, { label: say('newSpeaker'), icon: 'plus' as const, onPick: () => session.edit((p) => setSpeaker(p, first.mediaId, first.id, Math.max(...groups.map((g) => g.speaker)) + 1)) }]} />
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); session.edit((p) => correctWord(p, first.mediaId, first.id, fix)); setFix(null); area.current?.focus({ preventScroll: true }); }}>
              <input className="inp" aria-label={say('correctTo')} value={fix} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setFix(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setFix(null))} />
              <Button size={32} look="main" type="submit">{say('correct')}</Button>
              <IconButton icon="close" label={say('cancel')} onClick={() => setFix(null)} />
            </form>
          )}
        </div>
      )}
    </div>
  );
}

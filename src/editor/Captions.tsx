'use client';

/* Captions: made from the words, dressed in ready or saved styles, with an accent on chosen words. */
import { useEffect, useRef, useState } from 'react';
import { addCaptions, captionClips, linesFromText, parseSubtitles, retext, toCaptions, toggleAccent, toSrt, toVtt } from '@/lib/captions';
import { CAPTION_STYLE_IDS, CAPTION_STYLES, captionY, SAFE, styleOf, type CaptionLook } from '@/lib/caption-styles';
import { frameSize, newClip, newId, timecode, type TextFont, type TextProps } from '@/lib/project';
import { endOf, mapClips } from '@/lib/timeline';
import { Icon } from '@/ui/Icon';
import { Button, Field, IconButton, Menu, Segments, Select, Slider, Swatches, Switch } from '@/ui/ui';
import { download } from './engine/export';
import { COLORS } from './Panels';
import { TextPreview } from './Previews';
import { useSession, useTime } from './session';
import { WordSource } from './Talk';

export const FONT_IDS: TextFont[] = ['grotesk', 'narrow', 'serif', 'slant', 'mono'];

type Mine = { id: string; name: string; look: CaptionLook };
const KEEP = 'reelcut:styles';
const lookOf = ({ text: _text, ...look }: TextProps): CaptionLook => look;

function readMine(): Mine[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEEP) ?? '[]') as Mine[];
    return Array.isArray(list) ? list.filter((m) => m?.look && m.name).slice(0, 24) : [];
  } catch {
    return [];
  }
}

function useMine(): [Mine[], (list: Mine[]) => void] {
  const [list, setList] = useState<Mine[]>([]);
  useEffect(() => setList(readMine()), []);
  return [list, (next) => {
    setList(next);
    try {
      localStorage.setItem(KEEP, JSON.stringify(next));
    } catch {
      /* Private mode: the styles last until the page is closed. */
    }
  }];
}

export function CaptionPanel() {
  const session = useSession();
  const { project, say } = session;
  const file = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const [mine, keepMine] = useMine();
  const time = useTime(0.1);
  const frame = frameSize(project);
  const lines = captionClips(project);
  const base: TextProps = lines[0]?.text ?? { ...CAPTION_STYLES.spotlight, text: '' };
  const y = lines[0]?.y ?? captionY(frame);
  const words = session.spoken().list;
  const style = styleOf(base);

  const all = (values: Partial<TextProps>, tag = '') => session.edit((p) => mapClips(p, lines.map((c) => c.id), (c) => ({ ...c, text: { ...c.text!, ...values } })), tag);
  const wear = (look: CaptionLook) => {
    // Lines made from the words are cut again, because a large style holds fewer of them.
    const known = new Set(words.map((w) => w.id));
    if (words.length && lines.every((c) => c.cues?.some((cue) => known.has(cue.id)))) return session.caption({ ...look, text: '' });
    all(look);
  };
  const open = async (chosen: File) => {
    const found = parseSubtitles(await chosen.text());
    if (!found.length) return session.notify({ text: say('noLines') });
    session.edit((p) => addCaptions(p, found, base, y));
  };
  const addLine = () => {
    const at = session.time;
    const next = lines.find((c) => c.start > at);
    const clip = newClip('', 'text', { start: at, length: Math.max(0.3, Math.min(2, (next?.start ?? Infinity) - at)), y, caption: true, text: { ...base, text: say('yourText') } });
    if (lines[0]) session.edit((p) => ({ ...p, clips: [...p.clips, { ...clip, trackId: lines[0].trackId }] }));
    else session.edit((p) => addCaptions(p, [{ start: clip.start, end: endOf(clip), text: say('yourText') }], base, y));
  };
  const save = (kind: 'srt' | 'vtt') => download(new Blob([(kind === 'srt' ? toSrt : toVtt)(toCaptions(project))], { type: 'text/plain' }), `${project.name || 'captions'}.${kind}`);

  /* Places that no app covers: the strictest of the three zones in a vertical frame. */
  const tall = frame.height > frame.width * 1.5;
  const zones = Object.values(SAFE);
  const places = { high: tall ? Math.max(...zones.map((z) => z[0])) + 0.08 : 0.14, middle: 0.5, low: tall ? Math.min(captionY(frame), 1 - Math.max(...zones.map((z) => z[2])) - 0.05) : captionY(frame) };
  const place = (Object.keys(places) as (keyof typeof places)[]).find((k) => Math.abs(places[k] - y) < 0.02);

  const source = !lines.length && (words.length ? (
    <Button look="main" size={40} wide icon="captions" onClick={() => session.caption()}>{say('fromWords')}</Button>
  ) : session.talking() ? <WordSource short onDone={() => session.caption()} /> : (
    <>
      {draft === null ? <Button wide icon="text" onClick={() => setDraft('')}>{say('fromText')}</Button> : (
        <div className="group">
          <Field label={say('fromText')} note={say('pasteText')}><textarea className="inp" rows={5} value={draft} onChange={(event) => setDraft(event.target.value)} /></Field>
          <div className="row2">
            <Button look="main" disabled={!draft.trim()} onClick={() => (session.edit((p) => addCaptions(p, linesFromText(draft, session.time), base, y)), setDraft(null))}>{say('make')}</Button>
            <Button onClick={() => setDraft(null)}>{say('cancel')}</Button>
          </div>
        </div>
      )}
      <Button wide icon="upload" onClick={() => file.current?.click()}>{say('importSubs')}</Button>
    </>
  ));
  return (
    <>
      {source}
      {lines.length > 0 && (
        <div className="row2 first">
          {words.length > 0 ? <Button icon="transcript" onClick={() => session.set({ panel: 'transcript' })}>{say('transcript')}</Button> : <Button icon="plus" onClick={addLine}>{say('addLine')}</Button>}
          <Menu label="SRT, WebVTT" align="end" className="b b-36" trigger={<><Icon name="file" />SRT</>} items={[
            { label: `${say('downloadIt')} SRT`, icon: 'download', onPick: () => save('srt') }, { label: `${say('downloadIt')} WebVTT`, icon: 'download', onPick: () => save('vtt') },
            'line', { label: say('importSubs'), icon: 'upload', onPick: () => file.current?.click() }, { label: say('addLine'), icon: 'plus', onPick: addLine },
            'line', { label: say('dropLines'), icon: 'trash', onPick: () => session.edit((p) => ({ ...p, clips: p.clips.filter((c) => !c.caption) })) },
          ]} />
        </div>
      )}
      <input ref={file} type="file" accept=".srt,.vtt,text/vtt" hidden onChange={(event) => {
        const chosen = event.target.files?.[0];
        event.target.value = '';
        if (chosen) void open(chosen);
      }} />
      {lines.length > 0 && <h3>{say('style')}</h3>}
      <div className="grid2" role="group" aria-label={say('style')}>
        {CAPTION_STYLE_IDS.map((id) => (
          <button key={id} type="button" className="shot" aria-pressed={lines.length > 0 && style === id} disabled={!lines.length} onClick={() => wear(CAPTION_STYLES[id])}>
            <span className="shot-t"><TextPreview caption props={{ ...CAPTION_STYLES[id], text: say('sampleLine') }} /></span>
            <span>{say(`c_${id}`)}</span>
          </button>
        ))}
      </div>
      {lines.length > 0 && (
        <>
          <div className="group">
            <h3>{say('myStyles')}</h3>
            {mine.length > 0 && (
              <ul className="mine">
                {mine.map((m) => (
                  <li key={m.id}>
                    <button type="button" className="shot" onClick={() => wear(m.look)}><span className="shot-t"><TextPreview caption props={{ ...m.look, text: say('sampleLine') }} /></span><span>{m.name}</span></button>
                    <IconButton icon="trash" label={`${say('delete')}: ${m.name}`} onClick={() => keepMine(mine.filter((x) => x.id !== m.id))} />
                  </li>
                ))}
              </ul>
            )}
            {naming === null ? <Button size={32} icon="plus" onClick={() => setNaming('')}>{say('saveStyle')}</Button> : (
              <form className="inline" onSubmit={(event) => { event.preventDefault(); if (naming.trim()) keepMine([...mine, { id: newId(), name: naming.trim(), look: lookOf(base) }]); setNaming(null); }}>
                <input className="inp" aria-label={say('styleName')} placeholder={say('styleName')} value={naming} maxLength={30} autoFocus onChange={(event) => setNaming(event.target.value)} />
                <Button look="main" type="submit" disabled={!naming.trim()}>{say('save')}</Button>
              </form>
            )}
          </div>
          <div className="group">
            <span className="fld-l">{say('place')}</span>
            <Segments label={say('place')} value={place ?? ''} onChange={(value) => value && session.edit((p) => mapClips(p, lines.map((c) => c.id), (c) => ({ ...c, x: 0.5, y: places[value], keys: {} })))} options={(['high', 'middle', 'low'] as const).map((value) => ({ value, label: say(value) }))} />
            <Slider label={say('scale')} value={base.size} min={0.03} max={0.25} step={0.002} scale={1000} onChange={(size) => all({ size }, 'cap-size')} />
            <Slider label={say('widest')} value={base.wide} min={0.4} max={0.96} scale={100} unit="%" reset={0.86} onChange={(wide) => all({ wide }, 'cap-wide')} />
            <Select label={say('font')} value={base.font} options={FONT_IDS.map((value) => ({ value, label: say(`f_${value}`) }))} onChange={(font) => all({ font })} />
            <Swatches label={say('color')} value={base.color} colors={COLORS} custom={say('custom')} onChange={(color) => all({ color }, 'cap-color')} />
            <Swatches label={say('accent')} value={base.accent} colors={COLORS} custom={say('custom')} onChange={(accent) => all({ accent }, 'cap-accent')} />
            <Switch label={say('upper')} on={base.upper} onChange={(upper) => all({ upper })} />
          </div>
          <h3>{say('lines')}</h3>
          <p className="note">{say('accentHint')}</p>
          <ol className="lines">
            {lines.map((clip, i) => {
              const now = time >= clip.start && time < endOf(clip);
              return (
                <li key={clip.id} className={now ? 'now' : ''}>
                  <button type="button" className="num" onClick={() => (session.seek(clip.start), session.select([clip.id]))}>{timecode(clip.start)}</button>
                  <textarea className="inp" rows={1} aria-label={`${say('line')} ${i + 1}`} value={clip.text!.text} onFocus={() => (session.seek(clip.start + 0.05), session.select([clip.id]))} onChange={(event) => session.edit((p) => mapClips(p, [clip.id], (c) => retext(c, event.target.value)), `caption-${clip.id}`)} />
                  <IconButton icon="trash" label={`${say('delete')} ${i + 1}`} onClick={() => session.edit((p) => ({ ...p, clips: p.clips.filter((c) => c.id !== clip.id) }))} />
                  {session.selected.includes(clip.id) && (
                    <div className="acc" role="group" aria-label={say('accentHint')}>
                      {clip.text!.text.split(/\s+/).filter(Boolean).map((word, k) => <button key={k} type="button" aria-pressed={Boolean(clip.cues?.[k]?.accent)} onClick={() => session.edit((p) => mapClips(p, [clip.id], (c) => toggleAccent(c, k)))}>{word}</button>)}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </>
  );
}

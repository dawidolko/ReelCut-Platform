'use client';

/* The left side: material, text, captions, stickers, sound, transitions, looks, formats, recording and silence. */
import { useEffect, useRef, useState } from 'react';
import { addCaptions, captionClips, linesFromText, parseSubtitles, toCaptions, toSrt, toVtt } from '@/lib/captions';
import { STICKERS } from '@/lib/draw-text';
import { LOOKS } from '@/lib/grade';
import { DEFAULT_TEXT, newClip, timecode, type AspectId, type Clip, type Project, type StickerId, type TextProps, type TextStyle, type TransitionKind, type WordMotion } from '@/lib/project';
import { addClip, endOf, mapClips } from '@/lib/timeline';
import { Icon, type IconName } from '@/ui/Icon';
import { Button, Field, IconButton, Menu, Segments, Slider, Swatches, Switch } from '@/ui/ui';
import { download } from './engine/export';
import { SCENES, sampleName } from './engine/sample';
import { LookPreview, MediaPreview, StickerPreview, TextPreview } from './Previews';
import { useSession, useTime, type PanelId } from './session';
import type { Key } from './strings';

export const PANELS: { id: PanelId; icon: IconName }[] = [
  { id: 'media', icon: 'media' }, { id: 'templates', icon: 'template' }, { id: 'text', icon: 'text' }, { id: 'captions', icon: 'captions' }, { id: 'stickers', icon: 'sticker' },
  { id: 'sound', icon: 'music' }, { id: 'silence', icon: 'silence' }, { id: 'transitions', icon: 'transition' }, { id: 'looks', icon: 'looks' }, { id: 'record', icon: 'record' },
];
export const COLORS = ['#ffffff', '#16181c', '#ff5a4f', '#ffd166', '#58b368', '#2bb3a3', '#4c8dff', '#e86fa6'];
const STYLES: TextStyle[] = ['plain', 'title', 'outline', 'shadow', 'box', 'marker', 'lower', 'neon'];

export function Panel({ id, onFiles }: { id: PanelId; onFiles: () => void }) {
  switch (id) {
    case 'media': return <MediaPanel onFiles={onFiles} />;
    case 'templates': return <FormatPanel />;
    case 'text': return <TextPanel />;
    case 'captions': return <CaptionPanel />;
    case 'stickers': return <StickerPanel />;
    case 'sound': return <SoundPanel onFiles={onFiles} />;
    case 'transitions': return <TransitionPanel />;
    case 'looks': return <LookPanel />;
    case 'record': return <RecordPanel />;
    case 'silence': return <SilencePanel />;
  }
}

function SampleCards({ ids, sound }: { ids: readonly string[]; sound?: boolean }) {
  const session = useSession();
  return (
    <div className="grid2">
      {ids.map((id) => (
        <button key={id} type="button" className="shot" onClick={() => void session.addSample(id, id === 'boat' ? 'overlay' : id === 'voice' ? 'voice' : undefined)}>
          {sound ? <span className="shot-s"><Icon name={id === 'voice' ? 'mic' : 'music'} /></span> : <img src={`/sample/${id}.jpg`} alt="" width="256" height="144" loading="lazy" />}
          <span>{sampleName(id, session.locale)}</span>
        </button>
      ))}
    </div>
  );
}

function MediaPanel({ onFiles }: { onFiles: () => void }) {
  const session = useSession();
  const { project, say } = session;
  const own = project.media.filter((m) => !m.sample);
  return (
    <>
      <Button look="main" size={40} wide icon="plus" onClick={onFiles}>{say('import')}</Button>
      <p className="note">{say('dropNote')}</p>
      {own.length > 0 && (
        <ul className="files">
          {own.map((media) => (
            <li key={media.id}>
              <button type="button" className="file" onClick={() => session.addMedia(media)} aria-label={`${say('addTo')}: ${media.name}`}>
                <MediaPreview asset={session.assets.get(media.id)} />
                <span><b>{media.name}</b><small className="num">{media.kind === 'image' ? `${media.width} × ${media.height}` : timecode(media.duration)}</small></span>
              </button>
              <Menu label={`${say('more')}: ${media.name}`} align="end" className="b b-icon b-32 b-quiet" trigger={<Icon name="more" />} items={[
                { label: say('addTo'), icon: 'plus', onPick: () => session.addMedia(media) },
                { label: say('asOverlay'), icon: 'image', disabled: media.kind === 'audio', onPick: () => session.addMedia(media, 'overlay') },
                { label: say('removeMedia'), icon: 'trash', onPick: () => session.edit((p) => ({ ...p, media: p.media.filter((m) => m.id !== media.id), clips: p.clips.filter((c) => c.mediaId !== media.id) })) },
              ]} />
            </li>
          ))}
        </ul>
      )}
      <h3>{say('tryScene')}</h3>
      <SampleCards ids={SCENES} />
      <p className="note">{say('sampleNote')}</p>
    </>
  );
}

function TextPanel() {
  const session = useSession();
  const { say } = session;
  const add = (style: TextStyle) => session.add(newClip('', 'text', {
    start: session.time, length: 3, y: style === 'lower' ? 0.82 : 0.5, x: 0.5,
    text: { ...DEFAULT_TEXT, style, size: style === 'title' ? 0.14 : style === 'lower' ? 0.06 : 0.1, text: style === 'lower' ? say('nameHere') : say('yourText'), motionIn: style === 'lower' ? 'slide' : 'rise' },
  }), 'text');
  return (
    <div className="grid2">
      {STYLES.map((style) => (
        <button key={style} type="button" className="shot" onClick={() => add(style)} aria-label={`${say('addText')}: ${say(`s_${style}`)}`}>
          <span className="shot-t"><TextPreview props={{ ...DEFAULT_TEXT, text: 'Aa Zż', style }} /></span>
          <span>{say(`s_${style}`)}</span>
        </button>
      ))}
    </div>
  );
}

const CAPTION_LOOK: TextProps = { ...DEFAULT_TEXT, style: 'outline', size: 0.075, words: 'highlight', motionIn: 'none', motionOut: 'none', accent: '#ffd166' };

function CaptionPanel() {
  const session = useSession();
  const { project, say } = session;
  const file = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const time = useTime(0.1);
  const lines = captionClips(project);
  const base = lines[0]?.text ?? CAPTION_LOOK;
  const y = lines[0]?.y ?? 0.82;
  const write = (id: string, text: string) => session.edit((p) => mapClips(p, [id], (c) => ({ ...c, text: { ...c.text!, text } })), `caption-${id}`);
  const addLine = () => {
    const at = session.time;
    const next = lines.find((c) => c.start > at);
    const clip = newClip('', 'text', { start: at, length: Math.max(0.3, Math.min(2, (next?.start ?? Infinity) - at)), y, caption: true, text: { ...base, text: say('yourText') } });
    if (lines[0]) session.edit((p) => ({ ...p, clips: [...p.clips, { ...clip, trackId: lines[0].trackId }] }));
    else session.edit((p) => addCaptions(p, [{ start: clip.start, end: endOf(clip), text: say('yourText') }], CAPTION_LOOK, y));
  };
  const save = (kind: 'srt' | 'vtt') => download(new Blob([(kind === 'srt' ? toSrt : toVtt)(toCaptions(project))], { type: 'text/plain' }), `${project.name || 'captions'}.${kind}`);
  const looks: [WordMotion, TextStyle][] = [['highlight', 'outline'], ['appear', 'title'], ['none', 'box'], ['highlight', 'marker'], ['type', 'plain'], ['none', 'shadow']];
  return (
    <>
      <div className="row2 first">
        <Button icon="upload" onClick={() => file.current?.click()}>{say('importSubs')}</Button>
        <Menu label={`SRT, WebVTT: ${say('downloadIt')}`} align="end" className="b b-36" trigger={<><Icon name="download" />SRT</>} items={[{ label: 'SRT', icon: 'file', disabled: !lines.length, onPick: () => save('srt') }, { label: 'WebVTT', icon: 'file', disabled: !lines.length, onPick: () => save('vtt') }]} />
      </div>
      <input ref={file} type="file" accept=".srt,.vtt,text/vtt" hidden onChange={async (event) => {
        const chosen = event.target.files?.[0];
        event.target.value = '';
        if (!chosen) return;
        const found = parseSubtitles(await chosen.text());
        if (!found.length) return session.notify({ text: say('noLines') });
        session.edit((p) => addCaptions(p, found, base, y));
      }} />
      {draft === null ? <Button wide icon="text" onClick={() => setDraft('')}>{say('fromText')}</Button> : (
        <div className="group">
          <Field label={say('fromText')} note={say('pasteText')}><textarea className="inp" rows={5} value={draft} onChange={(event) => setDraft(event.target.value)} /></Field>
          <div className="row2">
            <Button look="main" disabled={!draft.trim()} onClick={() => (session.edit((p) => addCaptions(p, linesFromText(draft, session.time), base, y)), setDraft(null))}>{say('make')}</Button>
            <Button onClick={() => setDraft(null)}>{say('cancel')}</Button>
          </div>
        </div>
      )}
      <p className="note">{say('noAuto')}</p>
      {lines.length > 0 && (
        <>
          <h3>{say('style')}</h3>
          <div className="grid3">
            {looks.map(([words, style]) => (
              <button key={words + style} type="button" className="shot" aria-label={`${say(`s_${style}`)}, ${say(`w_${words}`)}`} aria-pressed={base.style === style && base.words === words} onClick={() => session.edit((p) => mapClips(p, lines.map((c) => c.id), (c) => ({ ...c, text: { ...c.text!, style, words } })))}>
                <span className="shot-t"><TextPreview props={{ ...base, text: 'Tak yes', words, style }} /></span>
              </button>
            ))}
          </div>
          <h3>{say('lines')}</h3>
          <ol className="lines">
            {lines.map((clip, i) => (
              <li key={clip.id} className={time >= clip.start && time < endOf(clip) ? 'now' : ''}>
                <button type="button" className="num" onClick={() => (session.seek(clip.start), session.select([clip.id]))}>{timecode(clip.start)}</button>
                <textarea className="inp" rows={1} aria-label={`${say('line')} ${i + 1}`} value={clip.text!.text} onFocus={() => (session.seek(clip.start + 0.05), session.select([clip.id]))} onChange={(event) => write(clip.id, event.target.value)} />
                <IconButton icon="trash" label={`${say('delete')} ${i + 1}`} onClick={() => session.edit((p) => ({ ...p, clips: p.clips.filter((c) => c.id !== clip.id) }))} />
              </li>
            ))}
          </ol>
        </>
      )}
      <Button wide icon="plus" onClick={addLine}>{say('addLine')}</Button>
    </>
  );
}

function StickerPanel() {
  const session = useSession();
  const [color, setColor] = useState('#ff5a4f');
  const { say } = session;
  // A sticker keeps its colour in the field the picture clips use for their key colour.
  const add = (id: StickerId) => session.add(newClip('', 'sticker', { start: id === 'progress' ? 0 : session.time, length: id === 'progress' ? Math.max(3, ...session.project.clips.map(endOf)) : 3, y: id === 'progress' ? 0.95 : 0.4, sticker: id, chroma: { color, range: 0, soft: 0, spill: 0 } }), 'overlay');
  return (
    <>
      <Swatches label={say('color')} value={color} colors={COLORS} custom={say('custom')} onChange={setColor} />
      <div className="grid3">
        {STICKERS.map((id) => <button key={id} type="button" className="shot" onClick={() => add(id)}><span className="shot-t"><StickerPreview id={id} color={color} /></span><span>{say(`x_${id}`)}</span></button>)}
      </div>
    </>
  );
}

function SoundPanel({ onFiles }: { onFiles: () => void }) {
  const session = useSession();
  const { project, say } = session;
  return (
    <>
      <Button look="main" size={40} wide icon="plus" onClick={onFiles}>{say('import')}</Button>
      <h3>{say('tryScene')}</h3>
      <SampleCards ids={['music', 'waves', 'voice']} sound />
      <div className="group">
        <Switch label={say('duck')} on={project.duck > 0} onChange={(on) => session.edit((p) => ({ ...p, duck: on ? 12 : 0 }))} />
        {project.duck > 0 && <Slider label={say('duckBy')} value={project.duck} min={3} max={30} step={1} unit=" dB" onChange={(duck) => session.edit((p) => ({ ...p, duck }), 'duck')} />}
        <Slider label={say('master')} value={project.master} min={0} max={2} scale={100} unit="%" reset={1} onChange={(master) => session.edit((p) => ({ ...p, master }), 'master')} />
        <Meter />
      </div>
    </>
  );
}

/** Peak level of what is playing. */
export function Meter() {
  const session = useSession();
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    let id = 0;
    const data = new Float32Array(1024);
    const tick = () => {
      let peak = 0;
      if (session.player.playing && session.player.meter) {
        session.player.meter.getFloatTimeDomainData(data);
        for (const v of data) peak = Math.max(peak, Math.abs(v));
      }
      if (bar.current) {
        const share = peak > 0 ? Math.max(0, 1 + (20 * Math.log10(peak)) / 54) : 0;
        bar.current.style.width = `${share * 100}%`;
        bar.current.style.background = peak > 0.98 ? 'var(--action)' : 'var(--sound)';
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [session]);
  return <div className="fld"><span className="fld-l">{session.say('level')}</span><div className="bar"><i ref={bar} style={{ transition: 'none' }} /></div></div>;
}

const KINDS: TransitionKind[] = ['cut', 'dissolve', 'dip', 'slide', 'zoom', 'wipe'];

function TransitionPanel() {
  const session = useSession();
  const { say, clips } = session;
  const seen = clips.filter((c) => c.kind !== 'audio');
  const now = seen[0]?.transition;
  const all = () => session.edit((p) => {
    const row = p.clips.filter((c) => p.tracks.some((t) => t.id === c.trackId && t.kind === 'video')).sort((a, b) => a.start - b.start).slice(1).map((c) => c.id);
    return mapClips(p, row, (c) => ({ ...c, transition: now ?? { kind: 'dissolve', length: 0.6 } }));
  });
  return (
    <>
      <div className="grid2">
        {KINDS.map((kind) => (
          <button key={kind} type="button" className={`shot tr-${kind}`} disabled={!seen.length} aria-pressed={now?.kind === kind} onClick={() => session.editClips((c) => ({ ...c, transition: { ...c.transition, kind } }))}>
            <span className="shot-x" aria-hidden="true"><img src="/sample/sea.jpg" alt="" width="256" height="144" /><img src="/sample/cup.jpg" alt="" width="256" height="144" /></span>
            <span>{say(`k_${kind}`)}</span>
          </button>
        ))}
      </div>
      {!seen.length ? <p className="note">{say('pickAny')}</p> : (
        <>
          <Slider label={say('length')} value={now!.length} min={0.1} max={3} step={0.05} digits={2} unit=" s" disabled={now!.kind === 'cut'} onChange={(length) => session.editClips((c) => ({ ...c, transition: { ...c.transition, length } }), 'transition')} />
          <p className="note">{say('transNote')}</p>
          <Button wide onClick={all}>{say('allCuts')}</Button>
        </>
      )}
    </>
  );
}

function LookPanel() {
  const session = useSession();
  const { say } = session;
  const clip = session.clips.find((c) => c.kind === 'video' || c.kind === 'image');
  if (!clip) return <p className="note">{say('pickClip')}</p>;
  if (session.grader && !session.grader.works) return <p className="note">{say('noGl')}</p>;
  const change = (values: Partial<Clip>, tag = '') => session.editClips((c) => (c.mediaId ? { ...c, ...values } : c), tag);
  return (
    <>
      <div className="grid2">
        {Object.keys(LOOKS).map((look) => (
          <button key={look} type="button" className="shot" aria-pressed={clip.look === look} onClick={() => change({ look })}>
            <LookPreview look={look} clip={clip} asset={session.assets.get(clip.mediaId!)} grader={session.grader} />
            <span>{say(`l_${look}` as Key)}</span>
          </button>
        ))}
      </div>
      <Slider label={say('strength')} value={clip.lookMix} min={0} max={1} scale={100} unit="%" reset={1} disabled={clip.look === 'none'} onChange={(lookMix) => change({ lookMix }, 'look')} />
    </>
  );
}

const SHAPES: AspectId[] = ['source', 'vertical', 'portrait', 'square', 'wide'];
type Starter = { id: 'story' | 'talk' | 'youtube' | 'quote' | 'react' | 'feed'; aspect: AspectId; texts: { key: Key; start: number; length: number; values: Partial<Clip>; text: Partial<TextProps> }[] };
const STARTERS: Starter[] = [
  { id: 'story', aspect: 'vertical', texts: [{ key: 'hook', start: 0, length: 3, values: { y: 0.2 }, text: { style: 'marker', size: 0.085, motionIn: 'pop' } }, { key: 'cta', start: 6, length: 3, values: { y: 0.68 }, text: { style: 'box', size: 0.065, motionIn: 'rise' } }] },
  { id: 'talk', aspect: 'vertical', texts: [{ key: 'nameHere', start: 0.6, length: 4, values: { x: 0.36, y: 0.7 }, text: { style: 'lower', size: 0.06, align: 'left', motionIn: 'slide' } }] },
  { id: 'youtube', aspect: 'wide', texts: [{ key: 'titleHere', start: 0.3, length: 3.5, values: {}, text: { style: 'title', size: 0.15, motionIn: 'rise' } }] },
  { id: 'quote', aspect: 'square', texts: [{ key: 'quoteHere', start: 0, length: 5, values: {}, text: { style: 'shadow', size: 0.12, words: 'appear', motionIn: 'none' } }] },
  { id: 'react', aspect: 'wide', texts: [{ key: 'hook', start: 0, length: 4, values: { y: 0.12 }, text: { style: 'box', size: 0.07, motionIn: 'fade' } }] },
  { id: 'feed', aspect: 'portrait', texts: [{ key: 'hook', start: 0, length: 3, values: { y: 0.84 }, text: { style: 'title', size: 0.1, motionIn: 'rise' } }] },
];

export function Shapes() {
  const session = useSession();
  const { format } = session.project;
  return (
    <div className="shapes" role="group" aria-label={session.say('format')}>
      {SHAPES.map((aspect) => (
        <button key={aspect} type="button" aria-pressed={format.aspect === aspect} onClick={() => session.edit((p) => ({ ...p, format: { ...p.format, aspect } }))}>
          <i className={`shape a-${aspect}`} />
          <span>{session.say(`a_${aspect}`)}</span>
          <small className="num">{{ source: '', vertical: '9:16', portrait: '4:5', square: '1:1', wide: '16:9' }[aspect]}</small>
        </button>
      ))}
    </div>
  );
}

function FormatPanel() {
  const session = useSession();
  const { say } = session;
  const apply = (starter: Starter) => session.edit((project: Project) => {
    let next: Project = { ...project, format: { ...project.format, aspect: starter.aspect } };
    for (const item of starter.texts) next = addClip(next, newClip('', 'text', { start: item.start, length: item.length, ...item.values, text: { ...DEFAULT_TEXT, ...item.text, text: say(item.key) } }), 'text');
    if (starter.id === 'react') {
      const row = next.clips.filter((c) => c.kind === 'video' && next.tracks.some((t) => t.id === c.trackId && t.kind === 'video')).sort((a, b) => a.start - b.start);
      if (row[1]) next = addClip({ ...next, clips: next.clips.filter((c) => c.id !== row[1].id) }, { ...row[1], start: 0, scale: 0.34, fit: 'contain', x: 0.8, y: 0.76 }, 'overlay');
    }
    return next;
  });
  return (
    <>
      <h3>{say('format')}</h3>
      <Shapes />
      <h3>{say('presets')}</h3>
      <p className="note">{say('presetNote')}</p>
      <div className="grid2">
        {STARTERS.map((starter, i) => (
          <button key={starter.id} type="button" className="shot" onClick={() => apply(starter)}>
            <span className={`shot-p a-${starter.aspect}`}><span style={{ backgroundImage: `url(/sample/${['cup', 'peaks', 'sea', 'rain', 'peaks', 'cup'][i]}.jpg)` }}>
              {starter.id === 'react' && <em style={{ backgroundImage: 'url(/sample/cup.jpg)' }} />}
              {starter.texts.map((t) => <b key={t.key} className={`pv-${t.text.style}`} style={{ top: `${(t.values.y ?? 0.5) * 100}%` }}>{say(t.key)}</b>)}
            </span></span>
            <span>{say(`p_${starter.id}`)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function SilencePanel() {
  const session = useSession();
  const { say, silence } = session;
  useEffect(() => {
    session.findSilence(session.silence?.settings);
    session.changed();
    return () => session.set({ silence: null });
  }, [session, session.selected.join(), session.loading === 0]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!silence?.ids.length) return <p className="note">{say('needSound')}</p>;
  const { settings, ranges } = silence;
  const change = (values: Partial<typeof settings>) => (session.findSilence({ ...settings, ...values }), session.changed());
  const cut = ranges.reduce((sum, r) => sum + r.to - r.from, 0);
  return (
    <>
      <Slider label={say('quieter')} value={settings.threshold} min={-60} max={-15} step={1} unit=" dB" reset={-38} onChange={(threshold) => change({ threshold })} />
      <Slider label={say('longer')} value={settings.minSilence} min={0.15} max={2} step={0.05} digits={2} unit=" s" reset={0.45} onChange={(minSilence) => change({ minSilence })} />
      <Slider label={say('keepAround')} value={settings.padding} min={0} max={0.5} step={0.01} digits={2} unit=" s" reset={0.12} onChange={(padding) => change({ padding })} />
      <p className="sum" role="status">{ranges.length ? <><b className="num">{ranges.length}</b> {say('found')}, {say('saves')} <b className="num">{cut.toFixed(1)} s</b></> : say('noPauses')}</p>
      <Button look="main" size={40} wide icon="split" disabled={!ranges.length} onClick={() => session.cutSilence()}>{say('cutThem')}</Button>
      <p className="note">{say('silenceNote')}</p>
    </>
  );
}

function RecordPanel() {
  const session = useSession();
  const { say } = session;
  const [kind, setKind] = useState<'voice' | 'camera' | 'screen'>('voice');
  const [live, setLive] = useState<{ recorder: MediaRecorder; began: number } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const picture = useRef<HTMLVideoElement>(null);
  const noScreen = typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia;
  useEffect(() => {
    if (!live) return;
    if (picture.current) picture.current.srcObject = live.recorder.stream;
    const id = setInterval(() => setSeconds((performance.now() - live.began) / 1000), 200);
    return () => {
      clearInterval(id);
      if (live.recorder.state !== 'inactive') live.recorder.stop();
    };
  }, [live]);
  const begin = async () => {
    try {
      const media = navigator.mediaDevices;
      const stream = kind === 'screen' ? await media.getDisplayMedia({ video: { frameRate: 30 }, audio: true }) : await media.getUserMedia({ audio: { echoCancellation: kind === 'camera', noiseSuppression: true }, video: kind === 'camera' ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : false });
      const start = session.time;
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      recorder.ondataavailable = (event) => event.data.size && parts.push(event.data);
      recorder.onstop = () => {
        for (const track of stream.getTracks()) track.stop();
        setLive(null);
        session.pause();
        session.seek(start);
        const type = kind === 'voice' ? 'audio' : 'video';
        const file = new File(parts, `${say(kind === 'voice' ? 'recVoice' : kind === 'camera' ? 'recCamera' : 'recScreen')} ${new Date().toTimeString().slice(0, 5)}.webm`, { type: `${type}/${recorder.mimeType.includes('mp4') ? 'mp4' : 'webm'}` });
        void session.addFiles([file], true, kind === 'voice' ? 'voice' : undefined);
      };
      stream.getVideoTracks()[0]?.addEventListener('ended', () => recorder.state !== 'inactive' && recorder.stop());
      recorder.start(1000);
      setSeconds(0);
      setLive({ recorder, began: performance.now() });
      if (kind === 'voice' && session.project.clips.length) void session.toggle();
    } catch {
      session.notify({ text: say('recDenied') });
    }
  };
  return (
    <>
      <Segments label={say('record')} value={kind} onChange={(v) => !live && setKind(v)} options={[{ value: 'voice', label: say('recVoice') }, { value: 'camera', label: say('recCamera') }, { value: 'screen', label: say('recScreen') }]} />
      <p className="note">{say(kind === 'voice' ? 'recVoiceNote' : kind === 'camera' ? 'recCameraNote' : noScreen ? 'noScreen' : 'recScreenNote')}</p>
      {live && kind !== 'voice' && <video ref={picture} className="self" muted autoPlay playsInline />}
      {live ? (
        <Button size={44} wide onClick={() => live.recorder.stop()}><i className="reddot" />{say('stop')} <span className="num">{timecode(seconds)}</span></Button>
      ) : (
        <Button look="main" size={44} wide icon="record" disabled={kind === 'screen' && noScreen} onClick={() => void begin()}>{say('record')}</Button>
      )}
    </>
  );
}

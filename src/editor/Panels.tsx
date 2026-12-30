'use client';

/* The left side: material, text, captions, stickers, sound, transitions, looks, formats, recording and silence.
   add: A sticker keeps its colour in the field the picture clips use for their key colour. */
import { useEffect, useRef, useState } from 'react';
import { beats } from '@/lib/audio';
import { cutToBeats } from '@/lib/beatcut';
import { STICKERS } from '@/lib/draw-text';
import { LOOKS } from '@/lib/grade';
import { DEFAULT_TEXT, newClip, timecode, type AspectId, type Clip, type Project, type StickerId, type TextProps, type TextStyle, type TransitionKind } from '@/lib/project';
import { addClip, endOf, mapClips } from '@/lib/timeline';
import { Icon, type IconName } from '@/ui/Icon';
import { Button, Menu, Segments, Slider, Swatches, Switch } from '@/ui/ui';
import { creditsPath } from '@/content/routes';
import { FILM, SCENES, sampleMedia, sampleName } from './engine/sample';
import { CaptionPanel } from './Captions';
import { CheckPanel } from './Check';
import { HighlightPanel } from './Highlights';
import { LookPreview, MediaPreview, StickerPreview, TextPreview } from './Previews';
import { NeedVoice } from './NeedVoice';
import { useSession, useTime, type PanelId } from './session';
import { TalkPanel } from './Talk';
import { clipName } from './Timeline';
import { WorkBar } from './WorkBar';
import type { Key } from './strings';

export const PANELS: { id: PanelId; icon: IconName }[] = [
  { id: 'media', icon: 'media' }, { id: 'check', icon: 'search' }, { id: 'transcript', icon: 'transcript' }, { id: 'captions', icon: 'captions' }, { id: 'clips', icon: 'clips' }, { id: 'silence', icon: 'silence' }, { id: 'templates', icon: 'template' },
  { id: 'text', icon: 'text' }, { id: 'stickers', icon: 'sticker' }, { id: 'sound', icon: 'music' }, { id: 'transitions', icon: 'transition' }, { id: 'looks', icon: 'looks' }, { id: 'record', icon: 'record' },
];
export const COLORS = ['#ffffff', '#16181c', '#ff5a4f', '#ffd166', '#58b368', '#2bb3a3', '#4c8dff', '#e86fa6'];
export const STYLES: TextStyle[] = ['plain', 'title', 'outline', 'shadow', 'box', 'soft', 'marker', 'lower', 'clean', 'neon'];

export function Panel({ id, onFiles }: { id: PanelId; onFiles: () => void }) {
  switch (id) {
    case 'check': return <CheckPanel onFiles={onFiles} />;
    case 'transcript': return <TalkPanel />;
    case 'clips': return <HighlightPanel />;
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
        <button key={id} type="button" className="shot shot-one" title={sampleName(id, session.locale)} onClick={() => void session.addSample(id, id === 'presenter' ? 'overlay' : undefined)}>
          <span className="shot-i">
            {sound ? <span className="shot-s"><Icon name="music" size={28} /></span> : <img src={`/sample/${id}.webp`} alt="" width="256" height="144" loading="lazy" />}
            <em className="num" aria-hidden="true">{timecode(sampleMedia(id, session.locale).duration).replace(/\.\d$/, '')}</em>
            <i><Icon name="plus" size={18} /></i>
          </span>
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
      <Button look="line" size={40} wide icon="plus" onClick={onFiles}>{say('import')}</Button>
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
      <SampleCards ids={FILM} />
      <h3>{say('tryTalk')}</h3>
      <SampleCards ids={SCENES} />
      <p className="note">{say('sampleNote')} <a href={creditsPath(session.locale)}>{say('sampleFrom')}</a></p>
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

function StickerPanel() {
  const session = useSession();
  const [color, setColor] = useState('#ff5a4f');
  const { say } = session;
  const add = (id: StickerId) => session.add(newClip('', 'sticker', { start: id === 'progress' ? 0 : session.time, length: id === 'progress' ? Math.max(3, ...session.project.clips.map(endOf)) : 3, y: id === 'progress' ? 0.95 : 0.4, sticker: id, chroma: { color, range: 0, soft: 0, spill: 0 } }), 'overlay');
  return (
    <>
      <Swatches label={say('color')} value={color} colors={COLORS} custom={say('custom')} onChange={setColor} />
      <div className="grid3 stk">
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
      <Button look="line" size={40} wide icon="plus" onClick={onFiles}>{say('import')}</Button>
      <h3>{say('tryMusic')}</h3>
      <SampleCards ids={['score', 'music']} sound />
      <div className="group">
        <Switch label={say('duck')} on={project.duck > 0} onChange={(on) => session.edit((p) => ({ ...p, duck: on ? 12 : 0 }))} />
        {project.duck > 0 && <Slider label={say('duckBy')} value={project.duck} min={3} max={30} step={1} unit=" dB" onChange={(duck) => session.edit((p) => ({ ...p, duck }), 'duck')} />}
        <Slider label={say('master')} value={project.master} min={0} max={2} scale={100} unit="%" reset={1} onChange={(master) => session.edit((p) => ({ ...p, master }), 'master')} />
        <Meter />
      </div>
      <Loudness />
      <BeatCuts />
    </>
  );
}

function Loudness() {
  const session = useSession();
  const { project, say, heard } = session;
  return (
    <div className="group">
      <Switch label={say('levelTo')} note={say('levelNote')} on={project.loudness !== null} disabled={Boolean(session.work) || !project.clips.length} onChange={(on) => void session.measure(on ? -14 : null)} />
      {session.work?.name === 'measuring' || session.work?.name === 'cleaning' ? <WorkBar /> : (
        <p className="read"><span>{say('measured')}</span><b className="num">{heard === null ? '--' : `${heard.toFixed(1)} LUFS`}</b><Button size={32} disabled={!project.clips.length} onClick={() => void session.measure()}>{say('measureAgain')}</Button></p>
      )}
    </div>
  );
}

function BeatCuts() {
  const session = useSession();
  const { project, say } = session;
  const [every, setEvery] = useState<1 | 2 | 4>(2);
  const music = project.clips.find((c) => c.mediaId && session.assets.get(c.mediaId)?.sound && project.tracks.some((t) => t.id === c.trackId && t.kind === 'music'));
  const row = project.tracks.find((t) => t.kind === 'video' && project.clips.filter((c) => c.trackId === t.id).length > 1);
  if (!music || !row) return null;
  const cut = () => {
    const sound = session.assets.get(music.mediaId!)!.sound!;
    const found = beats(sound.channels[0], sound.sampleRate).map((t) => music.start + (t - music.from) / music.speed).filter((t) => t >= music.start && t <= endOf(music));
    if (found.length < 2) return session.notify({ text: say('noBeats') });
    session.edit((p) => cutToBeats(p, row.id, found.filter((_, i) => i % every === 0)));
  };
  return (
    <div className="group">
      <h3>{say('cutToBeat')}</h3>
      <Segments label={say('cutToBeat')} value={every} onChange={setEvery} options={([1, 2, 4] as const).map((value) => ({ value, label: say(`beat${value}`) }))} />
      <Button icon="split" onClick={cut}>{say('cutWord')}</Button>
    </div>
  );
}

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

function Target({ clips }: { clips: Clip[] }) {
  const session = useSession();
  if (!clips.length) return null;
  const picked = session.selected.includes(clips[0].id);
  return (
    <p className="aimed">
      <b>{clips.length > 1 ? `${clips.length} ${session.say('many')}` : clipName(session, clips[0])}</b>
      {!picked && <span>{session.say('underHead')}</span>}
    </p>
  );
}

const KINDS: TransitionKind[] = ['cut', 'dissolve', 'dip', 'slide', 'zoom', 'wipe'];

function TransitionPanel() {
  const session = useSession();
  const { say } = session;
  useTime(0.2);
  const seen = session.target((c) => c.kind !== 'audio');
  const now = seen[0]?.transition;
  const all = () => session.edit((p) => {
    const row = p.clips.filter((c) => p.tracks.some((t) => t.id === c.trackId && t.kind === 'video')).sort((a, b) => a.start - b.start).slice(1).map((c) => c.id);
    return mapClips(p, row, (c) => ({ ...c, transition: now ?? { kind: 'dissolve', length: 0.6 } }));
  });
  return (
    <>
      <Target clips={seen} />
      <div className="grid2">
        {KINDS.map((kind) => (
          <button key={kind} type="button" className={`shot tr-${kind}`} disabled={!seen.length} aria-pressed={now?.kind === kind} onClick={() => session.editTarget(seen, (c) => ({ ...c, transition: { ...c.transition, kind } }))}>
            <span className="shot-x" aria-hidden="true"><img src="/sample/dome.webp" alt="" width="256" height="144" /><img src="/sample/canal.webp" alt="" width="256" height="144" /></span>
            <span>{say(`k_${kind}`)}</span>
          </button>
        ))}
      </div>
      {!seen.length ? <p className="note">{say('addFirst')}</p> : (
        <>
          <Slider label={say('length')} value={now!.length} min={0.1} max={3} step={0.05} digits={2} unit=" s" disabled={now!.kind === 'cut'} onChange={(length) => session.editTarget(seen, (c) => ({ ...c, transition: { ...c.transition, length } }), 'transition')} />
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
  useTime(0.2);
  const clips = session.target((c) => c.kind === 'video' || c.kind === 'image');
  const [clip] = clips;
  if (!clip) return <p className="note">{say('addFirst')}</p>;
  if (session.grader && !session.grader.works) return <p className="note">{say('noGl')}</p>;
  const change = (values: Partial<Clip>, tag = '') => session.editTarget(clips, (c) => (c.mediaId ? { ...c, ...values } : c), tag);
  return (
    <>
      <Target clips={clips} />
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
            <span className={`shot-p a-${starter.aspect}`}><span style={{ backgroundImage: `url(/sample/${['climb', 'canal', 'launch', 'hall', 'lab', 'pad'][i]}.webp)` }}>
              {starter.id === 'react' && <em style={{ backgroundImage: 'url(/sample/crew.webp)' }} />}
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
  if (!silence?.ids.length) return <NeedVoice lead={say('needSound')} />;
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

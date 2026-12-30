'use client';

/* The right side: everything that can be changed about the selected clip, or about the whole video when nothing is selected.
   find: Writing in a text that is not on the picture moves the playhead to it, so the change can be seen. */
import { useEffect, useRef, useState, type PointerEvent as Press, type ReactNode } from 'react';
import { wheelRgb } from '@/lib/grade';
import { hasKey, removeKey, setKey, setValue, valueAt } from '@/lib/motion';
import { beats } from '@/lib/audio';
import { retext } from '@/lib/captions';
import { applyLayout, type LayoutId } from '@/lib/layouts';
import { clamp, fileSize, frameSize, NEUTRAL, newClip, newId, timecode, type Clip, type Ease, type Project, type Prop, type Resolution, type TextProps, type Wheel, type WordMotion } from '@/lib/project';
import { addClip, mapClips, setSpeed } from '@/lib/timeline';
import { Icon, type IconName } from '@/ui/Icon';
import { Button, Field, IconButton, Segments, Select, Slider, Swatches, Switch } from '@/ui/ui';
import { facesSupported, type Spot } from './engine/reframe';
import { FONT_IDS } from './Captions';
import { COLORS, Meter, Shapes, STYLES } from './Panels';
import { useModel } from './Talk';
import { VoiceShape } from './Check';
import { WorkBar } from './WorkBar';
import { useSession, useTime } from './session';
import { clipName } from './Timeline';

type Tab = 'picture' | 'colour' | 'speed' | 'sound' | 'text' | 'motion';
const KIND_ICON: Record<Clip['kind'], IconName> = { video: 'media', image: 'image', audio: 'music', text: 'text', sticker: 'sticker' };
const WORD_MOTIONS: WordMotion[] = ['none', 'appear', 'highlight', 'bar', 'fill', 'pop', 'underline', 'dim', 'single', 'type'];
const EASE: Ease[] = ['linear', 'in', 'out', 'inOut', 'hold'];

export function Inspector() {
  const session = useSession();
  const { say, clips } = session;
  const [tab, setTab] = useState<Tab>('picture');
  const clip = clips[0];
  if (!clip) return <ProjectSettings />;
  const hasSound = clip.mediaId && session.media(clip)?.kind !== 'image';
  const tabs: Tab[] = clip.kind === 'text' ? ['text', 'motion'] : clip.kind === 'sticker' ? ['motion'] : clip.kind === 'audio' ? ['sound', 'speed'] : clip.kind === 'image' ? ['picture', 'colour'] : ['picture', 'colour', 'speed', 'sound'];
  const now = tabs.includes(tab) ? tab : tabs[0];
  return (
    <>
      <p className="who"><Icon name={clips.length > 1 ? 'copy' : KIND_ICON[clip.kind]} size={18} /><b>{clips.length > 1 ? `${clips.length} ${say('many')}` : clipName(session, clip)}</b>{clips.length === 1 && <span className="num">{timecode(clip.length)}</span>}</p>
      {tabs.length > 1 && <Segments label={say('edit')} tabs="inspector" value={now} onChange={setTab} options={tabs.map((value) => ({ value, label: say(value) }))} />}
      <div id="inspector" role={tabs.length > 1 ? 'tabpanel' : undefined} aria-label={say(now)} className="stack">
        {now === 'picture' && <><Transform clip={clip} /><Frame clip={clip} /></>}
        {now === 'motion' && <Transform clip={clip} />}
        {now === 'colour' && <Colour clip={clip} />}
        {now === 'speed' && <Speed clip={clip} />}
        {now === 'sound' && (hasSound ? <Sound clip={clip} /> : <p className="note">{say('noSound')}</p>)}
        {now === 'text' && clip.text && <TextForm clip={clip} text={clip.text} />}
      </div>
    </>
  );
}

function Animated({ clip, prop, label, ...rest }: { clip: Clip; prop: Prop; label: string; min: number; max: number; step?: number; unit?: string; scale?: number; digits?: number; reset?: number }) {
  const session = useSession();
  const { say } = session;
  const t = useTime(0.04) - clip.start;
  const on = hasKey(clip, prop, t);
  const inside = t >= -0.02 && t <= clip.length + 0.02;
  return (
    <Slider {...rest} label={label} value={valueAt(clip, prop, t)} onChange={(value) => session.editClips((c) => setValue(c, prop, value, session.time - c.start), `${prop}-${clip.id}`)} extra={
      <IconButton icon="key" className="keyb" data-has={Boolean(clip.keys[prop]?.length)} aria-pressed={on} disabled={!inside} label={`${say(on ? 'dropKey' : 'addKey')}: ${label}`} onClick={() => session.editClips((c) => (on ? removeKey(c, prop, t) : setKey(c, prop, t, valueAt(c, prop, t))))} />
    } />
  );
}

function Easing({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  const t = useTime(0.04) - clip.start;
  const props = Object.keys(clip.keys) as Prop[];
  if (!props.length) return null;
  const here = props.filter((prop) => hasKey(clip, prop, t));
  const ease = here.length ? clip.keys[here[0]]!.find((k) => Math.abs(k.t - t) < 0.02)!.ease : null;
  return (
    <div className="group">
      {ease && <Select label={say('easing')} value={ease} options={EASE.map((value) => ({ value, label: say(`e_${value}`) }))} onChange={(value) => session.editClips((c) => ({ ...c, keys: Object.fromEntries(Object.entries(c.keys).map(([prop, keys]) => [prop, keys.map((k) => (Math.abs(k.t - t) < 0.02 ? { ...k, ease: value } : k))])) }))} />}
      <Button size={32} onClick={() => session.editClips((c) => (Object.keys(c.keys) as Prop[]).reduce((out, prop) => ({ ...out, [prop]: valueAt(c, prop, t) }), { ...c, keys: {} }))}>{say('noKeys')}</Button>
    </div>
  );
}

function Transform({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  return (
    <div className="group">
      <Animated clip={clip} prop="x" label={say('posX')} min={-0.5} max={1.5} step={0.001} scale={100} unit="%" reset={0.5} />
      <Animated clip={clip} prop="y" label={say('posY')} min={-0.5} max={1.5} step={0.001} scale={100} unit="%" reset={0.5} />
      <Animated clip={clip} prop="scale" label={say('scale')} min={0.05} max={4} scale={100} unit="%" reset={1} />
      <Animated clip={clip} prop="rotation" label={say('rotation')} min={-180} max={180} step={1} unit="°" reset={0} />
      <Animated clip={clip} prop="opacity" label={say('opacity')} min={0} max={1} scale={100} unit="%" reset={1} />
      {clip.sticker && <Swatches label={say('color')} value={clip.chroma?.color ?? '#ff5a4f'} colors={COLORS} custom={say('custom')} onChange={(color) => session.editClips((c) => ({ ...c, chroma: { color, range: 0, soft: 0, spill: 0 } }), 'color')} />}
      <Easing clip={clip} />
    </div>
  );
}

function Frame({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  const [faces, setFaces] = useState(false);
  useEffect(() => void facesSupported().then(setFaces), []);
  const change = (values: Partial<Clip>, tag = '') => session.editClips((c) => ({ ...c, ...values }), tag);
  const follow = async (by: 'motion' | 'face' | Spot) => {
    const result = await session.follow(clip, by);
    if (result === 'still' || result === 'tight') session.notify({ text: say(result === 'still' ? 'noMotion' : 'needsRoom') });
  };
  const pick = () => session.set({ aim: { name: 'pickSpot', pick: (x, y) => void follow({ x, y, t: clamp(session.time - clip.start, 0, clip.length) }) } });
  const crop = (side: 'l' | 'r' | 't' | 'b', label: string) => <Slider label={label} value={clip.crop[side]} min={0} max={0.45} scale={100} unit="%" reset={0} onChange={(v) => session.editClips((c) => ({ ...c, crop: { ...c.crop, [side]: v } }), `crop-${side}`)} />;
  return (
    <>
      <div className="group">
        <h3>{say('fit')}</h3>
        <Segments label={say('fit')} value={clip.fit} onChange={(fit) => change({ fit })} options={[{ value: 'cover', label: say('cover') }, { value: 'contain', label: say('contain') }]} />
        <div className="row2">
          <Button size={32} icon="rotate" onClick={() => session.editClips((c) => setValue(c, 'rotation', ((valueAt(c, 'rotation', session.time - c.start) + 270) % 360) - 180, session.time - c.start))}>90°</Button>
          <Button size={32} icon="flip" aria-pressed={clip.flip} onClick={() => change({ flip: !clip.flip })}>{say('flip')}</Button>
        </div>
      </div>
      {clip.kind === 'video' && (
        <div className="group">
          <h3>{say('follow')}</h3>
          <p className="note">{say('followNote')}</p>
          {session.work?.name === 'following' ? <WorkBar /> : session.aim ? <p className="note warn">{say('pickSpot')} <Button size={32} onClick={() => session.set({ aim: null })}>{say('cancel')}</Button></p> : (
            <div className="row2">
              <Button size={32} icon="motion" onClick={() => void follow('motion')}>{say('byMotion')}</Button>
              <Button size={32} icon="safe" onClick={pick}>{say('bySpot')}</Button>
              {faces && <Button size={32} icon="people" onClick={() => void follow('face')}>{say('byFace')}</Button>}
            </div>
          )}
          {!faces && <p className="note">{say('noFaces')}</p>}
        </div>
      )}
      {clip.kind === 'video' && <Layouts clip={clip} />}
      {clip.kind === 'video' && <Person clip={clip} />}
      <div className="group"><h3>{say('crop')}</h3>{crop('l', say('left'))}{crop('r', say('right'))}{crop('t', say('top'))}{crop('b', say('bottom'))}</div>
    </>
  );
}

function Layouts({ clip }: { clip: Clip }) {
  const session = useSession();
  const { project, say } = session;
  const now: LayoutId = clip.layout !== 'main' ? 'fill' : Math.abs(clip.y - 0.25) < 0.001 && clip.crop.l + clip.crop.r > 0 ? 'two' : 'screen';
  const [spots, setSpots] = useState({ two: { a: 0.28, b: 0.72 }, screen: { a: 0.86, b: 0.82 } });
  const put = (layout: LayoutId, at = spots, tag = '') => session.edit((p) => {
    const tall = p.format.aspect === 'vertical' || p.format.aspect === 'portrait' || layout === 'fill';
    const next: Project = tall ? p : { ...p, format: { ...p.format, aspect: 'vertical' } };
    return applyLayout(next, [clip.id], layout, frameSize(next), layout === 'screen' ? at.screen : at.two);
  }, tag);
  const spot = (which: 'two' | 'screen', side: 'a' | 'b', label: string) => (
    <Slider label={label} value={spots[which][side]} min={0} max={1} scale={100} unit="%" onChange={(v) => {
      const next = { ...spots, [which]: { ...spots[which], [side]: v } };
      setSpots(next);
      put(which, next, `layout-${side}`);
    }} />
  );
  if (clip.layout && clip.layout !== 'main') return null;
  return (
    <div className="group">
      <h3>{say('layoutOf')}</h3>
      <Segments label={say('layoutOf')} value={now} onChange={(layout) => put(layout)} options={(['fill', 'two', 'screen'] as const).map((value) => ({ value, label: say(`y_${value}`) }))} />
      {now === 'two' && <>{spot('two', 'a', say('personA'))}{spot('two', 'b', say('personB'))}</>}
      {now === 'screen' && <>{spot('screen', 'a', say('faceX'))}{spot('screen', 'b', say('faceY'))}</>}
      {now === 'fill' ? <p className="note">{say('layoutNote')}</p> : project.format.aspect === 'wide' && <p className="note">{say('needsRoom')}</p>}
    </div>
  );
}

function Person({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  const [model] = useModel('person');
  const mode = clip.matte?.mode ?? 'none';
  const put = async (next: 'none' | 'blur' | 'remove') => {
    if (next !== 'none' && !session.assets.get(clip.mediaId!)?.masks && !(await session.findPerson(clip))) return;
    session.edit((p) => mapClips(p, [clip.id], (c) => ({ ...c, matte: next === 'none' ? null : { mode: next, amount: c.matte?.amount ?? 0.5 } })));
  };
  const there = model && model.state !== 'absent';
  return (
    <div className="group">
      <h3>{say('person')}</h3>
      {session.work?.name === 'findingPerson' ? <WorkBar /> : <Segments label={say('person')} value={mode} onChange={(v) => void put(v)} options={(['none', 'blur', 'remove'] as const).map((value) => ({ value, label: say(`b_${value}`), disabled: !there && value !== 'none' }))} />}
      {clip.matte?.mode === 'blur' && <Slider label={say('blurBy')} value={clip.matte.amount} min={0} max={1} scale={100} unit="%" onChange={(amount) => session.editClips((c) => (c.matte ? { ...c, matte: { ...c.matte, amount } } : c), 'matte')} />}
      {model?.state === 'absent' && <p className="note">{say('noPerson')}</p>}
      {model?.state === 'offered' && <p className="note">{say('modelNote')} {fileSize(model.bytes)}.</p>}
    </div>
  );
}

function ColourWheel({ label, value, onChange }: { label: string; value: Wheel; onChange: (value: Wheel) => void }) {
  const session = useSession();
  const pad = useRef<HTMLDivElement>(null);
  const put = (event: Press) => {
    const area = pad.current!.getBoundingClientRect();
    const x = ((event.clientX - area.left) / area.width) * 2 - 1;
    const y = 1 - ((event.clientY - area.top) / area.height) * 2;
    const far = Math.max(1, Math.hypot(x, y));
    onChange({ ...value, x: Math.abs(x) < 0.05 && Math.abs(y) < 0.05 ? 0 : x / far, y: Math.abs(x) < 0.05 && Math.abs(y) < 0.05 ? 0 : y / far });
  };
  const [r, g, b] = wheelRgb({ ...value, level: 0 }).map((v) => Math.round(128 + v * 110));
  return (
    <div className="wheel">
      <div ref={pad} className="wheel-p" tabIndex={0} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.hypot(value.x, value.y) * 100)} aria-valuetext={`${Math.round(value.x * 100)}, ${Math.round(value.y * 100)}`}
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), put(e))} onPointerMove={(e) => e.buttons && put(e)} onDoubleClick={() => onChange({ x: 0, y: 0, level: 0 })}
        onKeyDown={(e) => {
          const by = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key];
          if (!by) return;
          e.preventDefault();
          e.stopPropagation();
          onChange({ ...value, x: clamp(value.x + by[0], -1, 1), y: clamp(value.y + by[1], -1, 1) });
        }}>
        <i style={{ left: `${50 + value.x * 44}%`, top: `${50 - value.y * 44}%`, background: `rgb(${r} ${g} ${b})` }} />
      </div>
      <span>{label}</span>
      <input type="range" min={-0.5} max={0.5} step={0.01} value={value.level} aria-label={`${label}: ${session.say('brightness')}`} onChange={(e) => onChange({ ...value, level: Number(e.target.value) })} />
    </div>
  );
}

function Colour({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  if (session.grader && !session.grader.works) return <p className="note">{say('noGl')}</p>;
  const { grade, chroma } = clip;
  const others = session.project.clips.filter((c) => c.mediaId === clip.mediaId && c.id !== clip.id);
  const change = (values: Partial<typeof grade>, tag: string) => session.editClips((c) => ({ ...c, grade: { ...c.grade, ...values } }), tag);
  const slider = (name: 'exposure' | 'contrast' | 'saturation' | 'temperature' | 'tint' | 'fade' | 'vignette' | 'vibrance' | 'hue' | 'clarity' | 'glow' | 'grain', min = -1) => <Slider key={name} label={say(name)} value={grade[name]} min={min} max={1} scale={100} reset={0} onChange={(v) => change({ [name]: v }, name)} />;
  const key = (values: Partial<NonNullable<typeof chroma>>) => session.editClips((c) => ({ ...c, chroma: { ...(c.chroma ?? { color: '#2bb04f', range: 0.3, soft: 0.25, spill: 0.8 }), ...values } }), 'chroma');
  return (
    <>
      <div className="group">
        <div className="row2"><Button icon="wand" onClick={() => session.autoColour()}>{say('autoColour')}</Button><Button icon="looks" onClick={() => session.set({ panel: 'looks' })}>{say('looks')}</Button></div>
        {(['exposure', 'contrast', 'saturation', 'vibrance', 'temperature', 'tint', 'hue'] as const).map((name) => slider(name))}
      </div>
      <div className="group">
        <h3>{say('wheels')}</h3>
        <div className="wheels">{(['shadows', 'midtones', 'highlights'] as const).map((name) => <ColourWheel key={name} label={say(name)} value={grade[name]} onChange={(v) => change({ [name]: v }, name)} />)}</div>
      </div>
      <div className="group">
        <h3>{say('effects')}</h3>
        {slider('clarity')}{slider('glow', 0)}{slider('grain', 0)}{slider('fade', 0)}{slider('vignette', 0)}
        {others.length > 0 && <Button size={32} onClick={() => (session.edit((p) => mapClips(p, others.map((c) => c.id), (c) => ({ ...c, grade, look: clip.look, lookMix: clip.lookMix }))), session.notify({ text: say('sameDone') }))}>{say('sameColour')}</Button>}
        <Button size={32} icon="undo" onClick={() => session.editClips((c) => ({ ...c, grade: NEUTRAL, look: 'none' }))}>{say('reset')}</Button>
      </div>
      <div className="group">
        <Switch label={say('chroma')} on={Boolean(chroma)} onChange={(on) => (on ? key({}) : session.editClips((c) => ({ ...c, chroma: null })))} />
        {chroma && (
          <>
            <Swatches label={say('keyColour')} value={chroma.color} colors={['#2bb04f', '#00b140', '#0047bb']} custom={say('custom')} onChange={(color) => key({ color })} />
            <Slider label={say('range')} value={chroma.range} min={0.02} max={0.8} scale={100} onChange={(range) => key({ range })} />
            <Slider label={say('soft')} value={chroma.soft} min={0} max={1} scale={100} onChange={(soft) => key({ soft })} />
            <Slider label={say('spill')} value={chroma.spill} min={0} max={1} scale={100} onChange={(spill) => key({ spill })} />
          </>
        )}
      </div>
    </>
  );
}

function Speed({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  const ramp = clip.speed !== clip.speedEnd;
  const [open, setOpen] = useState(ramp);
  const set = (speed: number, end: number) => session.edit((p) => setSpeed(p, clip.id, speed, end), 'speed');
  return (
    <div className="group">
      <div className="chips">{[0.25, 0.5, 1, 1.5, 2, 4].map((v) => <Button key={v} size={32} className="b-tight" aria-pressed={clip.speed === v && clip.speedEnd === v} onClick={() => (setOpen(false), set(v, v))}>{v}x</Button>)}</div>
      <Slider label={say('speedNow')} value={clip.speed} min={0.25} max={4} step={0.05} digits={2} unit="x" reset={1} onChange={(v) => set(v, open ? clip.speedEnd : v)} />
      <Switch label={say('ramp')} on={open} onChange={(on) => (setOpen(on), !on && set(clip.speed, clip.speed))} />
      {open && <Slider label={say('speedEnd')} value={clip.speedEnd} min={0.25} max={4} step={0.05} digits={2} unit="x" onChange={(v) => set(clip.speed, v)} />}
      <Switch label={say('keepPitch')} on={clip.keepPitch} onChange={(keepPitch) => session.editClips((c) => ({ ...c, keepPitch }))} />
      <p className="note">{say('lengthNow')}: <b className="num">{clip.length.toFixed(2)} s</b></p>
    </div>
  );
}

function Sound({ clip }: { clip: Clip }) {
  const session = useSession();
  const { say } = session;
  const change = (values: Partial<Clip>, tag: string) => session.editClips((c) => ({ ...c, ...values }), tag);
  const sound = session.assets.get(clip.mediaId!)?.sound;
  if (!sound) return <p className="note">{say('noSound')}</p>;
  const markBeats = () => {
    const found = beats(sound.channels[0], sound.sampleRate).map((t) => clip.start + (t - clip.from) / clip.speed).filter((t) => t >= clip.start && t < clip.start + clip.length);
    if (!found.length) return session.notify({ text: say('noBeats') });
    session.edit((p) => ({ ...p, markers: [...p.markers, ...found.map((t) => ({ id: newId(), t, color: '#4c8dff' }))] }));
  };
  return (
    <>
      <div className="group">
        <Animated clip={clip} prop="volume" label={say('volume')} min={0} max={2} scale={100} unit="%" reset={1} />
        <Slider label={say('fadeIn')} value={clip.fadeIn} min={0} max={Math.min(10, clip.length)} step={0.1} digits={1} unit=" s" reset={0} onChange={(fadeIn) => change({ fadeIn }, 'fadeIn')} />
        <Slider label={say('fadeOut')} value={clip.fadeOut} min={0} max={Math.min(10, clip.length)} step={0.1} digits={1} unit=" s" reset={0} onChange={(fadeOut) => change({ fadeOut }, 'fadeOut')} />
        <Meter />
        <Easing clip={clip} />
      </div>
      <div className="group">
        <h3>{say('denoise')}</h3>
        {session.work?.name === 'cleaning' ? <WorkBar /> : <Segments label={say('denoise')} value={clip.clean} onChange={(clean) => void session.setClean(clean)} options={([0, 1, 2, 3] as const).map((value) => ({ value, label: say(`n_${value}`) }))} />}
        <p className="note">{say('denoiseNote')}</p>
        <Switch label={say('gate')} note={say('gateNote')} on={clip.gate !== null} onChange={(on) => change({ gate: on ? -44 : null }, 'gate')} />
        {clip.gate !== null && <Slider label={say('threshold')} value={clip.gate} min={-70} max={-15} step={1} unit=" dB" onChange={(gate) => change({ gate }, 'gate')} />}
      </div>
      <VoiceShape clip={clip} />
      {session.project.tracks.some((t) => t.id === clip.trackId && t.kind === 'music') && <Button icon="marker" onClick={markBeats}>{say('beats')}</Button>}
      <Button icon="search" onClick={() => session.set({ panel: 'check' })}>{say('check')}</Button>
      <Button icon="silence" onClick={() => session.set({ panel: 'silence' })}>{say('find')}</Button>
      {clip.kind === 'video' && <Button icon="music" onClick={() => session.edit((p) => mapClips(addClip(p, { ...newClip('', 'audio'), mediaId: clip.mediaId, start: clip.start, length: clip.length, from: clip.from, speed: clip.speed, speedEnd: clip.speedEnd, volume: clip.volume }, 'voice'), [clip.id], (c) => ({ ...c, volume: 0, keys: { ...c.keys, volume: undefined } })))}>{say('detach')}</Button>}
    </>
  );
}

function TextForm({ clip, text }: { clip: Clip; text: TextProps }) {
  const session = useSession();
  const { say } = session;
  const change = (values: Partial<TextProps>, tag = '') => session.editClips((c) => (c.text ? { ...c, text: { ...c.text, ...values } } : c), tag);
  const choice = <T extends string>(list: readonly T[], name: (v: T) => string) => list.map((value) => ({ value, label: name(value) }));
  const motions = ['none', 'fade', 'rise', 'pop', 'slide', 'blur'] as const;
  const find = () => {
    if (session.time >= clip.start && session.time < clip.start + clip.length) return;
    session.pause();
    session.seek(clip.start + Math.min(1, clip.length / 2));
  };
  return (
    <>
      <div className="group">
        <Field label={say('content')}><textarea className="inp" rows={3} value={text.text} onFocus={find} onChange={(e) => session.editClips((c) => retext(c, e.target.value), 'text')} /></Field>
        <Select label={say('style')} value={text.style} options={choice(STYLES, (v) => say(`s_${v}`))} onChange={(style) => change({ style })} />
        <Select label={say('font')} value={text.font} options={choice(FONT_IDS, (v) => say(`f_${v}`))} onChange={(font) => change({ font })} />
        <Slider label={say('scale')} value={text.size} min={0.03} max={0.35} step={0.005} scale={1000} onChange={(size) => change({ size }, 'size')} />
        <Slider label={say('widest')} value={text.wide} min={0.3} max={1} scale={100} unit="%" reset={0.86} onChange={(wide) => change({ wide }, 'wide')} />
        <Swatches label={say('color')} value={text.color} colors={COLORS} custom={say('custom')} onChange={(color) => change({ color }, 'color')} />
        <Swatches label={say('accent')} value={text.accent} colors={COLORS} custom={say('custom')} onChange={(accent) => change({ accent }, 'accent')} />
        <Segments label={say('align')} value={text.align} onChange={(align) => change({ align })} options={[{ value: 'left', label: say('left'), icon: 'alignl' }, { value: 'center', label: say('center'), icon: 'align' }, { value: 'right', label: say('right'), icon: 'alignr' }]} />
        <Switch label={say('upper')} on={text.upper} onChange={(upper) => change({ upper })} />
      </div>
      <div className="group">
        <Select label={say('motionIn')} value={text.motionIn} options={choice(motions, (v) => say(`m_${v}`))} onChange={(motionIn) => change({ motionIn })} />
        <Select label={say('motionOut')} value={text.motionOut} options={choice(motions, (v) => say(`m_${v}`))} onChange={(motionOut) => change({ motionOut })} />
        <Select label={say('words')} value={text.words} options={choice(WORD_MOTIONS, (v) => say(`w_${v}`))} onChange={(words) => change({ words })} />
        {clip.caption && <Button onClick={() => session.edit((p) => mapClips(p, p.clips.filter((c) => c.caption).map((c) => c.id), (c) => ({ ...c, x: clip.x, y: clip.y, scale: clip.scale, text: { ...text, text: c.text!.text } })))}>{say('applyAll')}</Button>}
      </div>
    </>
  );
}

function ProjectSettings(): ReactNode {
  const session = useSession();
  const { project, say } = session;
  const { format } = project;
  const set = (values: Partial<typeof format>) => session.edit((p) => ({ ...p, format: { ...p.format, ...values } }), 'format');
  return (
    <div className="stack">
      <div className="who-p"><p className="who"><Icon name="media" size={18} /><b>{say('wholeVideo')}</b></p><p className="note">{say('nothing')}</p></div>
      <div className="group">
        <h3>{say('format')}</h3>
        <Shapes />
        <div className="row2"><Select<Resolution> label={say('resolution')} value={format.resolution} options={[480, 720, 1080, 1440, 2160].map((value) => ({ value: value as Resolution, label: `${value}p${value === 2160 ? ' (4K)' : ''}` }))} onChange={(resolution) => set({ resolution })} />
        <Select label={say('fps')} value={format.fps} options={([24, 25, 30, 50, 60] as const).map((value) => ({ value, label: String(value) }))} onChange={(fps) => set({ fps })} /></div>
        <Swatches label={say('background')} value={format.background} colors={['#000000', ...COLORS.slice(0, 7)]} custom={say('custom')} onChange={(background) => set({ background })} />
      </div>
      <div className="group">
        <Switch label={say('duck')} on={project.duck > 0} onChange={(on) => session.edit((p) => ({ ...p, duck: on ? 12 : 0 }))} />
        <Slider label={say('master')} value={project.master} min={0} max={2} scale={100} unit="%" reset={1} onChange={(master) => session.edit((p) => ({ ...p, master }), 'master')} />
      </div>
    </div>
  );
}


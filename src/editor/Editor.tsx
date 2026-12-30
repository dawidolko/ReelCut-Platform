'use client';

/* The editing suite: top bar, tools, picture, inspector and timeline, with its own layout on a phone.
   TOOLS: Where a `?tool=` address leads. The older names keep working.
   Reloading the page must not open the dialog again.
   Choosing a spot happens on the picture, so the sheet in front of it goes away.
   React listens on the document too, so a key that a control has used arrives here as well, marked as
   handled.
   iPhones have no full screen for pages, so the preview covers the window instead.
   The first height comes from the style sheet, so it is measured once the timeline stands.
   PhoneBar: The bottom bar of the phone: tools, or what can be done with the selected clip. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import '@/ui/ui.css';
import './editor.css';
import { takeInbox } from '@/lib/inbox';
import { unpackProject, packProject } from '@/lib/archive';
import { emptyProject, frameCode, frameSize, timecode, type Locale } from '@/lib/project';

import { isLocked, mapClips, moveClips, stepClip, totalLength } from '@/lib/timeline';
import { editorPath, home } from '@/content/routes';
import { LogoMark } from '@/components/Logo';
import { Icon, type IconName } from '@/ui/Icon';
import { Button, Dialog, IconButton, Menu, Toast, useToast, type MenuItem } from '@/ui/ui';
import { deleteProject, listProjects, saveFile, type Saved } from './engine/store';
import { download } from './engine/export';
import { ExportDialog, sendAll, useQueue } from './ExportDialog';
import { Inspector } from './Inspector';
import { Panel, PANELS } from './Panels';
import { Session, SessionContext, useSession, useTime, type PanelId } from './session';
import { Stage } from './Stage';
import { Tidy } from './Tidy';
import { Timeline } from './Timeline';
import { Tour, TourInvite, tourSeen } from './Tour';

const TOOLS: Record<string, PanelId | 'export' | 'speed'> = { media: 'media', check: 'check', cut: 'media', silence: 'silence', crop: 'templates', captions: 'captions', music: 'sound', sound: 'sound', adjust: 'looks', looks: 'looks', text: 'text', stickers: 'stickers', transitions: 'transitions', record: 'record', templates: 'templates', export: 'export', speed: 'speed', transcript: 'transcript', words: 'transcript', clips: 'clips', highlights: 'clips', noise: 'sound' };

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = matchMedia('(max-width: 859px), (max-height: 520px)');
    const read = () => setNarrow(query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  }, []);
  return narrow;
}

export function Editor({ locale }: { locale: Locale }) {
  const session = useMemo(() => new Session(locale), [locale]);
  useEffect(() => {
    const wanted = new URLSearchParams(location.search);
    const tool = TOOLS[wanted.get('tool') ?? ''];
    if (tool && tool !== 'export' && tool !== 'speed') session.panel = tool;
    else if (matchMedia('(max-width: 859px), (max-height: 520px)').matches) session.panel = null;
    const aspect = wanted.get('format');
    void (async () => {
      const waiting = wanted.has('tidy') ? await takeInbox() : [];
      const sample = wanted.get('sample');
      await session.begin(sample === 'film' || sample === 'green' ? sample : sample !== null || wanted.has('tour'), aspect === 'vertical' || aspect === 'square' || aspect === 'portrait' ? aspect : undefined);
      if (waiting.length) {
        await session.open(emptyProject(waiting[0].name.replace(/\.[^.]+$/, '')));
        await session.addFiles(waiting);
      }
      if (wanted.has('tidy')) history.replaceState(null, '', location.pathname);
    })();
    return () => session.player.destroy();
  }, [session, locale]);
  return (
    <SessionContext value={session}>
      <Suite />
    </SessionContext>
  );
}

const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || target.matches('textarea, select, input:not([type=range]):not([type=checkbox]):not([type=color])'));

function Suite() {
  const session = useSession();
  const { project, say, locale } = session;
  const narrow = useNarrow();
  const picker = useRef<HTMLInputElement>(null);
  const projectFile = useRef<HTMLInputElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [note, setNote] = useToast();
  const [dialog, setDialog] = useState<'export' | 'projects' | 'keys' | 'tidy' | null>(null);
  const [firstKind, setFirstKind] = useState<'mp4' | 'gif' | 'sound'>('mp4');
  const [edit, setEdit] = useState(false);
  const [over, setOver] = useState(false);
  const [light, setLight] = useState(false);
  const [tour, setTour] = useState<'ask' | 'on' | null>(null);
  const queue = useQueue();
  session.notify = setNote;
  session.send = (projects) => (setDialog('export'), void sendAll(queue, session, projects));

  useEffect(() => {
    setLight(document.documentElement.dataset.theme === 'light');
    const wanted = new URLSearchParams(location.search);
    if (wanted.get('tool') === 'export') {
      const as = wanted.get('as');
      if (as === 'gif' || as === 'sound') setFirstKind(as);
      setDialog('export');
    }
    if (wanted.has('tidy')) setDialog('tidy');
    if (wanted.has('tour')) setTour('on');
    else if (wanted.has('sample') && !tourSeen()) setTour('ask');
  }, []);
  useEffect(() => {
    if (session.aim) setEdit(false);
  }, [session.aim]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => (session.saved === 'busy' || queue.running) && event.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [session, queue]);

  const files = () => picker.current?.click();
  session.pick = files;
  const theme = () => {
    const next = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    setLight(!light);
    try {
      localStorage.setItem('reelcut:theme', next);
    } catch {
      /* Private mode: the choice lasts until the page is closed. */
    }
  };
  const fresh = async (sample: boolean | 'film' | 'green') => {
    await session.save();
    if (sample) await session.begin(sample);
    else await session.open(emptyProject(say('untitled')));
  };
  const learn = async () => {
    setDialog(null);
    await fresh(true);
    setTour('on');
  };
  const pack = () => {
    const blobs = new Map(project.media.filter((m) => !m.sample).flatMap((m) => (session.assets.has(m.id) ? [[m.id, session.assets.get(m.id)!.blob] as const] : [])));
    download(packProject(project, blobs), `${project.name || 'project'}.reelcut`);
  };
  const unpack = async (file: File) => {
    try {
      const found = await unpackProject(file);
      await session.save();
      await Promise.all([...found.files].map(([id, blob]) => saveFile(id, blob)));
      await session.open(found.project);
      void session.save();
    } catch {
      setNote({ text: say('badFile') });
    }
  };
  const openPanel = (id: PanelId | null) => {
    setEdit(false);
    session.set({ panel: id });
  };

  const onKey = useCallback((event: KeyboardEvent) => {
    if (event.defaultPrevented || typing(event.target) || document.querySelector('dialog[open]')) return;
    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (event.target instanceof HTMLElement && event.target.matches('input[type=range]') && /^(arrow|home|end|page)/.test(key)) return;
    const { fps } = session.project.format;
    const step = (by: number) => (session.pause(), session.seek(session.time + by));
    const run = (work: () => void) => (event.preventDefault(), work());
    if (command) {
      if (key === 'z') return run(() => (event.shiftKey ? session.redo() : session.undo()));
      if (key === 'y') return run(() => session.redo());
      if (key === 'c' && !getSelection()?.toString()) return run(() => session.copy());
      if (key === 'x') return run(() => (session.copy(), session.remove()));
      if (key === 'v') return run(() => session.paste());
      if (key === 'd') return run(() => session.duplicate());
      if (key === 'a') return run(() => session.select(session.project.clips.filter((c) => !isLocked(session.project, c)).map((c) => c.id)));
      if (key === 's') return run(() => void session.save());
      if (key === 'e') return run(() => setDialog('export'));
      return;
    }
    const onButton = event.target instanceof HTMLElement && event.target.closest('button, a, [role=slider]') && (key === ' ' || key === 'enter');
    if (key === ' ' && !onButton) return run(() => void session.toggle(session.player.playing ? session.player.rate : 1));
    if (key === 'k') return run(() => session.pause());
    if (key === 'l' || key === 'j') {
      const sign = key === 'l' ? 1 : -1;
      const now = session.player.playing && Math.sign(session.player.rate) === sign ? Math.abs(session.player.rate) : 0;
      return run(() => void (now >= 4 ? undefined : session.toggle(sign * (now ? now * 2 : 1))));
    }
    if (key === 'arrowleft' || key === 'arrowright') {
      const by = (key === 'arrowleft' ? -1 : 1) * (event.shiftKey ? 1 : 1 / fps);
      if (event.altKey && session.selected.length) return run(() => session.edit((p) => moveClips(p, session.selected, by), 'key-move'));
      return run(() => step(by));
    }
    if (key === 'home') return run(() => step(-Infinity));
    if (key === 'end') return run(() => session.seek(totalLength(session.project)));
    if (key === 's') return run(() => session.split());
    if (key === 'm') return run(() => session.addMarker());
    if (key === 'n') return run(() => session.set({ snapping: !session.snapping }));
    if (key === 'delete' || key === 'backspace') return run(() => session.remove(event.shiftKey));
    if (key === 'i' || key === 'o') {
      const total = totalLength(session.project);
      const { time } = session;
      return run(() => session.edit((p) => {
        const range = key === 'i' ? { from: time, to: Math.max(p.range?.to ?? total, time + 0.1) } : { from: Math.min(p.range?.from ?? 0, time - 0.1), to: time };
        return { ...p, range: range.from <= 0 && range.to >= total ? null : { from: Math.max(0, range.from), to: range.to } };
      }));
    }
    if (key === 'escape') return session.aim ? session.set({ aim: null }) : session.select([]);
    if (key === '?') return run(() => setDialog('keys'));
    if (key === 'f') return run(() => void full());
  }, [session]);
  useEffect(() => {
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onKey]);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const pasted = [...(event.clipboardData?.files ?? [])];
      if (pasted.length && !typing(event.target)) void session.addFiles(pasted);
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, [session]);

  const [big, setBig] = useState(false);
  const full = async () => {
    const node = view.current!;
    if (document.fullscreenElement) return document.exitFullscreen();
    if (node.requestFullscreen) await node.requestFullscreen().catch(() => setBig(true));
    else setBig((v) => !v);
  };

  const other: Locale = locale === 'pl' ? 'en' : 'pl';
  const menu: MenuItem[] = [
    { label: say('projects'), icon: 'folder', onPick: () => setDialog('projects') },
    { label: say('newProject'), icon: 'plus', onPick: () => void fresh(false) },
    { label: say('openSample'), icon: 'media', onPick: () => void fresh(true) },
    { label: say('openTrailer'), icon: 'media', onPick: () => void fresh('film') },
    { label: say('openGreen'), icon: 'media', onPick: () => void fresh('green') },
    { label: say('openFile'), icon: 'upload', onPick: () => projectFile.current?.click() },
    { label: say('saveFile'), icon: 'download', onPick: pack, disabled: !project.clips.length },
    'line',
    { label: say('tour'), icon: 'help', onPick: () => void learn() },
    { label: say('shortcuts'), icon: 'keyboard', keys: '?', onPick: () => setDialog('keys') },
    { label: say('accessibility'), icon: 'access', onPick: () => setTimeout(() => document.querySelector<HTMLButtonElement>('.a11yp__toggle')?.click()) },
    { label: say(light ? 'dark' : 'light'), icon: light ? 'moon' : 'sun', onPick: theme },
    { label: say('language'), icon: 'globe', href: editorPath(other), lang: other },
    { label: say('guides'), icon: 'help', href: `${home(locale)}#tools` },
    'line',
    { label: say('sponsor'), icon: 'heart', href: 'https://github.com/sponsors/dawidolko', external: true },
    { label: say('coffee'), icon: 'heart', href: 'https://buycoffee.to/dawidolko', external: true },
  ];

  const running = queue.running;
  const stage = (
    <div ref={view} className={`viewer${big ? ' big' : ''}`}>
      <Stage onFiles={files} onTidy={() => setDialog('tidy')} onTour={() => void learn()} />
      <Transport narrow={narrow} onFull={() => (big ? setBig(false) : void full())} />
    </div>
  );
  const panelName = session.panel && say(session.panel);
  const docked = narrow && (edit || Boolean(session.panel));
  const [tall, setTall] = useState<number | null>(null);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    const read = () => !document.fullscreenElement && setFocus(false);
    document.addEventListener('fullscreenchange', read);
    return () => document.removeEventListener('fullscreenchange', read);
  }, []);
  const wholeScreen = () => {
    const root = document.documentElement;
    setFocus(!focus);
    if (focus) void (document.fullscreenElement && document.exitFullscreen());
    else void root.requestFullscreen?.().catch(() => undefined);
  };
  menu.splice(8, 0, { label: say(focus ? 'wholeScreenOff' : 'wholeScreen'), icon: 'full', onPick: wholeScreen });
  return (
    <main className={`suite${narrow ? ' narrow' : ''}`} data-panel={session.panel ?? undefined} data-docked={docked || undefined} data-focus={focus || undefined} data-tall={frameSize(project).height > frameSize(project).width || undefined} style={tall ? { '--tl': `${tall}px` } as React.CSSProperties : undefined} onDragOver={(event) => event.dataTransfer.types.includes('Files') && (event.preventDefault(), setOver(true))} onDragLeave={(event) => event.currentTarget === event.target && setOver(false)} onDrop={(event) => {
      event.preventDefault();
      setOver(false);
      if (event.dataTransfer.files.length) void session.addFiles(event.dataTransfer.files);
    }}>
      <h1 className="sr">{say('h1')}</h1>
      <input ref={picker} type="file" multiple accept="video/*,audio/*,image/*" hidden onChange={(event) => { void session.addFiles([...(event.target.files ?? [])]); event.target.value = ''; }} />
      <input ref={projectFile} type="file" accept=".reelcut" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void unpack(file); }} />

      <header className="top">
        <a className="top-logo" href={home(locale)} aria-label={say('home')}><LogoMark size={28} /></a>
        <Menu label={say('menu')} className="b b-36 b-quiet" trigger={narrow ? <Icon name="menu" /> : <>{say('menu')}<Icon name="down" /></>} items={menu} />
        <input className="top-name" aria-label={say('projectName')} value={project.name} maxLength={80} onChange={(event) => session.edit((p) => ({ ...p, name: event.target.value }), 'name')} onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()} />
        <span className="top-saved" role="status" data-state={session.saved}>{session.saved === 'yes' && <Icon name="check" size={16} />}{say(session.saved === 'yes' ? 'saved' : session.saved === 'busy' ? 'saving' : 'notSaved')}</span>
        <IconButton size={36} icon="undo" label={say('undo')} keys="Ctrl Z" disabled={!session.history.past.length} onClick={() => session.undo()} />
        <IconButton size={36} icon="redo" label={say('redo')} keys="Ctrl Shift Z" disabled={!session.history.future.length} onClick={() => session.redo()} />
        {!narrow && <i className="vr" />}
        {!narrow && <Button size={36} icon="wand" data-tool="tidy" onClick={() => setDialog('tidy')}>{say('tidy')}</Button>}
        <Button look="main" size={36} onClick={() => setDialog('export')}>{running ? <span className="num">{Math.round(running.share * 100)}%</span> : say('export')}</Button>
      </header>

      {!narrow && (
        <nav className="rail" aria-label={say('tools')}>
          {PANELS.map(({ id, icon }) => (
            <button key={id} type="button" aria-pressed={session.panel === id} onClick={() => openPanel(session.panel === id ? null : id)}><Icon name={icon} />{say(id)}</button>
          ))}
        </nav>
      )}
      {!narrow && session.panel && (
        <aside className="side left" aria-label={panelName ?? ''}>
          <div className="side-h"><h2>{panelName}</h2><IconButton icon="close" label={say('close')} onClick={() => openPanel(null)} /></div>
          <div className="side-b stack"><Panel id={session.panel} onFiles={files} /></div>
        </aside>
      )}
      {stage}
      {!narrow && <aside className="side right" aria-label={say('edit')}><div className="side-b"><Inspector /></div></aside>}
      {docked ? (
        <section className="words-dock" aria-label={edit ? say('edit') : panelName ?? ''}>
          <div className="side-h"><h2>{edit ? say('edit') : panelName}</h2><IconButton size={44} icon="close" label={say('close')} onClick={() => (edit ? setEdit(false) : openPanel(null))} /></div>
          <div className="side-b stack">{edit ? <Inspector /> : <Panel id={session.panel!} onFiles={files} />}</div>
        </section>
      ) : <Timeline phone={narrow} onEdit={() => narrow && setEdit(true)} />}
      <Resizer label={say('timelineSize')} phone={narrow} onSize={setTall} />
      {narrow && <PhoneBar onPanel={openPanel} onEdit={() => setEdit(true)} onTidy={() => setDialog('tidy')} onWhole={focus ? wholeScreen : null} />}

      <ExportDialog key={firstKind} open={dialog === 'export'} onClose={() => setDialog(null)} queue={queue} first={firstKind} />
      <Dialog title={say('tidy')} close={say('close')} open={dialog === 'tidy'} onClose={() => (session.work?.stop?.(), setDialog(null))} width={520}>
        <Tidy onFiles={files} onClose={() => setDialog(null)} onExport={() => setDialog('export')} />
      </Dialog>
      <Dialog title={say('projects')} close={say('close')} open={dialog === 'projects'} onClose={() => setDialog(null)} width={680}>
        <Projects onOpen={async (saved) => { setDialog(null); await session.save(); await session.open(saved.project); }} onNew={() => (setDialog(null), void fresh(false))} />
      </Dialog>
      <Dialog title={say('shortcuts')} close={say('close')} open={dialog === 'keys'} onClose={() => setDialog(null)} width={640}><Keys /></Dialog>
      {tour === 'on' && session.ready && !session.loading && <Tour narrow={narrow} onPanel={openPanel} onClose={() => setTour(null)} />}
      {tour === 'ask' && !dialog && <TourInvite onStart={() => setTour('on')} onLater={() => setTour(null)} />}
      <Toast note={note} close={say('close')} onClose={() => setNote(null)} />
      {over && <div className="drop"><p>{say('dropHere')}</p></div>}
    </main>
  );
}

function Resizer({ label, phone, onSize }: { label: string; phone: boolean; onSize: (height: number) => void }) {
  const [height, setHeight] = useState(190);
  useEffect(() => setHeight(Math.round(document.querySelector('.tl')?.getBoundingClientRect().height ?? 190)), []);
  const put = (next: number) => {
    const clamped = Math.round(Math.max(phone ? 130 : 190, Math.min(innerHeight * (phone ? 0.66 : 0.7), next)));
    setHeight(clamped);
    onSize(clamped);
  };
  const now = () => document.querySelector('.tl, .words-dock')!.getBoundingClientRect().height;
  return (
    <div className="resizer" role="separator" aria-orientation="horizontal" aria-label={label} tabIndex={0} aria-valuemin={phone ? 130 : 190} aria-valuemax={1400} aria-valuenow={height} title={label}
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={(event) => event.buttons && put(innerHeight - event.clientY - (phone ? document.querySelector('.dock')?.clientHeight ?? 0 : 0))}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        event.stopPropagation();
        put(now() + (event.key === 'ArrowUp' ? 24 : -24));
      }} />
  );
}

function Transport({ narrow, onFull }: { narrow: boolean; onFull: () => void }) {
  const session = useSession();
  const { project, say } = session;
  const { fps } = project.format;
  const time = useTime(1 / fps);
  const total = totalLength(project);
  const { playing } = session.player;
  const step = (by: number) => (session.pause(), session.seek(session.time + by));
  const zones: MenuItem[] = (['none', 'tiktok', 'reels', 'shorts'] as const).map((safe) => ({ label: safe === 'none' ? say('off') : { tiktok: 'TikTok', reels: 'Instagram Reels', shorts: 'YouTube Shorts' }[safe], icon: session.safe === safe ? 'check' : undefined, onPick: () => session.set({ safe }) }));
  return (
    <div className="transport">
      <p className="clock num"><b>{frameCode(time, fps)}</b><span>{frameCode(total, fps)}</span></p>
      <div className="keys">
        {!narrow && <IconButton icon="prev" label={say('toStart')} keys="Home" onClick={() => step(-Infinity)} />}
        <IconButton icon="back" label={say('prevFrame')} keys="←" onClick={() => step(-1 / fps)} />
        <button type="button" className="play" aria-label={say(playing ? 'pause' : 'play')} disabled={!total} onClick={() => void session.toggle(playing ? session.player.rate : 1)}><Icon name={playing ? 'pause' : 'play'} size={22} /></button>
        <IconButton icon="forward" label={say('nextFrame')} keys="→" onClick={() => step(1 / fps)} />
        {!narrow && <IconButton icon="next" label={say('toEnd')} keys="End" onClick={() => (session.pause(), session.seek(total))} />}
      </div>
      <div className="ends">
        <Menu label={say('safe')} align="end" className="b b-icon b-32 b-quiet" trigger={<Icon name="safe" />} items={zones} />
        <IconButton icon="full" label={say('fullscreen')} keys="F" onClick={onFull} />
      </div>
    </div>
  );
}

function PhoneBar({ onPanel, onEdit, onTidy, onWhole }: { onPanel: (id: PanelId) => void; onEdit: () => void; onTidy: () => void; onWhole: (() => void) | null }) {
  const session = useSession();
  const { say, clips } = session;
  const one = clips.length === 1 ? clips[0] : null;
  const item = (icon: IconName, label: string, run: () => void, tool?: string) => <button key={label} type="button" data-tool={tool} onClick={run}><Icon name={icon} />{label}</button>;
  return (
    <nav className="dock" aria-label={say(clips.length ? 'edit' : 'tools')}>
      {onWhole && <>{item('close', say('wholeScreenOff'), onWhole)}{item('undo', say('undo'), () => session.undo())}</>}
      {clips.length ? (
        <>
          {item('back', say('close'), () => session.select([]))}
          {item('adjust', say('edit'), onEdit)}
          {item('split', say('split'), () => session.split())}
          {one && one.kind !== 'audio' && item('transition', say('transitions'), () => onPanel('transitions'))}
          {one?.mediaId && one.kind !== 'audio' && item('looks', say('looks'), () => onPanel('looks'))}
          {item('copy', say('duplicate'), () => session.duplicate())}
          {one && item('back', say('earlier'), () => session.edit((p) => stepClip(p, one.id, -1)))}
          {one && item('forward', say('later'), () => session.edit((p) => stepClip(p, one.id, 1)))}
          {item('eye', say('hide'), () => session.edit((p) => mapClips(p, session.selected, (c) => ({ ...c, enabled: !c.enabled }))))}
          {item('ripple', say('delete'), () => session.remove(true))}
        </>
      ) : <>{item('wand', say('tidy'), onTidy, 'tidy')}{PANELS.map(({ id, icon }) => item(icon, say(id), () => onPanel(id), id))}</>}
    </nav>
  );
}

function Projects({ onOpen, onNew }: { onOpen: (saved: Saved) => Promise<void>; onNew: () => void }) {
  const session = useSession();
  const { say, locale } = session;
  const [list, setList] = useState<Saved[] | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  useEffect(() => void session.save().then(listProjects).then(setList).catch(() => setList([])), [session]);
  return (
    <div className="stack">
      <Button look="main" size={40} icon="plus" onClick={onNew}>{say('newProject')}</Button>
      <p className="note">{say('noProjects')}</p>
      <ul className="projects">
        {list?.map((saved) => (
          <li key={saved.id}>
            <button type="button" onClick={() => void onOpen(saved)} aria-label={`${say('openIt')}: ${saved.name}`}>
              {saved.thumb ? <img src={saved.thumb} alt="" width="256" height="144" /> : <span className="shot-s"><Icon name="media" /></span>}
              <b>{saved.name || say('untitled')}</b>
              <small className="num">{timecode(saved.length)} · {new Date(saved.updated).toLocaleDateString(locale)}</small>
            </button>
            {asked === saved.id ? (
              <div className="ask" role="alert"><p>{say('deleteProject')}</p><Button size={32} danger onClick={async () => { await deleteProject(saved.id); setList((now) => now!.filter((s) => s !== saved)); if (saved.id === session.project.id) await session.open(emptyProject(say('untitled'))); }}>{say('delete')}</Button><Button size={32} onClick={() => setAsked(null)}>{say('cancel')}</Button></div>
            ) : <IconButton icon="trash" label={`${say('delete')}: ${saved.name}`} onClick={() => setAsked(saved.id)} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Keys(): ReactNode {
  const { say } = useSession();
  const rows: [string, string][] = [
    ['Space', say('h_play')], ['J K L', say('h_jkl')], ['← →', say('h_frame')], ['Home End', say('h_ends')], ['S', say('h_split')], ['Del', say('delete')], ['Shift Del', say('ripple')], ['I O', say('h_range')], ['M', say('marker')], ['N', say('snapping')], ['F', say('fullscreen')],
    ['Ctrl Z', say('undo')], ['Ctrl Shift Z', say('redo')], ['Ctrl C, Ctrl V', say('h_copy')], ['Ctrl D', say('duplicate')], ['Ctrl A', say('h_all')], ['Shift', say('h_multi')], ['Ctrl', say('h_wheel')], ['Alt ← →', `${say('earlier')}, ${say('later').toLowerCase()}`], ['Ctrl E', say('export')],
  ];
  return <dl className="keylist">{rows.map(([key, what]) => <div key={key}><dt>{key.split(' ').map((k) => <kbd key={k}>{k.replace(',', '')}</kbd>)}</dt><dd>{what}</dd></div>)}</dl>;
}

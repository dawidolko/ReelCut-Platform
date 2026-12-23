'use client';

/* The full-screen editor: tools, preview, transport and timeline, arranged for a desk or a thumb. */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import NavSupport from '@/components/support/NavSupport';
import SupportLinks from '@/components/support/SupportLinks';
import { SITE_COPY } from '@/content/site';
import { JOBS } from '@/content/jobs';
import { JOB_IDS, editorPath, home, jobPath, type ToolId } from '@/content/routes';
import { beats as findBeats } from '@/lib/audio';
import { framingAt, sourceRect } from '@/lib/crop';
import { clamp, newId, timecode, type Locale } from '@/lib/project';
import { DEFAULT_SILENCE, detectSilence, type Range } from '@/lib/silence';
import { frameAt, layout, splitAt, totalLength } from '@/lib/timeline';
import { useProject } from './useProject';
import { EDITOR_COPY } from './strings';
import { Icon } from './Icon';
import { Timeline } from './Timeline';
import { Player } from './engine/player';
import { compose, loadCaptionFonts, videoPicker } from './engine/compose';
import { exportFrame, exportGif, exportVideo, projectSize } from './engine/export';
import { makeSample, sampleCaptions } from './engine/sample';
import { CutPanel, MediaPanel, SilencePanel } from './panels/MediaCut';
import { AdjustPanel, CaptionsPanel, CropPanel, MusicPanel, reframe } from './panels/Look';
import { ExportPanel, type ExportRequest, type ExportState } from './panels/ExportPanel';
import type { PanelProps } from './panels/shared';

const TOOLS: ToolId[] = ['media', 'cut', 'silence', 'crop', 'captions', 'music', 'adjust', 'export'];

/* Where each app covers a vertical video, as shares of the frame: top, right, bottom, left. */
const SAFE: Record<string, [number, number, number, number]> = { tiktok: [0.07, 0.14, 0.2, 0.05], reels: [0.11, 0.13, 0.2, 0.05], shorts: [0.09, 0.14, 0.19, 0.05] };

export function Editor({ locale }: { locale: Locale }) {
  const t = EDITOR_COPY[locale];
  const session = useProject();
  const { project, update, assets, ready, addFiles } = session;
  const segments = useMemo(() => layout(project.pieces), [project.pieces]);
  const total = totalLength(segments);
  const hasVideo = project.media.some((m) => m.kind === 'video');

  const [tool, setTool] = useState<ToolId>('media');
  const [sheet, setSheet] = useState(false);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pps, setPps] = useState(40);
  const [snapping, setSnapping] = useState(true);
  const [silence, setSilence] = useState(DEFAULT_SILENCE);
  const [guides, setGuides] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [dragging, setDragging] = useState(false);
  const [gifFirst, setGifFirst] = useState(false);
  const [exporting, setExporting] = useState<ExportState>({ share: null, result: null, error: '' });

  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const help = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const player = useRef<Player | null>(null);
  const clock = useRef(0);
  const [box, setBox] = useState({ w: 0, h: 0 });

  const seek = useCallback((value: number) => {
    clock.current = value;
    setTime(value);
  }, []);

  useEffect(() => {
    if (clock.current > total) seek(total);
  }, [total, seek]);

  /* The first clip is zoomed to fill the timeline. */
  const fitted = useRef(false);
  useEffect(() => {
    if (!total) return void (fitted.current = false);
    if (fitted.current) return;
    fitted.current = true;
    const room = window.innerWidth - (window.innerWidth >= 1024 ? 160 : 72);
    setPps(clamp(room / total, 24, 120));
  }, [total]);

  /* The preview loop reads the latest state through a ref, so it is never restarted. */
  const live = useRef({ project, segments, playing, exporting: false });
  live.current = { project, segments, playing, exporting: exporting.share !== null };

  useEffect(() => {
    void loadCaptionFonts();
    player.current = new Player();
    let frame = 0;
    let last = performance.now();
    let shown = 0;
    let drawn = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const { project: p, segments: s, playing: on, exporting: hold } = live.current;
      const delta = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (hold) return;
      if (on) {
        const end = totalLength(s);
        clock.current = Math.min(end, clock.current + delta);
        if (clock.current >= end) {
          setPlaying(false);
          setTime(end);
        } else if (now - shown > 50) {
          shown = now;
          setTime(clock.current);
        }
      } else if (now - drawn < 60) return;
      drawn = now;
      const at = Math.min(clock.current, Math.max(0, totalLength(s) - 0.001));
      player.current!.sync(p, s, assets, at, on);
      const ctx = canvas.current?.getContext('2d');
      if (ctx) compose(ctx, p, s, at, videoPicker(assets, s));
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      player.current?.stop(assets);
    };
  }, [assets]);

  const size = projectSize(project);
  const scale = Math.min(1, 960 / Math.max(size.width, size.height));
  const ratio = size.width / size.height;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasVideo]);
  const shownWidth = Math.floor(Math.min(box.w, box.h * ratio));

  const togglePlay = useCallback(() => {
    setPlaying((on) => {
      if (!on && clock.current >= totalLength(live.current.segments) - 0.05) seek(0);
      return !on;
    });
  }, [seek]);

  const step = useCallback(
    (delta: number) => {
      setPlaying(false);
      seek(clamp(clock.current + delta, 0, totalLength(live.current.segments)));
    },
    [seek],
  );

  const openTool = useCallback((id: ToolId) => {
    setTool(id);
    setSheet(true);
  }, []);

  const select = useCallback((id: string | null) => {
    setSelected(id);
    if (id) setTool((current) => (current === 'media' ? 'cut' : current));
  }, []);

  const add = useCallback(
    async (files: File[]) => {
      // Adding before the saved project is back would be overwritten by it.
      if (!files.length || !ready) return;
      setNotice('');
      setBusy(t.opening);
      const good = await addFiles(files);
      setBusy('');
      if (!good) setNotice(t.badFile);
      else if (!hasVideo && files.every((file) => file.type.startsWith('audio/'))) setNotice(t.needVideo);
    },
    [addFiles, hasVideo, ready, t],
  );

  const loadSample = useCallback(async () => {
    setNotice('');
    setBusy(t.making);
    try {
      const file = await makeSample(locale, (share) => setBusy(`${t.making} ${Math.round(share * 100)}%`));
      if (!(await addFiles([file]))) throw new Error('media');
      update((p) => ({ ...p, captions: sampleCaptions(locale), format: { ...p.format, aspect: 'vertical' } }));
      seek(1.2);
    } catch {
      setNotice(t.badFile);
    }
    setBusy('');
  }, [addFiles, locale, seek, t, update]);

  /* Links from the guides open a tool, and may ask for the sample. */
  const started = useRef(false);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const query = new URLSearchParams(window.location.search);
    const wanted = query.get('tool') as ToolId | null;
    if (wanted && TOOLS.includes(wanted)) openTool(wanted);
    setGifFirst(query.get('format') === 'gif');
    if (query.get('sample') === '1') {
      window.history.replaceState(null, '', window.location.pathname);
      if (session.project.media.length) setNotice(t.keptProject);
      else void loadSample();
    }
  }, [ready, openTool, loadSample, session.project.media.length, t]);

  const quiet = useMemo(() => {
    const out = new Map<string, Range[]>();
    if (tool !== 'silence') return out;
    for (const id of new Set(project.pieces.filter((p) => p.enabled).map((p) => p.mediaId))) {
      const levels = assets.get(id)?.levels;
      if (levels) out.set(id, detectSilence(levels, silence));
    }
    return out;
  }, [tool, project.pieces, silence, assets, session.assetVersion]);

  const track = project.music ? assets.get(project.music.mediaId) : undefined;
  const trackBeats = useMemo(() => (track?.sound ? findBeats(track.sound.channels[0], track.sound.sampleRate) : []), [track]);
  const offset = project.music?.offset ?? 0;
  const beats = useMemo(() => trackBeats.map((b) => b - offset).filter((b) => b >= 0 && b <= total), [trackBeats, offset, total]);

  const run = useCallback(
    async (request: ExportRequest) => {
      const controller = new AbortController();
      abort.current = controller;
      setPlaying(false);
      player.current?.stop(assets);
      setExporting({ share: 0, result: null, error: '' });
      const onProgress = (share: number) => setExporting((s) => ({ ...s, share }));
      try {
        const options = { signal: controller.signal, onProgress };
        const made =
          request.kind === 'video'
            ? await exportVideo(project, assets, { ...request, ...options })
            : request.kind === 'gif'
              ? await exportGif(project, assets, { ...request, ...options })
              : await exportFrame(project, assets, clamp(clock.current, 0, total - 0.001));
        const source = project.media.find((m) => m.kind === 'video')?.name ?? 'video';
        const name = `${source.replace(/\.[^.]+$/, '')}-reelcut.${made.extension}`;
        setExporting((previous) => {
          if (previous.result) URL.revokeObjectURL(previous.result.url);
          return { share: null, result: { ...made, name, url: URL.createObjectURL(made.blob) }, error: '' };
        });
      } catch (error) {
        const cancelled = controller.signal.aborted;
        if (!cancelled) console.warn(error);
        setExporting({ share: null, result: null, error: cancelled ? '' : (error as Error).message === 'unsupported' ? t.export.unsupported : t.export.failed });
      }
    },
    [project, assets, total, t],
  );

  const split = () => update((p) => ({ ...p, pieces: splitAt(p.pieces, clock.current) }));
  const addCaption = () => {
    const start = clock.current;
    update((p) => ({ ...p, captions: [...p.captions, { id: newId(), start, end: start + 2, text: t.captions.fresh }] }));
    openTool('captions');
  };
  const removePiece = () => {
    if (!selected) return;
    update((p) => ({ ...p, pieces: p.pieces.filter((x) => x.id !== selected) }));
    setSelected(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const key = event.key.toLowerCase();
      // Text fields keep every key; sliders and checkboxes keep only the ones that move or tick them.
      const kind = target.tagName === 'INPUT' ? (target as HTMLInputElement).type : '';
      const widget = kind === 'range' || kind === 'checkbox';
      if (help.current?.open || ['TEXTAREA', 'SELECT'].includes(target.tagName) || (kind && !widget)) return;
      if (widget && (key === ' ' || key === 'home' || key === 'end' || key.startsWith('arrow'))) return;
      if (event.metaKey || event.ctrlKey) {
        if (key === 'z') (event.preventDefault(), event.shiftKey ? session.redo() : session.undo());
        else if (key === 'y') (event.preventDefault(), session.redo());
        return;
      }
      if (event.altKey) return;
      // A focused button keeps its own space bar.
      if (key === ' ' && target.tagName === 'BUTTON') return;
      const frame = 1 / live.current.project.format.fps;
      const actions: Record<string, () => void> = {
        ' ': togglePlay,
        k: togglePlay,
        j: () => step(-1),
        l: () => step(1),
        arrowleft: () => step(event.shiftKey ? -1 : -frame),
        arrowright: () => step(event.shiftKey ? 1 : frame),
        home: () => step(-Infinity),
        end: () => step(Infinity),
        s: split,
        c: addCaption,
        delete: removePiece,
        backspace: removePiece,
        d: () => selected && update((p) => ({ ...p, pieces: p.pieces.map((x) => (x.id === selected ? { ...x, enabled: !x.enabled } : x)) })),
        '+': () => setPps((v) => Math.min(240, v * 1.5)),
        '=': () => setPps((v) => Math.min(240, v * 1.5)),
        '-': () => setPps((v) => Math.max(6, v / 1.5)),
        '?': () => help.current?.showModal(),
        escape: () => setSheet(false),
      };
      if (actions[key]) {
        event.preventDefault();
        actions[key]();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const panStart = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (tool !== 'crop') return togglePlay();
    const layer = frameAt(segments, clock.current).layers.at(-1);
    const media = project.media.find((m) => m.id === layer?.segment.piece.mediaId);
    if (!layer || !media) return;
    const el = event.currentTarget;
    el.setPointerCapture(event.pointerId);
    const rect = sourceRect(media.width, media.height, ratio, framingAt(layer.segment.piece.keys, layer.sourceTime));
    const from = { x: (rect.sx + rect.sw / 2) / media.width, y: (rect.sy + rect.sh / 2) / media.height, px: event.clientX, py: event.clientY };
    const tag = `pan-${Date.now()}`;
    const move = (e: PointerEvent) => {
      const x = clamp(from.x - (((e.clientX - from.px) / el.clientWidth) * rect.sw) / media.width, 0, 1);
      const y = clamp(from.y - (((e.clientY - from.py) / el.clientHeight) * rect.sh) / media.height, 0, 1);
      update((p) => ({ ...p, pieces: reframe(p.pieces, layout(p.pieces), clock.current, { x, y }) }), tag);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const panel: PanelProps = {
    session, t, locale, segments, time, selected, select, seek, silence, setSilence, quiet, guides, setGuides, beats,
    addFiles: (files) => void add(files),
    pickFiles: () => fileInput.current?.click(),
  };

  const reset = async () => {
    if (!window.confirm(t.media.confirmReset)) return;
    setPlaying(false);
    setSelected(null);
    seek(0);
    setSheet(false);
    setExporting({ share: null, result: null, error: '' });
    help.current?.close();
    await session.reset();
  };

  const icon = 'btn w-11 !px-0';
  const transport: [string, string, () => void][] = [
    ['start', t.toStart, () => step(-Infinity)],
    ['prev', t.prev, () => step(-1 / project.format.fps)],
    [playing ? 'pause' : 'play', playing ? t.pause : t.play, togglePlay],
    ['next', t.next, () => step(1 / project.format.fps)],
  ];

  return (
    <div
      className="editor-root flex h-dvh flex-col overflow-hidden"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget as Node) || setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void add([...e.dataTransfer.files]);
      }}
    >
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-edge bg-panel px-2 sm:gap-2 sm:px-3">
        <a href={home(locale)} aria-label={t.home} className="grid size-11 shrink-0 place-items-center">
          <Logo className="size-8" />
        </a>
        {hasVideo && <h1 className="sr-only text-lg font-bold lg:not-sr-only">{t.h1}</h1>}
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {hasVideo && (
            <>
              <button type="button" className={icon} aria-label={t.undo} title={t.undo} disabled={!session.canUndo} onClick={session.undo}>
                <Icon name="undo" />
              </button>
              <button type="button" className={icon} aria-label={t.redo} title={t.redo} disabled={!session.canRedo} onClick={session.redo}>
                <Icon name="redo" />
              </button>
            </>
          )}
          <button type="button" className={icon} aria-label={t.help} title={t.help} onClick={() => help.current?.showModal()}>
            <Icon name="help" />
          </button>
          <div className="hidden lg:block">
            <NavSupport text={SITE_COPY[locale].chrome.support} />
          </div>
          <a href={editorPath(locale === 'en' ? 'pl' : 'en')} hrefLang={SITE_COPY[locale].chrome.other.code} className="btn hidden sm:inline-flex">
            {SITE_COPY[locale].chrome.other.label}
          </a>
          <ThemeToggle toLight={SITE_COPY[locale].chrome.toLight} toDark={SITE_COPY[locale].chrome.toDark} className="max-sm:!hidden" />
          {hasVideo && (
            <button type="button" className="btn btn-lamp" onClick={() => openTool('export')}>
              {t.exportButton}
              {exporting.share !== null && <span className="font-mono text-xs">{Math.round(exporting.share * 100)}%</span>}
            </button>
          )}
        </div>
      </header>

      <input ref={fileInput} type="file" accept="video/*,audio/*" multiple className="hidden" aria-label={t.choose} onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ''))} />

      {(busy || notice || session.saveFailed) && (
        <p role="status" className="shrink-0 border-b border-edge bg-panel-2 px-4 py-2 text-center text-sm font-semibold text-text">
          {busy || notice || t.storageFull}
        </p>
      )}

      {!hasVideo ? (
        <main id="main-content" className="lamp-glow min-h-0 flex-1 overflow-y-auto">
          <div className="wrap flex min-h-full max-w-3xl flex-col justify-center py-8 text-center">
            <h1 className="h-section">{t.h1}</h1>
            <p className="lead mx-auto mt-4">{t.intro}</p>
            <div className={`mt-8 rounded-2xl border-2 border-dashed p-6 sm:p-10 ${dragging ? 'border-lamp bg-lamp/10' : 'border-edge-2 bg-panel/70'}`}>
              <p className="font-display text-2xl font-bold text-text">{t.drop}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button type="button" className="btn btn-lamp" disabled={!ready || !!busy} onClick={() => fileInput.current?.click()}>
                  {t.choose}
                </button>
                <button type="button" className="btn" disabled={!ready || !!busy} onClick={() => void loadSample()}>
                  {t.sample}
                </button>
              </div>
            </div>
            <noscript>
              <p className="mt-4 text-cut">JavaScript</p>
            </noscript>
            <nav aria-label={t.jobs} className="mt-8 mb-24">
              <ul className="flex flex-wrap justify-center gap-x-5">
                {JOB_IDS.map((id) => (
                  <li key={id}>
                    <a href={jobPath(locale, id)} className="inline-flex min-h-11 items-center text-sm text-text-3 underline underline-offset-4 hover:text-lamp">
                      {JOBS[locale][id].name}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </main>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[5rem_20rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)_auto] short:grid short:grid-cols-[3.75rem_minmax(0,2fr)_minmax(0,3fr)] short:grid-rows-[minmax(0,1fr)]">
          <nav aria-label={t.toolsLabel} className="order-last flex shrink-0 overflow-x-auto border-t border-edge bg-panel pb-[env(safe-area-inset-bottom)] lg:order-none lg:row-span-2 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-t-0 short:order-none short:min-h-0 short:flex-col short:overflow-y-auto short:border-r short:border-t-0">
            {TOOLS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => (tool === id && sheet ? setSheet(false) : openTool(id))}
                aria-pressed={tool === id}
                className={`min-h-14 min-w-11 flex-1 sm:min-w-16 cursor-pointer flex-col items-center justify-center gap-1 border-t-2 border-transparent text-[11px] font-semibold text-text-3 sm:px-1 sm:text-xs aria-pressed:border-lamp aria-pressed:text-lamp lg:min-h-16 lg:flex-none lg:border-l-2 lg:border-t-0 short:flex-none ${id === 'export' ? 'hidden lg:flex' : 'flex'}`}
              >
                <Icon name={id} />
                {t.tools[id]}
              </button>
            ))}
          </nav>

          <aside
            aria-label={t.tools[tool]}
            className={`fixed inset-x-0 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-40 max-h-[50dvh] overflow-y-auto rounded-t-2xl border-t border-edge-2 bg-panel shadow-[0_-12px_32px_rgba(0,0,0,0.45)] lg:static lg:z-auto lg:col-start-2 lg:row-start-1 lg:block lg:max-h-none lg:min-h-0 lg:rounded-none lg:border-r lg:border-t-0 lg:border-edge lg:shadow-none short:bottom-0 short:left-auto short:top-14 short:max-h-none short:w-[min(22rem,70vw)] short:rounded-none short:border-l ${sheet ? '' : 'max-lg:hidden'}`}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-edge bg-panel px-4 py-1.5">
              <h2 className="text-xl font-bold">{t.tools[tool]}</h2>
              <button type="button" className={`${icon} lg:invisible`} aria-label={t.close} onClick={() => setSheet(false)}>
                <Icon name="close" />
              </button>
            </div>
            <div className="p-4">
              {tool === 'media' && <MediaPanel {...panel} reset={() => void reset()} />}
              {tool === 'cut' && <CutPanel {...panel} />}
              {tool === 'silence' && <SilencePanel {...panel} />}
              {tool === 'crop' && <CropPanel {...panel} />}
              {tool === 'captions' && <CaptionsPanel {...panel} />}
              {tool === 'music' && <MusicPanel {...panel} />}
              {tool === 'adjust' && <AdjustPanel {...panel} />}
              {tool === 'export' && <ExportPanel {...panel} state={exporting} run={(r) => void run(r)} cancel={() => abort.current?.abort()} gifFirst={gifFirst} />}
            </div>
          </aside>

          <main id="main-content" aria-label={t.preview} className="flex min-h-0 flex-1 flex-col lg:col-start-3 lg:row-start-1 short:col-start-2 short:row-start-1">
            <div className="flex min-h-0 flex-1 bg-stage p-2 sm:p-3">
              <div ref={stage} className="relative min-h-0 min-w-0 flex-1">
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden" style={{ width: shownWidth, aspectRatio: String(ratio) }}>
                  <canvas
                    ref={canvas}
                    width={Math.round(size.width * scale)}
                    height={Math.round(size.height * scale)}
                    onPointerDown={panStart}
                    role="img"
                    aria-label={t.preview}
                    className={`h-full w-full bg-black ${tool === 'crop' ? 'cursor-grab touch-none' : 'cursor-pointer'}`}
                  />
                  {SAFE[guides] && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute border-2 border-dashed border-wave shadow-[0_0_0_999px_rgba(121,205,184,0.16)]"
                      style={{ top: `${SAFE[guides][0] * 100}%`, right: `${SAFE[guides][1] * 100}%`, bottom: `${SAFE[guides][2] * 100}%`, left: `${SAFE[guides][3] * 100}%` }}
                    />
                  )}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-t border-edge bg-panel px-2 py-1.5">
              {transport.map(([name, label, action]) => (
                <button key={label} type="button" className={`${icon} ${name === 'play' || name === 'pause' ? 'btn-lamp' : ''}`} aria-label={label} title={label} onClick={action}>
                  <Icon name={name} />
                </button>
              ))}
              <span className="ml-1 whitespace-nowrap font-mono text-xs text-text-3">
                {timecode(time)} / {timecode(total)}
              </span>
            </div>
          </main>

          <section aria-label={t.timeline} className="shrink-0 border-t border-edge bg-panel pb-1 lg:col-span-2 lg:col-start-2 short:col-start-3 short:row-start-1 short:min-w-0 short:overflow-y-auto short:border-l short:border-t-0">
            <div className="flex items-center gap-1.5 px-2 py-1">
              <input
                type="range"
                className="range !h-11 min-w-0 flex-1"
                aria-label={t.playhead}
                aria-valuetext={timecode(time)}
                min={0}
                max={Math.max(0.1, total)}
                step={0.01}
                value={time}
                onChange={(e) => (setPlaying(false), seek(Number(e.target.value)))}
              />
              <button type="button" className="btn !px-3 text-sm max-sm:hidden" aria-pressed={snapping} onClick={() => setSnapping((v) => !v)}>
                {t.snap}
              </button>
              <button type="button" className={icon} aria-label={t.zoomOut} title={t.zoomOut} onClick={() => setPps((v) => Math.max(6, v / 1.5))}>
                <Icon name="minus" />
              </button>
              <button type="button" className={icon} aria-label={t.zoomIn} title={t.zoomIn} onClick={() => setPps((v) => Math.min(240, v * 1.5))}>
                <Icon name="plus" />
              </button>
            </div>
            <Timeline
              project={project}
              segments={segments}
              assets={assets}
              version={session.assetVersion}
              time={time}
              playing={playing}
              pps={pps}
              snapping={snapping}
              selected={selected}
              quiet={quiet}
              beats={beats}
              t={t}
              onSeek={(v) => (setPlaying(false), seek(v))}
              onSelect={select}
              onSelectCaption={() => setTool('captions')}
              update={update}
            />
          </section>
        </div>
      )}

      {dragging && hasVideo && (
        <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-2xl border-4 border-dashed border-lamp bg-base/80 font-display text-3xl font-bold text-text">{t.dropNow}</div>
      )}

      <dialog ref={help} aria-labelledby="help-title" className="m-auto max-h-[90dvh] w-[min(34rem,calc(100%-1.5rem))] rounded-2xl border border-edge-2 bg-panel p-5 text-text-2 backdrop:bg-black/70">
        <div className="flex items-center justify-between gap-3">
          <h2 id="help-title" className="text-2xl font-bold">
            {t.keys.title}
          </h2>
          <button type="button" className={icon} aria-label={t.close} onClick={() => help.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        <dl className="mt-3 divide-y divide-edge text-sm">
          {t.keys.list.map(([key, what]) => (
            <div key={key} className="flex justify-between gap-4 py-1.5">
              <dt className="font-mono text-xs text-text">{key}</dt>
              <dd className="text-right">{what}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => (help.current?.close(), setTimeout(() => document.querySelector<HTMLButtonElement>('.a11yp__toggle')?.click()))}>
            <Icon name="person" />
            {t.a11y}
          </button>
          <ThemeToggle toLight={SITE_COPY[locale].chrome.toLight} toDark={SITE_COPY[locale].chrome.toDark} />
          <a href={editorPath(locale === 'en' ? 'pl' : 'en')} hrefLang={SITE_COPY[locale].chrome.other.code} className="btn">
            {SITE_COPY[locale].chrome.other.label}
          </a>
        </div>
        <div className="mt-4">
          <SupportLinks id="editor-support" text={SITE_COPY[locale].chrome.support} />
        </div>
      </dialog>
    </div>
  );
}

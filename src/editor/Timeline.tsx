'use client';

/* The timeline: ruler, pieces with thumbnails and waveform, caption and music lanes, trim handles and snapping. */
import { memo, useEffect, useRef, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { peaks } from '@/lib/audio';
import { clamp, timecode, type Piece, type Project } from '@/lib/project';
import type { Range } from '@/lib/silence';
import { movePiece, snap, totalLength, trimPiece, type Segment } from '@/lib/timeline';
import type { Asset, Assets } from './engine/assets';
import type { EditorCopy } from './strings';

const PieceArt = memo(function PieceArt({ asset, from, to, width, version }: { asset: Asset; from: number; to: number; width: number; version: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.width = clamp(Math.round(width), 2, 4000);
    canvas.height = 68;
    const duration = asset.videos[0]?.duration || to;
    const thumb = asset.thumbs[0];
    if (thumb) {
      const w = (thumb.width * 44) / thumb.height;
      for (let x = 0; x < canvas.width; x += w) {
        const second = from + ((x + w / 2) / canvas.width) * (to - from);
        const index = clamp(Math.floor((second / duration) * asset.thumbs.length), 0, asset.thumbs.length - 1);
        ctx.drawImage(asset.thumbs[index], x, 0, w, 44);
      }
    }
    ctx.fillStyle = '#10241f';
    ctx.fillRect(0, 44, canvas.width, 24);
    if (asset.sound) {
      ctx.fillStyle = '#79cdb8';
      const bars = Math.ceil(canvas.width / 3);
      peaks(asset.sound.channels[0], asset.sound.sampleRate, from, to, bars).forEach((value, i) => {
        const h = Math.max(1, Math.min(1, value * 1.8) * 22);
        ctx.fillRect(i * 3, 56 - h / 2, 2, h);
      });
    }
  }, [asset, from, to, width, version]);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
});

type Props = {
  project: Project;
  segments: Segment[];
  assets: Assets;
  version: number;
  time: number;
  playing: boolean;
  pps: number;
  snapping: boolean;
  selected: string | null;
  quiet: Map<string, Range[]>;
  beats: number[];
  t: EditorCopy;
  onSeek: (time: number) => void;
  onSelect: (id: string) => void;
  onSelectCaption: () => void;
  update: (change: (p: Project) => Project, tag?: string) => void;
};

/** Follows a pointer until it lifts. */
function drag(event: ReactPointerEvent, move: (dx: number, e: PointerEvent) => void, end?: (dx: number) => void) {
  event.preventDefault();
  event.stopPropagation();
  const startX = event.clientX;
  let dx = 0;
  const onMove = (e: PointerEvent) => {
    dx = e.clientX - startX;
    move(dx, e);
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    end?.(dx);
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

export function Timeline(props: Props) {
  const { project, segments, assets, version, time, playing, pps, snapping, selected, quiet, beats, t, onSeek, onSelect, onSelectCaption, update } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const total = totalLength(segments);
  const width = total * pps + 48;
  const tolerance = snapping ? 9 / pps : 0;
  const step = [0.5, 1, 2, 5, 10, 30, 60, 300].find((s) => s * pps >= 64) ?? 600;

  useEffect(() => {
    const box = scroller.current;
    if (!box || !playing) return;
    const x = time * pps;
    if (x > box.scrollLeft + box.clientWidth - 40 || x < box.scrollLeft) box.scrollLeft = Math.max(0, x - 40);
  }, [time, playing, pps]);

  const timeAt = (clientX: number) => clamp((clientX - inner.current!.getBoundingClientRect().left - 12) / pps, 0, total);
  const seekFrom = (event: ReactPointerEvent) => {
    onSeek(timeAt(event.clientX));
    drag(event, (_dx, e) => onSeek(timeAt(e.clientX)));
  };

  const trim = (event: ReactPointerEvent, segment: Segment, edge: 'from' | 'to') => {
    const piece = segment.piece;
    const limit = project.media.find((m) => m.id === piece.mediaId)?.duration ?? piece.to;
    const tag = `trim-${Date.now()}`;
    const points = [...beats, ...segments.map((s) => s.start), time];
    drag(event, (dx) => {
      const delta = (dx / pps) * piece.speed;
      let value = (edge === 'from' ? piece.from : piece.to) + delta;
      if (edge === 'to') {
        // The right edge snaps on the timeline clock, to beats and the playhead.
        const end = snap(segment.start + (value - piece.from) / piece.speed, points, tolerance);
        value = piece.from + (end - segment.start) * piece.speed;
      } else if (time > segment.start && time < segment.end) {
        value = snap(value, [piece.from + (time - segment.start) * piece.speed], tolerance * piece.speed);
      }
      update((p) => ({ ...p, pieces: trimPiece(p.pieces, piece.id, edge, value, limit) }), tag);
    });
  };

  const trimKey = (event: ReactKeyboardEvent, piece: Piece, edge: 'from' | 'to') => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    const limit = project.media.find((m) => m.id === piece.mediaId)?.duration ?? piece.to;
    const value = piece[edge] + (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 1 / project.format.fps);
    update((p) => ({ ...p, pieces: trimPiece(p.pieces, piece.id, edge, value, limit) }), `trim-${piece.id}-${edge}`);
  };

  // Mouse only: a finger on a piece scrolls the timeline, and the Cut tool has move buttons.
  const reorder = (event: ReactPointerEvent, piece: Piece) => {
    onSelect(piece.id);
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    let last = event.clientX;
    drag(
      event,
      (_dx, e) => (last = e.clientX),
      (dx) => {
        if (Math.abs(dx) < 6) return onSeek(timeAt(last));
        const at = timeAt(last);
        const over = segments.find((s) => at >= s.start && at < s.end)?.piece ?? (dx > 0 ? segments.at(-1)?.piece : segments[0]?.piece);
        if (!over || over.id === piece.id) return;
        update((p) => ({ ...p, pieces: movePiece(p.pieces, p.pieces.findIndex((x) => x.id === piece.id), p.pieces.findIndex((x) => x.id === over.id)) }));
      },
    );
  };

  const moveCaption = (event: ReactPointerEvent, id: string, mode: 'move' | 'start' | 'end') => {
    const caption = project.captions.find((c) => c.id === id)!;
    const tag = `caption-${Date.now()}`;
    onSelectCaption();
    const points = [...segments.map((s) => s.start), total, time];
    drag(event, (dx) => {
      const delta = dx / pps;
      let { start, end } = caption;
      if (mode === 'move') {
        start = Math.max(0, snap(caption.start + delta, points, tolerance));
        end = start + caption.end - caption.start;
      } else if (mode === 'start') start = clamp(snap(caption.start + delta, points, tolerance), 0, end - 0.2);
      else end = Math.max(start + 0.2, snap(caption.end + delta, points, tolerance));
      update((p) => ({ ...p, captions: p.captions.map((c) => (c.id === id ? { ...c, start, end } : c)) }), tag);
    });
  };

  // Turned-off pieces take no time; each shows as a hatched tab where it would sit.
  const off: { piece: Piece; at: number }[] = [];
  let cursor = 0;
  for (const piece of project.pieces) {
    const segment = segments.find((s) => s.piece.id === piece.id);
    if (segment) cursor = segment.end;
    else off.push({ piece, at: cursor });
  }

  const music = project.music ? assets.get(project.music.mediaId) : undefined;
  const musicCanvas = (canvas: HTMLCanvasElement | null) => {
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !music?.sound || !project.music) return;
    canvas.width = clamp(Math.round(total * pps), 2, 4000);
    canvas.height = 28;
    ctx.fillStyle = '#79cdb8';
    peaks(music.sound.channels[0], music.sound.sampleRate, project.music.offset, project.music.offset + total, Math.ceil(canvas.width / 3)).forEach((v, i) =>
      ctx.fillRect(i * 3, 14 - v * 12, 2, Math.max(1, v * 24)),
    );
  };

  return (
    <div ref={scroller} className="min-h-0 overflow-x-auto overflow-y-hidden overscroll-x-contain" role="group" aria-label={t.timeline}>
      <div ref={inner} className="relative select-none px-3" style={{ width, minWidth: '100%' }}>
        <div onPointerDown={seekFrom} className="relative h-7 cursor-pointer touch-none border-b border-edge">
          {Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => (
            <span key={i} className="absolute top-1 border-l border-edge-2 pl-1 font-mono text-[10px] leading-4 text-text-4" style={{ left: i * step * pps }}>
              {timecode(i * step)}
            </span>
          ))}
          {beats.map((beat) => (
            <span key={beat} aria-hidden="true" className="absolute bottom-0 h-2 w-0.5 bg-wave" style={{ left: beat * pps }} />
          ))}
        </div>

        <div className="relative mt-1.5 h-[4.25rem]">
          {segments.map((segment, index) => {
            const { piece } = segment;
            const asset = assets.get(piece.mediaId);
            const w = (segment.end - segment.start) * pps;
            const on = piece.id === selected;
            return (
              <div key={piece.id} className={`absolute inset-y-0 ${on ? 'z-10' : ''}`} style={{ left: segment.start * pps, width: w }}>
                <button
                  type="button"
                  onPointerDown={(e) => reorder(e, piece)}
                  onClick={(e) => e.detail === 0 && (onSelect(piece.id), onSeek(segment.start))}
                  aria-pressed={on}
                  aria-label={`${t.piece} ${index + 1}, ${timecode(segment.end - segment.start)}`}
                  className={`relative block h-full w-full overflow-hidden rounded-md border-2 bg-panel-2 ${on ? 'border-lamp' : 'border-base'}`}
                >
                  {asset && <PieceArt asset={asset} from={piece.from} to={piece.to} width={w} version={version} />}
                  {(quiet.get(piece.mediaId) ?? []).map((range) => {
                    const a = clamp(range.from, piece.from, piece.to);
                    const b = clamp(range.to, piece.from, piece.to);
                    if (b <= a) return null;
                    return (
                      <span
                        key={range.from}
                        className="pointer-events-none absolute inset-y-0 border-x border-cut bg-cut/45"
                        style={{ left: `${((a - piece.from) / (piece.to - piece.from)) * 100}%`, width: `${((b - a) / (piece.to - piece.from)) * 100}%` }}
                      />
                    );
                  })}
                  {(piece.speed !== 1 || segment.transition !== 'cut') && (
                    <span className="absolute left-1 top-1 rounded bg-black/75 px-1 font-mono text-[10px] text-white">
                      {[segment.transition !== 'cut' ? t.cut.transitions[segment.transition] : '', piece.speed !== 1 ? `${piece.speed}×` : ''].filter(Boolean).join(' ')}
                    </span>
                  )}
                </button>
                {on &&
                  (['from', 'to'] as const).map((edge) => (
                    <button
                      key={edge}
                      type="button"
                      role="slider"
                      aria-label={edge === 'from' ? t.trimStart : t.trimEnd}
                      aria-valuemin={0}
                      aria-valuemax={Math.round((project.media.find((m) => m.id === piece.mediaId)?.duration ?? 0) * 10) / 10}
                      aria-valuenow={Math.round(piece[edge] * 100) / 100}
                      aria-valuetext={timecode(piece[edge])}
                      onPointerDown={(e) => trim(e, segment, edge)}
                      onKeyDown={(e) => trimKey(e, piece, edge)}
                      className={`absolute inset-y-0 grid w-6 cursor-ew-resize touch-none place-items-center bg-lamp text-on-lamp pointer-coarse:w-7 ${edge === 'from' ? '-left-3 rounded-l-md pointer-coarse:-left-4' : '-right-3 rounded-r-md pointer-coarse:-right-4'}`}
                    >
                      <span aria-hidden="true" className="h-6 w-0.5 rounded bg-on-lamp" />
                    </button>
                  ))}
              </div>
            );
          })}
          {off.map(({ piece, at }) => (
            <button
              key={piece.id}
              type="button"
              onClick={() => onSelect(piece.id)}
              aria-pressed={piece.id === selected}
              aria-label={`${t.piece}, ${t.off}`}
              className={`absolute inset-y-0 z-20 w-6 -translate-x-1/2 rounded border-2 bg-[repeating-linear-gradient(45deg,var(--color-panel-2)_0_4px,var(--color-cut)_4px_7px)] ${piece.id === selected ? 'border-lamp' : 'border-base'}`}
              style={{ left: at * pps }}
            />
          ))}
        </div>

        <div className="relative mt-1.5 h-11 rounded-md bg-panel-2/60" role="group" aria-label={t.captionLane}>
          {project.captions.map((caption) => (
            <div key={caption.id} className="absolute inset-y-0.5 flex overflow-hidden rounded bg-lamp text-on-lamp" style={{ left: caption.start * pps, width: Math.max(8, (caption.end - caption.start) * pps - 2) }}>
              <span aria-hidden="true" onPointerDown={(e) => moveCaption(e, caption.id, 'start')} className="w-2 shrink-0 cursor-ew-resize touch-none bg-black/25 pointer-coarse:w-4" />
              <button type="button" onPointerDown={(e) => moveCaption(e, caption.id, 'move')} onClick={() => (onSelectCaption(), onSeek(caption.start + 0.05))} className="min-w-0 flex-1 cursor-grab touch-none truncate px-1 text-left text-xs font-semibold">
                {caption.text}
              </button>
              <span aria-hidden="true" onPointerDown={(e) => moveCaption(e, caption.id, 'end')} className="w-2 shrink-0 cursor-ew-resize touch-none bg-black/25 pointer-coarse:w-4" />
            </div>
          ))}
        </div>

        {music && (
          <div className="relative mt-1.5 h-7 overflow-hidden rounded-md bg-panel-2/60" role="img" aria-label={t.musicLane}>
            <canvas ref={musicCanvas} className="absolute left-0 top-0 h-7" style={{ width: total * pps }} />
          </div>
        )}

        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-30 w-0.5 bg-lamp" style={{ left: 12 + time * pps }}>
          <span className="absolute -left-[5px] top-0 h-3 w-3 rotate-45 bg-lamp" />
        </div>
      </div>
    </div>
  );
}

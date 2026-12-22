/* Framing, captions, music and picture. */
import { useRef, useState } from 'react';
import { framingAt, setKey } from '@/lib/crop';
import { parseSubtitles, toSrt, toVtt } from '@/lib/captions';
import { frameAt, snapCutsToBeats } from '@/lib/timeline';
import { DEFAULT_ADJUST, newId, timecode, type AspectId, type Caption, type CaptionStyleId, type Framing, type Music, type Piece } from '@/lib/project';
import { download } from '../engine/export';
import { sampleMusic } from '../engine/sample';
import { Choice, Slider, field, note, type PanelProps } from './shared';

/** Changes the framing of the piece under the playhead: a fixed frame, or a keyframe once there are several. */
export function reframe(pieces: Piece[], segments: PanelProps['segments'], time: number, patch: Partial<Framing>): Piece[] {
  const layer = frameAt(segments, time).layers.at(-1);
  if (!layer) return pieces;
  const { piece } = layer.segment;
  const next = { ...framingAt(piece.keys, layer.sourceTime), ...patch };
  const keys = piece.keys.length <= 1 ? [{ t: piece.from, x: next.x, y: next.y, zoom: next.zoom }] : setKey(piece.keys, layer.sourceTime, next);
  return pieces.map((p) => (p.id === piece.id ? { ...p, keys } : p));
}

export function CropPanel({ session, t, segments, time, seek }: PanelProps) {
  const { project, update } = session;
  const layer = frameAt(segments, time).layers.at(-1);
  const piece = layer?.segment.piece;
  const framing = piece && layer ? framingAt(piece.keys, layer.sourceTime) : { x: 0.5, y: 0.5, zoom: 1 };
  const move = (patch: Partial<Framing>) => update((p) => ({ ...p, pieces: reframe(p.pieces, segments, time, patch) }), `frame-${piece?.id}`);
  const percent = (value: number) => `${Math.round(value * 100)}%`;

  return (
    <div className="space-y-3">
      <Choice<AspectId>
        label={t.crop.shape}
        value={project.format.aspect}
        options={(['source', 'vertical', 'portrait', 'square', 'wide'] as const).map((id) => [id, t.crop.aspects[id]])}
        onChange={(aspect) => update((p) => ({ ...p, format: { ...p.format, aspect } }))}
      />
      <p className={note}>{t.crop.drag}</p>
      <Slider label={t.crop.zoom} value={framing.zoom} min={1} max={3} step={0.01} show={`${framing.zoom.toFixed(2)}×`} onChange={(zoom) => move({ zoom })} />
      <Slider label={t.crop.x} value={framing.x} min={0} max={1} step={0.005} show={percent(framing.x)} onChange={(x) => move({ x })} />
      <Slider label={t.crop.y} value={framing.y} min={0} max={1} step={0.005} show={percent(framing.y)} onChange={(y) => move({ y })} />
      <button
        type="button"
        className="btn w-full"
        disabled={!piece}
        onClick={() =>
          piece &&
          layer &&
          update((p) => ({
            ...p,
            pieces: p.pieces.map((x) => (x.id === piece.id ? { ...x, keys: setKey(x.keys.length ? x.keys : [{ t: x.from, ...framing }], layer.sourceTime, framing) } : x)),
          }))
        }
      >
        {t.crop.addKey}
      </button>
      {piece && piece.keys.length > 1 && (
        <div>
          <p className="text-sm font-semibold text-text">{t.crop.keys}</p>
          <ul className="mt-1 space-y-1">
            {piece.keys.map((key) => {
              const at = layer!.segment.start + (key.t - piece.from) / piece.speed;
              return (
                <li key={key.t} className="flex gap-1.5">
                  <button type="button" className="btn flex-1 font-mono text-xs" onClick={() => seek(Math.max(0, at))}>
                    {timecode(at)}
                  </button>
                  <button type="button" className="btn text-xs" onClick={() => update((p) => ({ ...p, pieces: p.pieces.map((x) => (x.id === piece.id ? { ...x, keys: x.keys.filter((k) => k.t !== key.t) } : x)) }))}>
                    {t.crop.removeKey}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <button type="button" className="btn w-full" disabled={!piece?.keys.length} onClick={() => update((p) => ({ ...p, pieces: p.pieces.map((x) => (x.id === piece?.id ? { ...x, keys: [] } : x)) }))}>
        {t.crop.reset}
      </button>
    </div>
  );
}

const ACCENTS = ['#ffb224', '#ff6a48', '#79cdb8', '#d8f34a', '#ffffff'];

export function CaptionsPanel({ session, t, time, seek, guides, setGuides }: PanelProps) {
  const { project, update } = session;
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const patch = (id: string, change: Partial<Caption>) => update((p) => ({ ...p, captions: p.captions.map((c) => (c.id === id ? { ...c, ...change } : c)) }), `caption-${id}`);
  const look = (change: Partial<typeof project.look>, tag = '') => update((p) => ({ ...p, look: { ...p.look, ...change } }), tag);
  const save = (text: string, name: string) => download(new Blob([text], { type: 'text/plain;charset=utf-8' }), name);

  return (
    <div className="space-y-3">
      <button type="button" className="btn btn-lamp w-full" onClick={() => update((p) => ({ ...p, captions: [...p.captions, { id: newId(), start: time, end: time + 2, text: t.captions.fresh }] }))}>
        {t.captions.add} (C)
      </button>
      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" className="btn !px-2 text-sm" onClick={() => input.current?.click()}>
          {t.captions.import}
        </button>
        <button type="button" className="btn !px-2 text-sm" disabled={!project.captions.length} onClick={() => save(toSrt(project.captions), 'captions.srt')}>
          {t.captions.srt}
        </button>
        <button type="button" className="btn !px-2 text-sm" disabled={!project.captions.length} onClick={() => save(toVtt(project.captions), 'captions.vtt')}>
          {t.captions.vtt}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".srt,.vtt,text/vtt"
        className="sr-only"
        tabIndex={-1}
        aria-label={t.captions.import}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          const found = parseSubtitles(await file.text());
          setError(found.length ? '' : t.captions.badFile);
          if (found.length) update((p) => ({ ...p, captions: [...p.captions, ...found].sort((a, b) => a.start - b.start) }));
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-cut">
          {error}
        </p>
      )}
      <Choice<CaptionStyleId>
        label={t.captions.style}
        value={project.look.style}
        options={(['pop', 'highlight', 'bar', 'outline', 'type'] as const).map((id) => [id, t.captions.styles[id]])}
        onChange={(style) => look({ style })}
      />
      <Slider label={t.captions.height} value={project.look.y} min={0.08} max={0.92} step={0.01} show={`${Math.round(project.look.y * 100)}%`} onChange={(y) => look({ y }, 'look-y')} />
      <Slider label={t.captions.size} value={project.look.size} min={0.04} max={0.14} step={0.005} show={`${Math.round(project.look.size * 1000) / 10}`} onChange={(size) => look({ size }, 'look-size')} />
      <div>
        <p className="mb-1 text-sm font-semibold text-text">{t.captions.accent}</p>
        <div className="flex gap-1.5">
          {ACCENTS.map((accent) => (
            <button key={accent} type="button" aria-label={accent} aria-pressed={project.look.accent === accent} onClick={() => look({ accent })} className="size-11 rounded-lg border-2 border-edge-2 aria-pressed:border-text" style={{ background: accent }} />
          ))}
        </div>
      </div>
      <label className="block text-sm font-semibold text-text">
        {t.captions.guides}
        <select className={`${field} mt-1`} value={guides} onChange={(e) => setGuides(e.target.value)}>
          <option value="">{t.captions.off}</option>
          <option value="tiktok">TikTok</option>
          <option value="reels">Reels</option>
          <option value="shorts">Shorts</option>
        </select>
      </label>
      {!project.captions.length && <p className={note}>{t.captions.empty}</p>}
      <ul className="space-y-3">
        {project.captions.map((caption) => (
          <li key={caption.id} className="rounded-lg border border-edge p-2">
            <textarea aria-label={t.captions.text} rows={2} className={`${field} py-1.5`} value={caption.text} onFocus={() => seek(caption.start + 0.05)} onChange={(e) => patch(caption.id, { text: e.target.value })} />
            <div className="mt-1.5 grid grid-cols-[1fr_1fr_auto] items-end gap-1.5">
              {(['start', 'end'] as const).map((edge) => (
                <label key={edge} className="text-xs text-text-3">
                  {edge === 'start' ? t.captions.from : t.captions.to}
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    className={field}
                    value={Math.round(caption[edge] * 100) / 100}
                    onChange={(e) => {
                      const value = Math.max(0, Number(e.target.value));
                      patch(caption.id, edge === 'start' ? { start: value, end: Math.max(caption.end, value + 0.2) } : { end: Math.max(value, caption.start + 0.2) });
                    }}
                  />
                </label>
              ))}
              <button type="button" className="btn w-11 !px-0" aria-label={t.captions.remove} title={t.captions.remove} onClick={() => update((p) => ({ ...p, captions: p.captions.filter((c) => c.id !== caption.id) }))}>
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MusicPanel({ session, t, locale, beats, addFiles }: PanelProps) {
  const { project, update } = session;
  const input = useRef<HTMLInputElement>(null);
  const music = project.music;
  const patch = (change: Partial<Music>) => update((p) => (p.music ? { ...p, music: { ...p.music, ...change } } : p), `music-${Object.keys(change)[0]}`);
  const name = project.media.find((m) => m.id === music?.mediaId)?.name;

  return (
    <div className="space-y-3">
      <button type="button" className="btn btn-lamp w-full" onClick={() => input.current?.click()}>
        {t.music.add}
      </button>
      <input ref={input} type="file" accept="audio/*" className="sr-only" tabIndex={-1} aria-label={t.music.add} onChange={(e) => (addFiles([...(e.target.files ?? [])]), (e.target.value = ''))} />
      <button type="button" className="btn w-full" onClick={() => addFiles([sampleMusic(locale)])}>
        {t.music.sample}
      </button>
      {!music ? (
        <p className={note}>{t.music.none}</p>
      ) : (
        <>
          <p className="truncate font-semibold text-text">{name}</p>
          <Slider label={t.music.volume} value={music.volume} min={0} max={1} step={0.01} show={`${Math.round(music.volume * 100)}%`} onChange={(volume) => patch({ volume })} />
          <Slider label={t.music.fadeIn} value={music.fadeIn} min={0} max={5} step={0.1} show={`${music.fadeIn} s`} onChange={(fadeIn) => patch({ fadeIn })} />
          <Slider label={t.music.fadeOut} value={music.fadeOut} min={0} max={5} step={0.1} show={`${music.fadeOut} s`} onChange={(fadeOut) => patch({ fadeOut })} />
          <Slider label={t.music.offset} value={music.offset} min={0} max={Math.max(0, Math.floor((project.media.find((m) => m.id === music.mediaId)?.duration ?? 1) - 1))} step={0.1} show={`${music.offset} s`} onChange={(offset) => patch({ offset })} />
          <p className={note}>
            {beats.length} {t.music.beats}
          </p>
          <button
            type="button"
            className="btn w-full"
            disabled={!beats.length}
            onClick={() => update((p) => ({ ...p, pieces: snapCutsToBeats(p.pieces, beats, (piece) => p.media.find((m) => m.id === piece.mediaId)?.duration ?? piece.to) }))}
          >
            {t.music.snap}
          </button>
          <button type="button" className="btn w-full" onClick={() => update((p) => ({ ...p, music: null }))}>
            {t.music.remove}
          </button>
        </>
      )}
    </div>
  );
}

export function AdjustPanel({ session, t }: PanelProps) {
  const { project, update } = session;
  const a = project.adjust;
  const set = (change: Partial<typeof a>) => update((p) => ({ ...p, adjust: { ...p.adjust, ...change } }), `adjust-${Object.keys(change)[0]}`);
  const percent = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="space-y-3">
      {!('filter' in CanvasRenderingContext2D.prototype) && <p className="text-sm text-cut">{t.adjust.noFilter}</p>}
      <Slider label={t.adjust.brightness} value={a.brightness} min={0.5} max={1.5} step={0.01} show={percent(a.brightness)} onChange={(brightness) => set({ brightness })} />
      <Slider label={t.adjust.contrast} value={a.contrast} min={0.5} max={1.5} step={0.01} show={percent(a.contrast)} onChange={(contrast) => set({ contrast })} />
      <Slider label={t.adjust.saturation} value={a.saturation} min={0} max={2} step={0.01} show={percent(a.saturation)} onChange={(saturation) => set({ saturation })} />
      <Slider label={t.adjust.volume} value={a.volume} min={0} max={1} step={0.01} show={percent(a.volume)} onChange={(volume) => set({ volume })} />
      <label className="flex min-h-11 items-center gap-3 font-semibold text-text">
        <input type="checkbox" className="size-5 accent-[var(--color-lamp)]" checked={a.muted} onChange={(e) => set({ muted: e.target.checked })} />
        {t.adjust.muted}
      </label>
      <button type="button" className="btn w-full" onClick={() => update((p) => ({ ...p, adjust: { ...DEFAULT_ADJUST } }))}>
        {t.adjust.reset}
      </button>
    </div>
  );
}

/* Export settings, progress and the finished file. */
import { useState } from 'react';
import { bitrateFor, type Quality } from '@/lib/codecs';
import { fileSize, timecode, type AspectId, type Format } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { download, projectSize, type Exported } from '../engine/export';
import { Choice, field, note, type PanelProps } from './shared';

export type ExportRequest =
  | { kind: 'video'; quality: Quality; maxMegabytes: number }
  | { kind: 'gif'; width: number; fps: number }
  | { kind: 'frame' };

export type ExportState = { share: number | null; result: (Exported & { url: string; name: string }) | null; error: string };

const PRESETS: Format[] = [
  { aspect: 'vertical', resolution: 1080, fps: 30 },
  { aspect: 'portrait', resolution: 1080, fps: 30 },
  { aspect: 'square', resolution: 1080, fps: 30 },
  { aspect: 'wide', resolution: 1080, fps: 30 },
];

export function ExportPanel({ session, t, segments, state, run, cancel, gifFirst }: PanelProps & { state: ExportState; run: (request: ExportRequest) => void; cancel: () => void; gifFirst: boolean }) {
  const { project, update } = session;
  const [quality, setQuality] = useState<Quality>('balanced');
  const [max, setMax] = useState('');
  const [gifWidth, setGifWidth] = useState(360);
  const [gifFps, setGifFps] = useState(10);
  const x = t.export;
  const seconds = totalLength(segments);
  const { width, height } = projectSize(project);
  const format = (change: Partial<Format>) => update((p) => ({ ...p, format: { ...p.format, ...change } }));
  const size = ((bitrateFor(width, height, project.format.fps, quality, seconds, Number(max) || 0) + 128_000) * seconds) / 8;
  const busy = state.share !== null;
  const empty = !seconds;

  const gif = (
    <section className="space-y-2 border-t border-edge pt-3">
      <Choice label={x.gifWidth} value={gifWidth} options={[240, 360, 480].map((v) => [v, `${v} px`])} onChange={setGifWidth} />
      <Choice label={x.gifFps} value={gifFps} options={[10, 15].map((v) => [v, String(v)])} onChange={setGifFps} />
      <p className={note}>{x.gifNote}</p>
      <button type="button" className={`btn w-full ${gifFirst ? 'btn-lamp' : ''}`} disabled={busy || empty} onClick={() => run({ kind: 'gif', width: gifWidth, fps: gifFps })}>
        {x.gif}
      </button>
    </section>
  );

  return (
    <div className="space-y-3">
      {busy && (
        <div>
          <p className="text-sm font-semibold text-text">{x.working}</p>
          <div role="progressbar" aria-label={x.working} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.share! * 100)} className="my-2 h-3 overflow-hidden rounded-full bg-edge">
            <div className="h-full bg-lamp" style={{ width: `${state.share! * 100}%` }} />
          </div>
          <button type="button" className="btn w-full" onClick={cancel}>
            {x.cancel}
          </button>
        </div>
      )}
      {state.error && (
        <p role="alert" className="text-sm text-cut">
          {state.error}
        </p>
      )}
      {state.result && !busy && (
        <div className="rounded-lg border border-lamp p-2.5" role="status">
          <p className="font-display text-xl font-bold text-text">{x.done}</p>
          {state.result.extension === 'gif' || state.result.extension === 'png' ? (
            <img src={state.result.url} alt={state.result.name} className="my-2 max-h-48 w-full object-contain" />
          ) : (
            <video src={state.result.url} controls playsInline className="my-2 max-h-48 w-full bg-black" />
          )}
          <p className="break-words font-mono text-[11px] text-text-3">
            {state.result.name} · {fileSize(state.result.blob.size)} · {state.result.width}×{state.result.height}
            {state.result.seconds > 0 && ` · ${timecode(state.result.seconds)}`} · {state.result.codec}
          </p>
          <button type="button" className="btn btn-lamp mt-2 w-full" onClick={() => download(state.result!.blob, state.result!.name)}>
            {x.download}
          </button>
        </div>
      )}
      {gifFirst && gif}
      <div>
        <p className="mb-1 text-sm font-semibold text-text">{x.preset}</p>
        <div className="grid grid-cols-2 gap-1.5">
          {PRESETS.map((preset, i) => (
            <button key={preset.aspect} type="button" className="btn !px-2 text-sm" aria-pressed={project.format.aspect === preset.aspect && project.format.resolution === 1080} onClick={() => update((p) => ({ ...p, format: preset }))}>
              {x.presets[i]}
            </button>
          ))}
        </div>
      </div>
      <Choice<AspectId> label={x.shape} value={project.format.aspect} options={(['source', 'vertical', 'portrait', 'square', 'wide'] as const).map((id) => [id, t.crop.aspects[id]])} onChange={(aspect) => format({ aspect })} />
      <Choice<Format['resolution']> label={x.resolution} value={project.format.resolution} options={[[480, '480p'], [720, '720p'], [1080, '1080p']]} onChange={(resolution) => format({ resolution })} />
      <Choice<Format['fps']> label={x.fps} value={project.format.fps} options={[[24, '24'], [30, '30'], [60, '60']]} onChange={(fps) => format({ fps })} />
      <Choice<Quality> label={x.quality} value={quality} options={(['small', 'balanced', 'high'] as const).map((id) => [id, x.qualities[id]])} onChange={setQuality} />
      <label className="block text-sm font-semibold text-text">
        {x.max}
        <input type="number" min={1} inputMode="numeric" className={`${field} mt-1`} value={max} onChange={(e) => setMax(e.target.value)} />
      </label>
      <p className="font-mono text-xs text-text-3">
        {width}×{height} · {x.length} {timecode(seconds)} · {x.estimate} {fileSize(size)}
      </p>
      <button type="button" className={`btn w-full ${gifFirst ? '' : 'btn-lamp'}`} disabled={busy || empty} onClick={() => run({ kind: 'video', quality, maxMegabytes: Number(max) || 0 })}>
        {x.video}
      </button>
      <button type="button" className="btn w-full" disabled={busy || empty} onClick={() => run({ kind: 'frame' })}>
        {x.frame}
      </button>
      {!gifFirst && gif}
    </div>
  );
}

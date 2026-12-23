/* Files, cutting tools and silence removal. */
import { newId, newPiece, fileSize, timecode, type Piece, type TransitionId } from '@/lib/project';
import { remapCaptions } from '@/lib/captions';
import { cutRanges } from '@/lib/silence';
import { layout, movePiece, splitAt, totalLength } from '@/lib/timeline';
import { Choice, Slider, note, type PanelProps } from './shared';

export function MediaPanel({ session, t, pickFiles, reset }: PanelProps & { reset: () => void }) {
  const { project, update } = session;
  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-lamp w-full" onClick={pickFiles}>
        {t.media.add}
      </button>
      <ul className="space-y-2">
        {project.media.map((media) => {
          const used = project.pieces.some((p) => p.mediaId === media.id) || project.music?.mediaId === media.id;
          return (
            <li key={media.id} className="rounded-lg border border-edge p-2.5">
              <p className="truncate text-sm font-semibold text-text">{media.name}</p>
              <p className="font-mono text-[11px] text-text-3">
                {timecode(media.duration)} · {fileSize(media.size)}
                {media.width > 0 && ` · ${media.width}×${media.height}`}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {media.kind === 'video' && (
                  <button type="button" className="btn text-sm" onClick={() => update((p) => ({ ...p, pieces: [...p.pieces, newPiece(media)] }))}>
                    {t.media.append}
                  </button>
                )}
                {used && (
                  <button
                    type="button"
                    className="btn text-sm"
                    onClick={() => update((p) => ({ ...p, pieces: p.pieces.filter((x) => x.mediaId !== media.id), music: p.music?.mediaId === media.id ? null : p.music }))}
                  >
                    {t.media.remove}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className={note}>{t.media.saved}</p>
      <button type="button" className="btn w-full" onClick={reset}>
        {t.media.reset}
      </button>
    </div>
  );
}

const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4];

export function CutPanel({ session, t, segments, time, selected, select }: PanelProps) {
  const { project, update } = session;
  const index = project.pieces.findIndex((p) => p.id === selected);
  const piece: Piece | undefined = project.pieces[index];
  const patch = (change: Partial<Piece>, tag = '') => update((p) => ({ ...p, pieces: p.pieces.map((x) => (x.id === selected ? { ...x, ...change } : x)) }), tag);
  const first = segments[0]?.piece.id === piece?.id;

  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-lamp w-full" onClick={() => update((p) => ({ ...p, pieces: splitAt(p.pieces, time) }))}>
        {t.cut.split} (S)
      </button>
      {!piece ? (
        <p className={note}>{t.cut.none}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" className="btn text-sm" disabled={index === 0} onClick={() => update((p) => ({ ...p, pieces: movePiece(p.pieces, index, index - 1) }))}>
              {t.cut.earlier}
            </button>
            <button type="button" className="btn text-sm" disabled={index === project.pieces.length - 1} onClick={() => update((p) => ({ ...p, pieces: movePiece(p.pieces, index, index + 1) }))}>
              {t.cut.later}
            </button>
            <button type="button" className="btn text-sm" onClick={() => patch({ enabled: !piece.enabled })}>
              {piece.enabled ? t.cut.disable : t.cut.enable}
            </button>
            <button
              type="button"
              className="btn text-sm"
              onClick={() => update((p) => ({ ...p, pieces: p.pieces.flatMap((x) => (x.id === selected ? [x, { ...x, id: newId() }] : [x])) }))}
            >
              {t.cut.copy}
            </button>
            <button type="button" className="btn col-span-2 text-sm" onClick={() => (update((p) => ({ ...p, pieces: p.pieces.filter((x) => x.id !== selected) })), select(null))}>
              {t.cut.remove}
            </button>
          </div>
          <Choice label={t.cut.speed} value={piece.speed} options={SPEEDS.map((s) => [s, `${s}×`])} onChange={(speed) => patch({ speed })} />
          <Slider label={t.cut.speed} value={piece.speed} min={0.25} max={4} step={0.05} show={`${piece.speed.toFixed(2)}×`} onChange={(speed) => patch({ speed }, `speed-${piece.id}`)} />
          {piece.enabled && !first && (
            <Choice<TransitionId>
              label={t.cut.transition}
              value={piece.transition}
              options={(['cut', 'crossfade', 'dip', 'slide'] as const).map((id) => [id, t.cut.transitions[id]])}
              onChange={(transition) => patch({ transition })}
            />
          )}
        </>
      )}
    </div>
  );
}

export function SilencePanel({ session, t, segments, silence, setSilence, quiet, seek }: PanelProps) {
  const { project, update, assets } = session;
  const hasSound = project.pieces.some((p) => assets.get(p.mediaId)?.levels);
  let pieces = project.pieces;
  for (const [mediaId, ranges] of quiet) pieces = cutRanges(pieces, mediaId, ranges);
  const before = totalLength(segments);
  const after = totalLength(layout(pieces));
  // How many stretches of the finished timeline would go.
  const found = [...quiet].reduce(
    (count, [mediaId, ranges]) => count + ranges.filter((r) => project.pieces.some((p) => p.enabled && p.mediaId === mediaId && r.from < p.to && r.to > p.from)).length,
    0,
  );

  return (
    <div className="space-y-3">
      <Slider label={t.silence.threshold} value={silence.threshold} min={-60} max={-20} step={1} show={`${silence.threshold} dB`} onChange={(threshold) => setSilence({ ...silence, threshold })} />
      <Slider label={t.silence.min} value={silence.minSilence} min={0.2} max={2} step={0.05} show={`${silence.minSilence.toFixed(2)} s`} onChange={(minSilence) => setSilence({ ...silence, minSilence })} />
      <Slider label={t.silence.padding} value={silence.padding} min={0} max={0.5} step={0.02} show={`${silence.padding.toFixed(2)} s`} onChange={(padding) => setSilence({ ...silence, padding })} />
      <p className="font-display text-xl font-bold text-text" role="status">
        {!hasSound ? t.silence.noSound : before - after < 0.05 ? t.silence.none : `${found} ${t.silence.found}, ${t.silence.saves} ${(before - after).toFixed(1)} s`}
      </p>
      <button
        type="button"
        className="btn btn-lamp w-full"
        disabled={before - after < 0.05}
        onClick={() => {
          update((p) => ({ ...p, pieces, captions: remapCaptions(p.pieces, pieces, p.captions) }));
          seek(0);
        }}
      >
        {t.silence.apply}
      </button>
    </div>
  );
}

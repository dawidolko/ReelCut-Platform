'use client';

/* Export: purpose, file type, codec, quality and size, with a queue that keeps working while editing goes on. */
import { useEffect, useRef, useState } from 'react';
import { estimate, type Quality, type VideoFormat } from '@/lib/codecs';
import { fileSize, frameSize, timecode, type AspectId, type Project, type Resolution } from '@/lib/project';
import { totalLength } from '@/lib/timeline';
import { Button, Dialog, Field, IconButton, Segments, Select } from '@/ui/ui';
import { download, GIF_LIMIT, rangeOf, runExport, videoBitrate, type Exported, type Order } from './engine/export';
import { aacSupported, supportFor } from './engine/mp4';
import { Shapes } from './Panels';
import { useSession, type Session } from './session';

type Kind = 'mp4' | 'webm' | 'gif' | 'png' | 'sound';
type Job = { id: number; name: string; label: string; state: 'waiting' | 'running' | 'done' | 'failed' | 'stopped'; share: number; result?: Exported; stop: AbortController; run: (job: Job) => Promise<Exported> };

/** What each platform asks for. Limits are the ones the platforms publish for uploads. */
const PRESETS: Record<string, { label: string; aspect: AspectId; resolution: Resolution; quality: Quality; limit: number } | null> = {
  none: null,
  tiktok: { label: 'TikTok 9:16', aspect: 'vertical', resolution: 1080, quality: 'balanced', limit: 0 },
  reels: { label: 'Instagram Reels 9:16', aspect: 'vertical', resolution: 1080, quality: 'balanced', limit: 0 },
  shorts: { label: 'YouTube Shorts 9:16', aspect: 'vertical', resolution: 1080, quality: 'high', limit: 0 },
  youtube: { label: 'YouTube 16:9', aspect: 'wide', resolution: 1080, quality: 'high', limit: 0 },
  whatsapp: { label: 'WhatsApp 16 MB', aspect: 'source', resolution: 720, quality: 'balanced', limit: 16 },
  mail: { label: 'E-mail 20 MB', aspect: 'source', resolution: 720, quality: 'balanced', limit: 20 },
};

export class Queue {
  jobs: Job[] = [];
  private next = 1;
  private busy = false;
  constructor(private changed: () => void) {}
  add(session: Session, order: Order, label: string, project = session.project) {
    this.jobs = [...this.jobs, { id: this.next++, name: project.name || 'reelcut', label, state: 'waiting', share: 0, stop: new AbortController(), run: (job) => runExport(project, session.assets, order, { signal: job.stop.signal, onProgress: (share) => ((job.share = share), this.changed()) }) }];
    this.changed();
    void this.work();
  }
  private async work() {
    if (this.busy) return;
    this.busy = true;
    for (let job = this.jobs.find((j) => j.state === 'waiting'); job; job = this.jobs.find((j) => j.state === 'waiting')) {
      job.state = 'running';
      this.changed();
      try {
        job.result = await job.run(job);
        job.state = 'done';
      } catch (error) {
        job.state = job.stop.signal.aborted ? 'stopped' : 'failed';
        if (job.state === 'failed') console.warn('Export failed', error);
      }
      this.changed();
    }
    this.busy = false;
  }
  cancel(job: Job) {
    job.stop.abort();
    if (job.state === 'waiting') job.state = 'stopped';
    this.changed();
  }
  drop(job: Job) {
    this.jobs = this.jobs.filter((j) => j !== job);
    this.changed();
  }
  get running() {
    return this.jobs.find((j) => j.state === 'running');
  }
}

export function ExportDialog({ open, onClose, queue, first }: { open: boolean; onClose: () => void; queue: Queue; first?: Kind }) {
  const session = useSession();
  const { project, say } = session;
  const [kind, setKind] = useState<Kind>(first ?? 'mp4');
  const [codec, setCodec] = useState<VideoFormat>('h264');
  const [quality, setQuality] = useState<Quality>('balanced');
  const [limit, setLimit] = useState('');
  const [preset, setPreset] = useState('none');
  const [gif, setGif] = useState({ width: 480, fps: 12 });
  const [soundCodec, setSoundCodec] = useState<'m4a' | 'wav'>('m4a');
  const [can, setCan] = useState<Record<VideoFormat, boolean> | null>(null);
  const [aac, setAac] = useState(true);
  const { width, height } = frameSize(project);
  const { fps } = project.format;
  const box = kind === 'webm' ? 'webm' : 'mp4';

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void (async () => {
      const list = ['h264', 'hevc', 'av1', 'vp9'] as const;
      const found = await Promise.all(list.map(async (f) => !(box === 'webm' && (f === 'h264' || f === 'hevc')) && Boolean(await supportFor(f, box, width, height, fps))));
      if (!alive) return;
      const next = Object.fromEntries(list.map((f, i) => [f, found[i]])) as Record<VideoFormat, boolean>;
      setCan(next);
      setCodec((now) => (next[now] ? now : ((['h264', 'vp9', 'hevc', 'av1'] as const).find((f) => next[f]) ?? now)));
      const hasAac = await aacSupported();
      if (!alive) return;
      setAac(hasAac);
      if (!hasAac) setSoundCodec('wav');
    })();
    return () => {
      alive = false;
    };
  }, [open, box, width, height, fps]);

  const { from, to } = rangeOf(project);
  const seconds = to - from;
  const empty = totalLength(project) === 0;
  const maxMegabytes = Number.parseFloat(limit.replace(',', '.')) || 0;
  const video: Order = { kind: box, codec, quality, maxMegabytes };
  const size = kind === 'mp4' || kind === 'webm' ? estimate(videoBitrate(project, video as Extract<Order, { kind: 'mp4' | 'webm' }>), seconds) : kind === 'sound' ? seconds * (soundCodec === 'wav' ? 192_000 : 20_000) : 0;
  const noEncoder = can && !Object.values(can).some(Boolean);
  const start = () => {
    const order: Order = kind === 'gif' ? { kind, ...gif } : kind === 'png' ? { kind, time: Math.min(session.time, totalLength(project) - 0.001) } : kind === 'sound' ? { kind, codec: soundCodec } : video;
    session.pause();
    queue.add(session, order, kind === 'gif' ? `GIF ${gif.width}px` : kind === 'png' ? `PNG ${width} × ${height}` : kind === 'sound' ? soundCodec.toUpperCase() : `${box.toUpperCase()} ${width} × ${height}`);
  };
  const label: Record<VideoFormat, string> = { h264: 'H.264', hevc: 'HEVC (H.265)', av1: 'AV1', vp9: 'VP9' };
  return (
    <Dialog title={say('exportTitle')} close={say('close')} open={open} onClose={onClose} width={620}>
      <div className="stack">
        <Segments label={say('fileType')} value={kind} onChange={setKind} options={[{ value: 'mp4', label: 'MP4' }, { value: 'webm', label: 'WebM' }, { value: 'gif', label: 'GIF' }, { value: 'png', label: say('frame') }, { value: 'sound', label: say('soundOnly') }]} />
        {(kind === 'mp4' || kind === 'webm') && (
          <>
            <div className="cols">
              <Select label={say('preset')} value={preset} options={Object.entries(PRESETS).map(([value, p]) => ({ value, label: p?.label ?? say('noPreset') }))} onChange={(value) => {
                setPreset(value);
                const p = PRESETS[value];
                if (!p) return;
                setQuality(p.quality);
                setLimit(p.limit ? String(p.limit) : '');
                session.edit((now) => ({ ...now, format: { ...now.format, aspect: p.aspect === 'source' ? now.format.aspect : p.aspect, resolution: p.resolution } }));
              }} />
              <Select<Resolution> label={say('resolution')} value={project.format.resolution} options={([480, 720, 1080, 1440, 2160] as const).map((value) => ({ value, label: `${value}p` }))} onChange={(resolution) => session.edit((p) => ({ ...p, format: { ...p.format, resolution } }))} />
              <Select label={say('codec')} value={codec} disabled={!can || Boolean(noEncoder)} options={(box === 'webm' ? (['vp9', 'av1'] as const) : (['h264', 'hevc', 'av1', 'vp9'] as const)).map((value) => ({ value, label: label[value], disabled: !can?.[value], note: can && !can[value] ? say('cannotCodec') : undefined }))} onChange={setCodec} />
              <Field label={say('limit')}><input className="inp" inputMode="decimal" value={limit} onChange={(e) => (setLimit(e.target.value.replace(/[^\d.,]/g, '')), setPreset('none'))} /></Field>
            </div>
            <Shapes />
            <Segments label={say('quality')} value={quality} onChange={setQuality} options={[{ value: 'small', label: say('q_small') }, { value: 'balanced', label: say('q_balanced') }, { value: 'high', label: say('q_high') }]} />
            {noEncoder ? <p className="note warn">{say('realTime')}</p> : !aac && box === 'mp4' && <p className="note">{say('opusNote')}</p>}
          </>
        )}
        {kind === 'gif' && (
          <>
            <div className="cols">
              <Select label={say('gifWidth')} value={gif.width} options={[240, 320, 480, 640].map((value) => ({ value, label: `${value} px` }))} onChange={(w) => setGif({ ...gif, width: w })} />
              <Select label={say('fps')} value={gif.fps} options={[8, 12, 15, 20].map((value) => ({ value, label: String(value) }))} onChange={(f) => setGif({ ...gif, fps: f })} />
            </div>
            {seconds > GIF_LIMIT && <p className="note warn">{say('gifLong')}</p>}
          </>
        )}
        {kind === 'png' && <p className="note">{say('stillNote')}</p>}
        {kind === 'sound' && <Segments label={say('codec')} value={soundCodec} onChange={setSoundCodec} options={[{ value: 'm4a', label: 'M4A (AAC)', disabled: !aac }, { value: 'wav', label: 'WAV' }]} />}
        <div className="go">
          <p className="num">
            {kind !== 'sound' && <b>{kind === 'gif' ? `${Math.min(gif.width, width)} × ${Math.round((Math.min(gif.width, width) * height) / width)}` : `${width} × ${height}`}</b>}
            {kind !== 'png' && <span>{timecode(kind === 'gif' ? Math.min(GIF_LIMIT, seconds) : seconds)}{project.range ? `, ${say('rangeOn').toLowerCase()}` : ''}</span>}
            {size > 0 && <span>{say('estimate')} {fileSize(maxMegabytes ? Math.min(size, maxMegabytes * 1048576) : size)}</span>}
          </p>
          <Button look="main" size={44} icon="download" disabled={empty} onClick={start}>{say('start')}</Button>
        </div>
        {empty && <p className="note warn">{say('emptyTimeline')}</p>}
        {queue.jobs.length > 0 && (
          <div className="queue">
            <h3>{say('queue')}</h3>
            <ul>
              {[...queue.jobs].reverse().map((job) => (
                <li key={job.id}>
                  <div>
                    <b>{job.label}</b>
                    <small className="num" role={job.state === 'running' ? undefined : 'status'}>
                      {job.state === 'running' ? `${Math.round(job.share * 100)}%` : job.state === 'done' ? `${say('done')}, ${fileSize(job.result!.blob.size)}, ${job.result!.codec}` : say(job.state)}
                    </small>
                    {job.state === 'running' && <div className="bar" role="progressbar" aria-label={job.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(job.share * 100)}><i style={{ width: `${job.share * 100}%` }} /></div>}
                  </div>
                  {job.result && <Button size={32} icon="download" onClick={() => download(job.result!.blob, `${job.name}.${job.result!.extension}`)}>{say('downloadIt')}</Button>}
                  {job.state === 'running' || job.state === 'waiting' ? <Button size={32} onClick={() => queue.cancel(job)}>{say('cancel')}</Button> : <IconButton icon="close" label={`${say('remove')}: ${job.label}`} onClick={() => queue.drop(job)} />}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Dialog>
  );
}

/** Sends whole projects to the queue as MP4, in the most widely played codec this browser can write. */
export async function sendAll(queue: Queue, session: Session, projects: Project[]) {
  for (const project of projects) {
    const { width, height } = frameSize(project);
    let codec: VideoFormat = 'h264';
    for (const wanted of ['h264', 'vp9', 'hevc', 'av1'] as const) {
      if (await supportFor(wanted, 'mp4', width, height, project.format.fps)) {
        codec = wanted;
        break;
      }
    }
    queue.add(session, { kind: 'mp4', codec, quality: 'balanced', maxMegabytes: 0 }, `${project.name}, ${width} × ${height}`, project);
  }
}

/** The queue, and a render whenever it moves. */
export function useQueue(): Queue {
  const [, tick] = useState(0);
  const queue = useRef<Queue>(null);
  queue.current ??= new Queue(() => tick((n) => n + 1));
  return queue.current;
}

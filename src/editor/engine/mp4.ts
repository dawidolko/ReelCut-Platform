/* MP4 writing with WebCodecs. The muxer is loaded only when a file is actually made. */
import { AUDIO_CODECS, VIDEO_CODECS, pickCodec } from '@/lib/codecs';

export const RATE = 48000;

export async function mp4Support(width: number, height: number, fps: number, bitrate: number) {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') return null;
  const video = await pickCodec(VIDEO_CODECS, async (entry) =>
    Boolean((await VideoEncoder.isConfigSupported({ codec: entry.codec, width, height, bitrate, framerate: fps })).supported),
  );
  const audio = await pickCodec(AUDIO_CODECS, async (entry) =>
    Boolean((await AudioEncoder.isConfigSupported({ codec: entry.codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 128_000 })).supported),
  );
  return video && audio ? { video, audio } : null;
}

export async function writeMp4(options: {
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  frames: number;
  canvas: HTMLCanvasElement;
  draw: (index: number) => Promise<void> | void;
  sound: Float32Array[];
  support: NonNullable<Awaited<ReturnType<typeof mp4Support>>>;
  signal?: AbortSignal;
  onProgress?: (share: number) => void;
}): Promise<Blob> {
  const { width, height, fps, bitrate, frames, canvas, draw, sound, support, signal, onProgress } = options;
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: support.video.mux, width, height, frameRate: fps },
    audio: { codec: support.audio.mux, numberOfChannels: 2, sampleRate: RATE },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let failure: Error | null = null;
  const fail = (error: Error) => (failure = error);
  const video = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: fail });
  const audio = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: fail });
  try {
    video.configure({ codec: support.video.codec, width, height, bitrate, framerate: fps });
    audio.configure({ codec: support.audio.codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 128_000 });

    const block = 4800;
    for (let at = 0; at < sound[0].length; at += block) {
      const count = Math.min(block, sound[0].length - at);
      const data = new Float32Array(count * 2);
      data.set(sound[0].subarray(at, at + count), 0);
      data.set(sound[1].subarray(at, at + count), count);
      const chunk = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: count, numberOfChannels: 2, timestamp: Math.round((at / RATE) * 1e6), data });
      audio.encode(chunk);
      chunk.close();
    }

    for (let index = 0; index < frames; index += 1) {
      signal?.throwIfAborted();
      if (failure) throw failure;
      await draw(index);
      const frame = new VideoFrame(canvas, { timestamp: Math.round((index * 1e6) / fps), duration: Math.round(1e6 / fps) });
      video.encode(frame, { keyFrame: index % (fps * 2) === 0 });
      frame.close();
      while (video.encodeQueueSize > 8) await new Promise((resolve) => setTimeout(resolve, 4));
      if (index % 5 === 0) {
        onProgress?.(index / frames);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    await video.flush();
    await audio.flush();
    if (failure) throw failure;
    muxer.finalize();
    onProgress?.(1);
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    if (video.state !== 'closed') video.close();
    if (audio.state !== 'closed') audio.close();
  }
}

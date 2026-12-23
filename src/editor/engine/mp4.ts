/* MP4 and WebM writing with WebCodecs. The muxers are loaded only when a file is actually made. */
import { AAC, OPUS, VIDEO_CODECS, pickCodec, type AudioCodec, type VideoCodec, type VideoFormat } from '@/lib/codecs';
import { RATE } from './sound';

const AUDIO_BITRATE = 160_000;
export type Support = { video: VideoCodec; audio: AudioCodec };

const canAudio = async (entry: AudioCodec) => Boolean((await AudioEncoder.isConfigSupported({ codec: entry.codec, sampleRate: RATE, numberOfChannels: 2, bitrate: AUDIO_BITRATE })).supported);

/** The codec pair for a format at this size, or null when this browser cannot write it. */
export async function supportFor(format: VideoFormat, container: 'mp4' | 'webm', width: number, height: number, fps: number, bitrate = 6_000_000): Promise<Support | null> {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') return null;
  const video = await pickCodec(VIDEO_CODECS[format], async (entry) => Boolean((await VideoEncoder.isConfigSupported({ codec: entry.codec, width, height, bitrate, framerate: fps })).supported));
  const audio = await pickCodec(container === 'webm' ? [OPUS] : [AAC, OPUS], canAudio);
  return video && audio ? { video, audio } : null;
}

export async function aacSupported(): Promise<boolean> {
  return typeof AudioEncoder !== 'undefined' && Boolean(await pickCodec([AAC], canAudio));
}

function encodeSound(audio: AudioEncoder, sound: Float32Array[]) {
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
}

/** Sound only, as M4A. */
export async function writeM4a(sound: Float32Array[]): Promise<Blob> {
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, audio: { codec: 'aac', numberOfChannels: 2, sampleRate: RATE }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let failure: Error | null = null;
  const audio = new AudioEncoder({ output: (chunk, meta) => muxer.addAudioChunk(chunk, meta), error: (error) => (failure = error) });
  audio.configure({ codec: AAC.codec, sampleRate: RATE, numberOfChannels: 2, bitrate: AUDIO_BITRATE });
  encodeSound(audio, sound);
  await audio.flush();
  audio.close();
  if (failure) throw failure;
  muxer.finalize();
  return new Blob([target.buffer], { type: 'audio/mp4' });
}

export async function writeVideo(options: {
  container: 'mp4' | 'webm';
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  frames: number;
  canvas: HTMLCanvasElement;
  draw: (index: number) => Promise<void> | void;
  sound: Float32Array[];
  support: Support;
  signal?: AbortSignal;
  onProgress?: (share: number) => void;
}): Promise<Blob> {
  const { width, height, fps, bitrate, frames, canvas, draw, sound, support, signal, onProgress } = options;
  const sink = await openMuxer(options);
  let failure: Error | null = null;
  const fail = (error: Error) => (failure = error);
  const video = new VideoEncoder({ output: (chunk, meta) => sink.muxer.addVideoChunk(chunk, meta), error: fail });
  const audio = new AudioEncoder({ output: (chunk, meta) => sink.muxer.addAudioChunk(chunk, meta), error: fail });
  try {
    video.configure({ codec: support.video.codec, width, height, bitrate, framerate: fps });
    audio.configure({ codec: support.audio.codec, sampleRate: RATE, numberOfChannels: 2, bitrate: AUDIO_BITRATE });
    encodeSound(audio, sound);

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
    sink.muxer.finalize();
    onProgress?.(1);
    return new Blob([sink.target.buffer], { type: `video/${options.container}` });
  } finally {
    if (video.state !== 'closed') video.close();
    if (audio.state !== 'closed') audio.close();
  }
}

async function openMuxer({ container, support, width, height, fps }: { container: 'mp4' | 'webm'; support: Support; width: number; height: number; fps: number }) {
  if (container === 'webm') {
    const { Muxer, ArrayBufferTarget } = await import('webm-muxer');
    const target = new ArrayBufferTarget();
    const codec = support.video.mux === 'av1' ? 'V_AV1' : 'V_VP9';
    return { target, muxer: new Muxer({ target, video: { codec, width, height, frameRate: fps }, audio: { codec: 'A_OPUS', numberOfChannels: 2, sampleRate: RATE }, firstTimestampBehavior: 'offset' }) };
  }
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
  const target = new ArrayBufferTarget();
  return {
    target,
    muxer: new Muxer({ target, video: { codec: support.video.mux, width, height, frameRate: fps }, audio: { codec: support.audio.mux, numberOfChannels: 2, sampleRate: RATE }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' }),
  };
}

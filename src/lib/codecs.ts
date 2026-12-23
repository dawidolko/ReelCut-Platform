/* The codecs a file can be written with, the check whether this browser has them, and the bitrate. */
export type VideoFormat = 'h264' | 'hevc' | 'av1' | 'vp9';
export type VideoCodec = { codec: string; mux: 'avc' | 'hevc' | 'av1' | 'vp9'; label: string };

/** Per format from the most to the least capable profile. */
export const VIDEO_CODECS: Record<VideoFormat, VideoCodec[]> = {
  h264: ['avc1.640034', 'avc1.640033', 'avc1.42E033', 'avc1.42E01F'].map((codec) => ({ codec, mux: 'avc', label: 'H.264' })),
  hevc: ['hvc1.1.6.L153.B0', 'hvc1.1.6.L123.B0'].map((codec) => ({ codec, mux: 'hevc', label: 'HEVC' })),
  av1: ['av01.0.12M.08', 'av01.0.08M.08'].map((codec) => ({ codec, mux: 'av1', label: 'AV1' })),
  vp9: ['vp09.00.51.08', 'vp09.00.41.08'].map((codec) => ({ codec, mux: 'vp9', label: 'VP9' })),
};

export type AudioCodec = { codec: string; mux: 'aac' | 'opus'; label: string };
export const AAC: AudioCodec = { codec: 'mp4a.40.2', mux: 'aac', label: 'AAC' };
export const OPUS: AudioCodec = { codec: 'opus', mux: 'opus', label: 'Opus' };

export async function pickCodec<T>(list: readonly T[], supported: (entry: T) => Promise<boolean>): Promise<T | null> {
  for (const entry of list) {
    try {
      if (await supported(entry)) return entry;
    } catch {
      /* An unknown codec string throws in some browsers: try the next one. */
    }
  }
  return null;
}

export type Quality = 'small' | 'balanced' | 'high';

/** Video bitrate in bits per second: from the quality step, or from the largest file the user wants. */
export function bitrateFor(width: number, height: number, fps: number, quality: Quality, seconds: number, maxMegabytes = 0, share = 1): number {
  const perPixel = { small: 0.05, balanced: 0.1, high: 0.18 }[quality];
  const wanted = width * height * fps * perPixel * share;
  if (maxMegabytes <= 0 || seconds <= 0) return Math.round(wanted);
  // 160 kbit/s goes to sound and 5% to the container.
  const budget = (maxMegabytes * 1024 * 1024 * 8 * 0.95) / seconds - 160_000;
  return Math.round(Math.max(80_000, Math.min(wanted, budget)));
}

/** Newer codecs need fewer bits for the same picture. */
export const CODEC_SHARE: Record<VideoFormat, number> = { h264: 1, hevc: 0.65, av1: 0.55, vp9: 0.7 };

/** Expected file size in bytes. */
export const estimate = (videoBitrate: number, seconds: number, audioBitrate = 160_000) => Math.round((((videoBitrate + audioBitrate) * seconds) / 8) * 1.01);

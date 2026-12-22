/* Which codecs the MP4 gets: the most widely playable pair this browser can actually encode. */
export const VIDEO_CODECS = [
  { codec: 'avc1.640033', mux: 'avc', label: 'H.264' },
  { codec: 'avc1.42E033', mux: 'avc', label: 'H.264' },
  { codec: 'vp09.00.41.08', mux: 'vp9', label: 'VP9' },
  { codec: 'av01.0.08M.08', mux: 'av1', label: 'AV1' },
] as const;

export const AUDIO_CODECS = [
  { codec: 'mp4a.40.2', mux: 'aac', label: 'AAC' },
  { codec: 'opus', mux: 'opus', label: 'Opus' },
] as const;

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
export function bitrateFor(width: number, height: number, fps: number, quality: Quality, seconds: number, maxMegabytes = 0): number {
  const perPixel = { small: 0.05, balanced: 0.1, high: 0.18 }[quality];
  const wanted = width * height * fps * perPixel;
  if (maxMegabytes <= 0 || seconds <= 0) return Math.round(wanted);
  // 128 kbit/s goes to sound and 5% to the container.
  const budget = (maxMegabytes * 1024 * 1024 * 8 * 0.95) / seconds - 128_000;
  return Math.round(Math.max(80_000, Math.min(wanted, budget)));
}

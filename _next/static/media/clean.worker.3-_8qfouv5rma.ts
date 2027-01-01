/* Noise reduction away from the page, so that the editor stays usable meanwhile. */
import { denoise } from '@/lib/denoise';

self.onmessage = (event: MessageEvent<{ channels: Float32Array[]; strength: 1 | 2 | 3 }>) => {
  const { channels, strength } = event.data;
  const out = channels.map((channel, i) => denoise(channel, strength, (share) => self.postMessage({ share: (i + share) / channels.length })));
  self.postMessage({ channels: out }, { transfer: out.map((c) => c.buffer as ArrayBuffer) });
};

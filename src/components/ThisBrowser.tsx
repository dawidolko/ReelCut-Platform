'use client';

/* Asks the browser itself what it can do, on the visitor's device. */
import { useEffect, useState } from 'react';
import type { SiteCopy } from '@/content/site';
import { Icon } from '@/ui/Icon';

type Checks = SiteCopy['browsers']['checks'];
type Id = keyof Checks;

const video = async (codec: string) => typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined' && Boolean((await VideoEncoder.isConfigSupported({ codec, width: 1280, height: 720, bitrate: 4_000_000, framerate: 30 })).supported);
const TESTS: Record<Id, () => boolean | Promise<boolean>> = {
  mp4: async () => (await video('avc1.4d0028')) || video('avc1.42001f'),
  webm: () => video('vp09.00.31.08'),
  aac: async () => typeof AudioEncoder !== 'undefined' && Boolean((await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128_000 })).supported),
  colour: () => Boolean(document.createElement('canvas').getContext('webgl')),
  screen: () => Boolean(navigator.mediaDevices?.getDisplayMedia),
  faces: async () => {
    const Finder = (globalThis as { FaceDetector?: new () => { detect: (c: HTMLCanvasElement) => Promise<unknown> } }).FaceDetector;
    if (!Finder) return false;
    await new Finder().detect(document.createElement('canvas'));
    return true;
  },
  offline: () => 'serviceWorker' in navigator,
};

export function ThisBrowser({ checks, yes, no }: { checks: Checks; yes: string; no: string }) {
  const [found, setFound] = useState<Partial<Record<Id, boolean>>>({});
  useEffect(() => {
    for (const id of Object.keys(TESTS) as Id[]) void Promise.resolve().then(TESTS[id]).catch(() => false).then((ok) => setFound((now) => ({ ...now, [id]: ok })));
  }, []);
  return (
    <ul className="here">
      {(Object.keys(TESTS) as Id[]).map((id) => (
        <li key={id} data-ok={found[id]}>{found[id] === undefined ? <i /> : <Icon name={found[id] ? 'check' : 'close'} size={18} />}<span>{checks[id]}</span><b>{found[id] === undefined ? '' : found[id] ? yes : no}</b></li>
      ))}
    </ul>
  );
}

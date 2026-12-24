'use client';

/* The first press: a recording chosen or dropped here waits in the browser's own storage, and the editor opens with it. */
import { useEffect, useRef, useState } from 'react';
import { editorLink } from '@/content/routes';
import { putInbox } from '@/lib/inbox';
import type { Locale } from '@/lib/project';
import { Icon } from '@/ui/Icon';

const suits = (file: File) => /^(video|audio)\//.test(file.type) || /\.(mp4|mov|webm|mkv|m4a|mp3|wav)$/i.test(file.name);

export function Start({ locale, choose, drop }: { locale: Locale; choose: string; drop: string }) {
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  useEffect(() => {
    const go = async (list: File[]) => {
      const files = list.filter(suits);
      if (!files.length) return;
      setBusy(true);
      // Without storage the editor still opens and asks for the file there.
      await putInbox(files).catch(() => undefined);
      location.href = editorLink(locale, 'tidy=1');
    };
    const node = picker.current!;
    const pick = () => void go([...(node.files ?? [])]);
    const has = (event: DragEvent) => event.dataTransfer?.types.includes('Files');
    const hover = (event: DragEvent) => has(event) && (event.preventDefault(), setOver(true));
    const leave = (event: DragEvent) => !event.relatedTarget && setOver(false);
    const put = (event: DragEvent) => {
      if (!has(event)) return;
      event.preventDefault();
      setOver(false);
      void go([...(event.dataTransfer?.files ?? [])]);
    };
    // Coming back with the browser's button must not leave the page waiting.
    const back = () => setBusy(false);
    node.addEventListener('change', pick);
    addEventListener('dragover', hover);
    addEventListener('dragleave', leave);
    addEventListener('drop', put);
    addEventListener('pageshow', back);
    return () => {
      node.removeEventListener('change', pick);
      removeEventListener('dragover', hover);
      removeEventListener('dragleave', leave);
      removeEventListener('drop', put);
      removeEventListener('pageshow', back);
    };
  }, [locale]);
  return (
    <>
      <button type="button" className="b b-52 b-main" data-busy={busy || undefined} onClick={() => picker.current?.click()}>{busy ? <i className="spin" /> : <Icon name="upload" />}{choose}</button>
      <input ref={picker} type="file" multiple accept="video/*,audio/*" hidden aria-label={choose} />
      <p className="start-n">{drop}</p>
      {over && <div className="pagedrop"><p>{choose}</p></div>}
    </>
  );
}

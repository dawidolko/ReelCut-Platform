/* What every tool panel receives, and the two controls they all use. */
import type { Range, SilenceSettings } from '@/lib/silence';
import type { Locale } from '@/lib/project';
import type { Segment } from '@/lib/timeline';
import type { Session } from '../useProject';
import type { EditorCopy } from '../strings';

export type PanelProps = {
  session: Session;
  t: EditorCopy;
  locale: Locale;
  segments: Segment[];
  time: number;
  selected: string | null;
  select: (id: string | null) => void;
  seek: (time: number) => void;
  silence: SilenceSettings;
  setSilence: (value: SilenceSettings) => void;
  quiet: Map<string, Range[]>;
  guides: string;
  setGuides: (value: string) => void;
  beats: number[];
  addFiles: (files: File[]) => void;
  pickFiles: () => void;
};

export function Slider({ label, value, min, max, step, show, onChange }: { label: string; value: number; min: number; max: number; step: number; show?: string; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm font-semibold text-text">
      <span className="flex justify-between gap-2">
        {label}
        <span className="font-mono text-xs font-normal text-text-3">{show ?? value}</span>
      </span>
      <input type="range" className="range" min={min} max={max} step={step} value={value} aria-valuetext={show ?? String(value)} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-text">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map(([id, name]) => (
          <button key={id} type="button" className="btn !px-3 text-sm" aria-pressed={value === id} onClick={() => onChange(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export const field = 'min-h-11 w-full rounded-lg border border-edge-2 bg-panel px-2.5 text-base text-text';
export const note = 'text-sm text-text-3';

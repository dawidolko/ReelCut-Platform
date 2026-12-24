'use client';

/* The controls of ReelCut. Popups use the browser's top layer, so nothing clips them, not even a dialog. */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { clamp } from '@/lib/project';
import { Icon, type IconName } from './Icon';

type Size = 32 | 36 | 40 | 44;
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'main' | 'quiet' | 'line' | 'plain'; size?: Size; icon?: IconName; busy?: boolean; danger?: boolean; wide?: boolean };

export function Button({ look = 'plain', size = 36, icon, busy, danger, wide, className = '', children, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`b b-${size} b-${look}${danger ? ' b-danger' : ''}${wide ? ' wide' : ''} ${className}`} data-busy={busy || undefined} aria-busy={busy || undefined} {...rest}>
      {busy ? <i className="spin" /> : icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** Places a popup next to its anchor, inside the window, above it when there is no room below. */
function place(pop: HTMLElement, anchor: DOMRect, align: 'start' | 'end' | 'center', width?: number) {
  if (width) pop.style.minWidth = `${width}px`;
  const { offsetWidth: w, offsetHeight: h } = pop;
  const left = align === 'end' ? anchor.right - w : align === 'center' ? anchor.left + anchor.width / 2 - w / 2 : anchor.left;
  const below = anchor.bottom + 6 + h <= innerHeight - 8;
  pop.style.left = `${clamp(left, 8, Math.max(8, innerWidth - w - 8))}px`;
  pop.style.top = `${below ? anchor.bottom + 6 : Math.max(8, anchor.top - h - 6)}px`;
}

export function IconButton({ icon, label, keys, size = 32, look = 'quiet', className = '', ...rest }: Omit<ButtonProps, 'icon'> & { icon: IconName; label: string; keys?: string }) {
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hide = () => {
    clearTimeout(timer.current);
    if (tip.current?.matches(':popover-open')) tip.current.hidePopover();
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      aria-label={label}
      className={`b b-icon b-${size} b-${look} ${className}`}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return;
        const anchor = event.currentTarget.getBoundingClientRect();
        timer.current = setTimeout(() => {
          if (!tip.current) return;
          tip.current.showPopover();
          place(tip.current, anchor, 'center');
        }, 450);
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      {...rest}
    >
      <Icon name={icon} />
      <span ref={tip} popover="manual" className="tip" aria-hidden="true">
        {label}
        {keys && <kbd>{keys}</kbd>}
      </span>
    </button>
  );
}

/** Opens and closes a popup: outside press, Escape and scrolling behind it close it. */
export function usePopup(anchor: RefObject<HTMLElement | null>, align: 'start' | 'end' | 'center' = 'start', match = false) {
  const [open, setOpen] = useState(false);
  const pop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open || !pop.current || !anchor.current) return;
    const node = pop.current;
    const put = () => anchor.current && place(node, anchor.current.getBoundingClientRect(), align, match ? anchor.current.offsetWidth : undefined);
    node.showPopover();
    put();
    const away = (event: Event) => {
      const target = event.target as Node;
      if (!node.contains(target) && !anchor.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', away, true);
    addEventListener('resize', put);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      removeEventListener('resize', put);
      if (node.matches(':popover-open')) node.hidePopover();
    };
  }, [open, anchor, align, match]);
  return { open, setOpen, pop };
}

export type Choice<T> = { value: T; label: string; note?: string; disabled?: boolean };

/** A drop-down list with its own popup. With `search` it is a combobox that filters as you type. */
export function Select<T extends string | number>({ label, hideLabel, value, options, onChange, size = 36, search, disabled }: { label: string; hideLabel?: boolean; value: T; options: Choice<T>[]; onChange: (value: T) => void; size?: 32 | 36; search?: string; disabled?: boolean }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const { open, setOpen, pop } = usePopup(button, 'start', true);
  const [at, setAt] = useState(0);
  const [query, setQuery] = useState('');
  const typed = useRef({ text: '', when: 0 });
  const shown = query ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase())) : options;
  const start = () => {
    setQuery('');
    setAt(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pickOption = (option?: Choice<T>) => {
    if (!option || option.disabled) return;
    onChange(option.value);
    setOpen(false);
    button.current?.focus();
  };
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, at, id]);
  const onKey = (event: KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) (event.preventDefault(), start());
      return;
    }
    if (event.key === 'ArrowDown') setAt((i) => Math.min(shown.length - 1, i + 1));
    else if (event.key === 'ArrowUp') setAt((i) => Math.max(0, i - 1));
    else if (event.key === 'Home') setAt(0);
    else if (event.key === 'End') setAt(shown.length - 1);
    else if (event.key === 'Enter' || (event.key === ' ' && !search)) pickOption(shown[at]);
    else if (event.key === 'Escape') (setOpen(false), button.current?.focus());
    else if (event.key === 'Tab') return setOpen(false);
    else {
      if (!search && event.key.length === 1) {
        const now = Date.now();
        typed.current = { text: (now - typed.current.when < 700 ? typed.current.text : '') + event.key.toLowerCase(), when: now };
        const found = shown.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
        if (found >= 0) setAt(found);
      }
      return event.stopPropagation();
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const active = open ? `${id}-${at}` : undefined;
  return (
    <div className={`fld sel sel-${size}`} onKeyDown={onKey}>
      <span id={`${id}-l`} className={hideLabel ? 'sr' : 'fld-l'}>{label}</span>
      <button ref={button} type="button" className="sel-b" disabled={disabled} role={search ? undefined : 'combobox'} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-labelledby={`${id}-l ${id}-v`} aria-activedescendant={search ? undefined : active} onClick={() => (open ? setOpen(false) : start())}>
        <span id={`${id}-v`}>{options.find((o) => o.value === value)?.label ?? ''}</span>
        <Icon name="down" />
      </button>
      {open && (
        <div ref={pop} popover="manual" className="pop">
          {search && <input ref={field} className="inp" style={{ marginBottom: 4 }} placeholder={search} aria-label={search} role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={active} value={query} onChange={(event) => (setQuery(event.target.value), setAt(0))} />}
          <div role="listbox" id={`${id}-list`} aria-labelledby={`${id}-l`}>
            {shown.map((option, i) => (
              <div key={String(option.value)} id={`${id}-${i}`} role="option" className="opt" data-at={i === at} aria-selected={option.value === value} aria-disabled={option.disabled || undefined} onPointerMove={() => setAt(i)} onClick={() => pickOption(option)}>
                <span>
                  {option.label}
                  {option.note && <small>{option.note}</small>}
                </span>
                {option.value === value && <span className="end"><Icon name="check" size={16} /></span>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export type MenuItem = { label: string; icon?: IconName; keys?: string; onPick?: () => void; href?: string; lang?: string; disabled?: boolean; external?: boolean } | 'line';

/** A button that opens a menu, with arrow keys inside it. */
export function Menu({ label, items, align = 'start', trigger, className = '' }: { label: string; items: MenuItem[]; align?: 'start' | 'end'; trigger: ReactNode; className?: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const { open, setOpen, pop } = usePopup(button, align);
  const id = useId();
  useEffect(() => {
    if (open) pop.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
  }, [open, pop]);
  const onKey = (event: KeyboardEvent) => {
    const rows = [...(pop.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([aria-disabled])') ?? [])];
    const index = rows.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'ArrowDown') rows[(index + 1) % rows.length]?.focus();
    else if (event.key === 'ArrowUp') rows[(index - 1 + rows.length) % rows.length]?.focus();
    else if (event.key === 'Escape') (setOpen(false), button.current?.focus());
    else if (event.key === 'Tab') return setOpen(false);
    else return event.stopPropagation();
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <>
      <button ref={button} type="button" className={className} aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && (
        <div ref={pop} popover="manual" id={id} role="menu" aria-label={label} className="pop" style={{ minWidth: 232 }} onKeyDown={onKey}>
          {items.map((item, i) => {
            if (item === 'line') return <div key={i} role="separator" className="sep" />;
            const inner = (
              <>
                {item.icon && <Icon name={item.icon} />}
                {item.label}
                {item.keys && <span className="end">{item.keys}</span>}
                {item.external && <span className="end"><Icon name="external" size={14} /></span>}
              </>
            );
            if (item.href) return <a key={i} role="menuitem" className="opt" href={item.href} lang={item.lang} hrefLang={item.lang} target={item.external ? '_blank' : undefined} rel={item.external ? 'noopener noreferrer' : undefined}>{inner}</a>;
            return (
              <button key={i} type="button" role="menuitem" className="opt" aria-disabled={item.disabled || undefined} onClick={() => { if (item.disabled) return; setOpen(false); button.current?.focus(); item.onPick?.(); }}>
                {inner}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

export function Field({ label, note, error, children }: { label: string; note?: string; error?: string; children: ReactNode }) {
  return (
    <label className="fld">
      <span className="fld-l">{label}</span>
      {children}
      {note && <span className="fld-h">{note}</span>}
      {error && <span className="fld-e" role="alert">{error}</span>}
    </label>
  );
}

export function Switch({ label, note, on, onChange, disabled }: { label: string; note?: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <label className="sw">
      <span>{label}{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

export function Checkbox({ label, on, disabled, onChange }: { label: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="chk">
      <input type="checkbox" checked={on} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

/** A slider with a field for the exact number. Double-click on the track puts the default back. */
export function Slider({ label, value, min, max, step = 0.01, unit = '', scale = 1, digits = 0, reset, extra, disabled, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; scale?: number; digits?: number; reset?: number; extra?: ReactNode; disabled?: boolean; onChange: (value: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = (value * scale).toFixed(digits);
  const commit = () => {
    const number = Number.parseFloat((draft ?? '').replace(',', '.'));
    if (Number.isFinite(number)) onChange(clamp(number / scale, min, max));
    setDraft(null);
  };
  const share = (v: number) => clamp(((v - min) / (max - min)) * 100, 0, 100);
  // The filled part starts at the usual value when the scale has both signs, so an untouched slider shows no fill.
  const zero = min < 0 && max > 0 ? share(reset ?? 0) : 0;
  const here = share(value);
  return (
    <div className={`sld${label.length > 13 ? ' sld-2' : ''}`}>
      <span className="sld-l"><label htmlFor={id}>{label}</label></span>
      <span className="sld-r">
        <input className="val" type="text" inputMode="decimal" disabled={disabled} aria-label={`${label}${unit ? `, ${unit}` : ''}`} value={draft ?? `${shown}${unit}`} onFocus={(event) => (setDraft(shown), requestAnimationFrame(() => event.target.select()))} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => { event.stopPropagation(); if (event.key === 'Enter') event.currentTarget.blur(); }} />
        {extra}
      </span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={`${shown}${unit}`} style={{ '--a': `${Math.min(zero, here)}%`, '--b': `${Math.max(zero, here)}%`, '--p': reset === undefined ? undefined : share(reset) / 100 } as React.CSSProperties} onChange={(event) => onChange(Number(event.target.value))} onDoubleClick={() => reset !== undefined && onChange(reset)} />
    </div>
  );
}

export function Swatches({ label, value, colors, custom, onChange }: { label: string; value: string; colors: string[]; custom: string; onChange: (color: string) => void }) {
  return (
    <div className="fld" role="group" aria-label={label}>
      <span className="fld-l" aria-hidden="true">{label}</span>
      <div className="swt">
        {colors.map((color) => <button key={color} type="button" style={{ background: color }} aria-label={color} aria-pressed={color === value} onClick={() => onChange(color)} />)}
        <label style={{ background: colors.includes(value) ? 'var(--control)' : value }}>
          <Icon name="plus" />
          <input type="color" aria-label={custom} value={value} onChange={(event) => onChange(event.target.value)} />
        </label>
      </div>
    </div>
  );
}

/** One of a few: as a tab list when it switches panels, as pressed buttons when it sets a value. */
export function Segments<T extends string | number>({ label, value, options, onChange, tabs }: { label: string; value: T; options: { value: T; label: string; icon?: IconName; disabled?: boolean }[]; onChange: (value: T) => void; tabs?: string }) {
  return (
    <div className="tabs" role={tabs ? 'tablist' : 'group'} aria-label={label} onKeyDown={(event) => {
      if (!tabs || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      const at = options.findIndex((o) => o.value === value);
      const next = options[(at + (event.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length];
      onChange(next.value);
      (event.currentTarget.children[options.indexOf(next)] as HTMLElement).focus();
    }}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button key={String(option.value)} type="button" disabled={option.disabled} aria-label={option.icon ? option.label : undefined} onClick={() => onChange(option.value)} {...(tabs ? { role: 'tab', 'aria-selected': on, 'aria-controls': tabs, tabIndex: on ? 0 : -1 } : { 'aria-pressed': on })}>
            {option.icon ? <Icon name={option.icon} /> : option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Dialog({ title, close, open, onClose, sheet, width, children }: { title: string; close: string; open: boolean; onClose: () => void; sheet?: boolean; width?: number; children: ReactNode }) {
  const node = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = node.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('h2')?.focus();
    }
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={node} className={`dlg${sheet ? ' sheet' : ''}`} aria-labelledby={id} style={width ? ({ '--w': `${width}px` } as React.CSSProperties) : undefined} onClose={onClose} onKeyDown={(event) => event.stopPropagation()} onPointerDown={(event) => event.target === node.current && onClose()}>
      <div className="dlg-h">
        <h2 id={id} tabIndex={-1}>{title}</h2>
        <IconButton icon="close" label={close} size={36} onClick={onClose} />
      </div>
      <div className="dlg-b">{children}</div>
    </dialog>
  );
}

export type Note = { text: string; action?: { label: string; run: () => void } } | null;

export function useToast(): [Note, (note: Note) => void] {
  const [note, setNote] = useState<Note>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((next: Note) => {
    clearTimeout(timer.current);
    setNote(next);
    if (next) timer.current = setTimeout(() => setNote(null), 6000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [note, show];
}

export function Toast({ note, close, onClose }: { note: Note; close: string; onClose: () => void }) {
  return (
    <div role="status" aria-live="polite">
      {note && (
        <div className="toast">
          <span style={{ flex: 1, padding: '4px 0' }}>{note.text}</span>
          {note.action && <Button size={32} onClick={() => (note.action!.run(), onClose())}>{note.action.label}</Button>}
          <IconButton icon="close" label={close} onClick={onClose} />
        </div>
      )}
    </div>
  );
}

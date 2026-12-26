/* Undo and redo over immutable project snapshots.
   push: Changes with the same tag in quick succession (a drag, a slider) become one undo step. */
export type History<T> = { past: T[]; present: T; future: T[]; tag: string; at: number };

const LIMIT = 100;
const MERGE_MS = 900;

export function start<T>(present: T): History<T> {
  return { past: [], present, future: [], tag: '', at: 0 };
}

export function push<T>(history: History<T>, next: T, tag = '', now = Date.now()): History<T> {
  if (next === history.present) return history;
  const merge = tag !== '' && tag === history.tag && now - history.at < MERGE_MS && history.past.length > 0;
  return {
    past: merge ? history.past : [...history.past, history.present].slice(-LIMIT),
    present: next,
    future: [],
    tag,
    at: now,
  };
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future], tag: '', at: 0 };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future, tag: '', at: 0 };
}

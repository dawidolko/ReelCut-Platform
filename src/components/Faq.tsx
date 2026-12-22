/* Questions as native disclosure widgets, so they work without JavaScript. */
export function Faq({ items }: { items: [string, string][] }) {
  return (
    <div className="divide-y divide-edge border-y border-edge">
      {items.map(([question, answer]) => (
        <details key={question} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-display text-lg font-bold text-text [&::-webkit-details-marker]:hidden">
            {question}
            <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-lamp transition-transform group-open:rotate-45" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <path d="M8 1v14M1 8h14" />
            </svg>
          </summary>
          <p className="max-w-2xl pb-4 text-text-3">{answer}</p>
        </details>
      ))}
    </div>
  );
}

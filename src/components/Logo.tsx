/* The mark: one film frame with a grease-pencil cut through it. */
export function Logo({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#ffb224" />
      <rect x="6" y="7" width="20" height="18" rx="2" fill="#1b1207" />
      <rect x="11" y="11" width="10" height="10" fill="#ffb224" />
      <path d="M23 3 9 29" stroke="#ff5a36" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

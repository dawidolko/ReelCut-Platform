/* The mark: a frame with a cut through it. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path d="M8 3h11.200L10.600 29H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z" fill="currentColor" />
      <path d="M22.800 3H24a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5h-9.800Z" fill="#ff5a4f" />
    </svg>
  );
}

export function Logo() {
  return (
    <>
      <LogoMark size={34} />
      <span className="wordmark">ReelCut</span>
    </>
  );
}

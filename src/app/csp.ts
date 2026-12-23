/*
 * Delivered as a meta tag because GitHub Pages cannot set response headers.
 * Inline scripts stay allowed since the static export inlines its hydration payload.
 * WebAssembly is allowed for the optional speech model, which runs in a worker from this site.
 */
export const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob:; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'";

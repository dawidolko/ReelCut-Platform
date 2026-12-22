# Changelog

## Unreleased

### Added
- Full screen editor at `/editor/` and `/pl/edytor/`, with a phone layout (preview, timeline, bottom sheet, thumb bar).
- Timeline thumbnails, waveform, trim handles, snapping and zoom.
- Silence removal with a preview, pan keyframes, timed caption layers with SRT and VTT, music with fades and beat snapping, transitions, per-piece speed.
- MP4 export through WebCodecs with a WebM fallback, GIF and PNG frame export, platform presets and a size limit.
- Undo and redo, shortcuts and help sheet, autosave in IndexedDB, a sample clip made in the browser.
- Eight guide pages in English and Polish, sitemap generated from the routes, share pictures per page.
- Unit tests, run in CI.

### Changed
- New identity: warm cutting room palette, self-hosted fonts, a hero that edits its own clip, new icons.
- Resolution now names the short edge, so 1080 vertical is 1080 by 1920.
- Next.js 16.5.3, which includes security fixes.

### Fixed
- Shortcuts keep working while a slider has focus.
- Screen recordings without a stored length can be opened.

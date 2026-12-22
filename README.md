<p align="center">
  <a href="https://reelcut.dawidolko.pl/"><img src="public/og/home-en.jpg" alt="ReelCut: edit video in your browser, nothing gets uploaded" width="100%"></a>
</p>

# ReelCut

> ✂️ **The footage never leaves the tab.** Trim, cut the pauses, crop to 9:16, caption and export without uploading anything.

**ReelCut** is a video editor that runs inside a browser tab. It is a static site: there is no backend, no account and no upload. Decoding, editing and encoding happen on your own device, and the project is saved in the browser.

[![Deploy](https://github.com/dawidolko/ReelCut-Platform/actions/workflows/deploy.yml/badge.svg)](https://github.com/dawidolko/ReelCut-Platform/actions/workflows/deploy.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![WCAG](https://img.shields.io/badge/WCAG%202.2-AA-16A34A?logo=accessibleicon&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

**[Live site](https://reelcut.dawidolko.pl/)** · **[Editor](https://reelcut.dawidolko.pl/editor/)** · [Screenshots](#️-screenshots) · [Getting started](#-getting-started)

---

## 🎯 Key Features

- **Timeline** with thumbnails, audio waveform, trim handles, snapping and zoom; split, reorder, duplicate, turn pieces off.
- **Silence removal** by loudness threshold, minimum pause and padding, with the parts to be removed shown before you cut.
- **Framing** in 9:16, 4:5, 1:1, 16:9 or the original shape, with drag, zoom and pan keyframes per piece.
- **Captions** as timed layers: SRT and VTT import and export, five animated styles, safe zone guides for TikTok, Reels and Shorts. They are typed or imported, not generated from speech.
- **Music** track with volume, fades, beat markers and snapping cuts to the beat.
- **Transitions**: cut, crossfade, dip to black, slide. Speed 0.25x to 4x per piece, with pitch kept in the export.
- **Export** to MP4 through WebCodecs (WebM through MediaRecorder where WebCodecs is missing), GIF up to 30 seconds, or a single PNG frame; platform presets and a size limit in MB; progress and cancel.
- **Undo and redo**, keyboard shortcuts with a help sheet, drag and drop, autosave in IndexedDB.
- **A sample clip** drawn and synthesised in the browser, so the editor can be tried without a file.
- **Guides** for eight jobs, in English and Polish, each opening the editor with that tool ready.
- **Installable** as an app, with light and dark themes and an accessibility panel.

---

## 🖼️ Screenshots

| Home | Home, light theme |
| --- | --- |
| ![The hero with a miniature editor cutting its own clip](docs/screenshots/home.webp) | ![The same page in the light theme](docs/screenshots/home-light.webp) |

| Editor: silence marked before cutting | A guide page |
| --- | --- |
| ![The editor with a 9:16 preview and pauses marked red on the timeline](docs/screenshots/editor.webp) | ![The guide for adding subtitles with a live caption preview](docs/screenshots/guide.webp) |

<p align="center"><img src="docs/screenshots/editor-phone.webp" alt="The editor on a phone: preview, timeline and tool bar" width="300"></p>

---

## 🧩 Architecture

| Path | Responsibility |
| --- | --- |
| `src/lib` | Framework-free logic, unit tested: timeline, silence, captions, framing, audio mix, history, codec choice, and the drawn sample clip. |
| `src/editor` | The editor: session state and autosave, timeline, tool panels. |
| `src/editor/engine` | Media loading, the compositor, preview playback, MP4, WebM, GIF and frame writers, IndexedDB. |
| `src/components` | Landing and guide pages, header, footer and the live demos. |
| `src/content` | All page copy and the route table, English and Polish. |
| `src/app` | Routes, metadata, sitemap, fonts and styles. |

One compositor (`src/editor/engine/compose.ts`) draws the preview, the exported file, the GIF and saved frames, so what you see is what you get.

### How export works

1. The soundtrack is mixed from the decoded audio: cuts, speed, crossfades and music.
2. Each output frame is reached by seeking the source, drawn on a canvas and passed to `VideoEncoder`.
3. `mp4-muxer` (MIT, loaded only at export) writes the file: H.264 and AAC where the browser encodes them, otherwise VP9 or AV1 and Opus.
4. Without WebCodecs the canvas and the mix are recorded in real time with `MediaRecorder` as WebM.

GitHub Pages cannot set the headers that threaded ffmpeg.wasm needs, so ReelCut uses only what the browser already has.

### Limits

- Very large files are bounded by device memory; above 600 MB the audio is not decoded, so there is no waveform, silence detection or exported sound for that file.
- Export seeks frame by frame, so its speed depends on the device and on how the source was encoded.
- Brightness, contrast and saturation need canvas filters, which Safari lacks. Safari and Firefox have not been tested.
- `mp4-muxer` is no longer developed; its successor `mediabunny` is MPL-licensed.

---

## 🛠️ Technology Stack

| Technology | Role |
| --- | --- |
| **Next.js 16** | App Router with `output: 'export'`. |
| **React 19** and **TypeScript 5** | Components and strict types. |
| **Tailwind CSS 4** | Design tokens in `@theme`. |
| **WebCodecs**, **MediaRecorder**, **Web Audio**, **Canvas**, **IndexedDB** | Editing and export in the browser. |
| **mp4-muxer**, **gifenc** | MIT, loaded lazily. |
| Bricolage Grotesque, Instrument Sans, Martian Mono | Self-hosted, SIL OFL (`public/fonts/LICENSE.txt`). |

---

## 🚀 Getting Started

Node.js 22.18 or newer (the tests run TypeScript directly).

```bash
git clone https://github.com/dawidolko/ReelCut-Platform.git
cd ReelCut-Platform
npm install
npm run dev        # http://localhost:3000
npm run build      # static export into out/
npm run serve      # serve the export
npm test           # unit tests
npm run verify     # typecheck, lint, tests and build, as CI does
```

---

## 🎨 Design

An editor's bench under a tungsten lamp: umber black (`#16100c`), film-leader paper (`#f6eedf`), lamp amber (`#ffb224`) for anything that acts, grease-pencil red (`#ff6a48`) for cuts and copper green (`#79cdb8`) for sound. The picture itself is always judged on black.

---

## ♿ Accessibility

- Keyboard access to transport, timeline pieces, trim handles (arrow keys) and every tool.
- Animations have a pause button and hold still for `prefers-reduced-motion`.
- The floating accessibility panel is on every page; in the editor it opens from the help sheet.

---

## 📄 License

MIT © [Dawid Olko](https://dawidolko.pl)

---

## 👨‍💻 Author

**Dawid Olko** · Fullstack / AI Developer

[Portfolio](https://olkodawid.dawidolko.pl) · [CV](https://cv.dawidolko.pl) · [LinkedIn](https://www.linkedin.com/in/dawidolko/) · [GitHub](https://github.com/dawidolko)

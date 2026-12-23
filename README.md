<p align="center">
  <a href="https://reelcut.dawidolko.pl/"><img src="public/og/home-en.jpg" alt="ReelCut, an online video editor that keeps your files at home" width="100%"></a>
</p>

# ReelCut

> **The footage never leaves the tab.** A video editor with several tracks, captions, green screen, colour and sound tools that runs entirely in your browser.

**ReelCut** is a static site: no backend, no account, no upload. Decoding, editing and encoding happen on your own device, and projects are kept in the browser.

[![Deploy](https://github.com/dawidolko/ReelCut-Platform/actions/workflows/deploy.yml/badge.svg)](https://github.com/dawidolko/ReelCut-Platform/actions/workflows/deploy.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![WCAG](https://img.shields.io/badge/WCAG%202.2-AA-16A34A?logo=accessibleicon&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

**[Live site](https://reelcut.dawidolko.pl/)** · **[Editor](https://reelcut.dawidolko.pl/editor/)** · [Screenshots](#️-screenshots) · [Getting started](#-getting-started)

---

## 🎯 Key Features

- **Timeline** with video, overlay, text, voice and music tracks: drag between tracks, trim handles, snapping with a guide line, ripple delete, multi-selection, copy and paste, markers, mute, solo, lock and hide, zoom at the pointer and an overview strip. Thumbnails and waveforms on every clip.
- **Work on the picture**: select, move, scale and rotate video, pictures, text and stickers with handles, alignment guides and safe zones of TikTok, Reels and Shorts.
- **Keyframes** for position, size, rotation, opacity and volume, with easing.
- **Transitions**: dissolve, through black, slide, zoom and wipe, with a length handle on the timeline.
- **Text and captions**: eight styles with live previews, motion in and out, word by word effects, a caption list, SRT and WebVTT in and out, timed captions from pasted text. Captions are not generated from speech.
- **Colour**: exposure, contrast, warmth, three colour wheels, twelve looks with live thumbnails, and a chroma key with edge and spill controls. All in one WebGL shader.
- **Sound**: volume keyframes, fades, noise gate, music that steps back under speech, silence removal with a preview on the timeline, beat markers.
- **Speed** from 0.25x to 4x with a ramp and optional pitch preservation. **Automatic reframing** that follows movement, or a face where the browser can detect one.
- **Recording** of a voice over, the camera or the screen, straight onto the timeline.
- **Export** to MP4 (H.264, HEVC, AV1, VP9, whichever the browser can write), WebM, GIF, PNG, M4A or WAV, with platform presets, a size limit, an estimate, progress, cancel and a queue.
- **Projects** saved on the device by themselves, or as one `.reelcut` file. Undo history, J K L and a sheet of shortcuts.
- **On a phone**: a focused layout with a tool bar under the thumb and large handles.
- **Fourteen guides** in English and Polish, each opening the editor in the right state.

---

## 🖼️ Screenshots

![The editor with a travel film on five kinds of tracks](docs/screenshots/editor.webp)

| Green screen | Vertical frame with a safe zone |
| --- | --- |
| ![A toy boat keyed out of green and placed on the sea](docs/screenshots/greenscreen.webp) | ![A 9:16 frame with the TikTok safe zone](docs/screenshots/vertical.webp) |

| Home page | On a phone |
| --- | --- |
| ![The home page in the light theme](docs/screenshots/home.webp) | <img src="docs/screenshots/editor-phone.webp" alt="The phone layout of the editor" width="260"> |

--- | --- |
| ![The hero with a miniature editor cutting its own clip](docs/screenshots/home.webp) | ![The same page in the light theme](docs/screenshots/home-light.webp) |

| Editor: silence marked before cutting | A guide page |
| --- | --- |
| ![The editor with a 9:16 preview and pauses marked red on the timeline](docs/screenshots/editor.webp) | ![The guide for adding subtitles with a live caption preview](docs/screenshots/guide.webp) |

<p align="center"><img src="docs/screenshots/editor-phone.webp" alt="The editor on a phone: preview, timeline and tool bar" width="300"></p>

---

## 🧩 Architecture

| Path | Responsibility |
| --- | --- |
| `src/lib` | Framework-free logic with unit tests: the project model, timeline edits, keyframes and ramps, grading, sound curves, silence, captions, reframing, project files, text and sticker drawing. |
| `src/editor` | The editor: `session.ts` holds the project, history, clock and autosave outside React; around it the timeline, stage, panels, inspector and export window. |
| `src/editor/engine` | Media loading, the WebGL grader, the compositor, playback, the sound graph, file writers and IndexedDB. |
| `src/ui` | The one set of controls and icons used everywhere. |
| `src/components`, `src/content` | Site pages and all their texts, English and Polish. |
| `scripts` | The sample footage (shaders), product pictures and share cards (taken from the real editor), `llms.txt` and `docs/seo.md`. |

One compositor draws the preview, the exported file, the GIF and stills. One sound graph is scheduled on a live audio context for preview and on an offline one for export. What you see and hear is what you get.

### How export works

1. The sound graph is rendered offline: cuts, speed, gates, fades, ducking and music.
2. For each output frame the needed videos are moved to the exact time, corrected on the graphics card and drawn on a canvas.
3. `VideoEncoder` compresses the frames and `mp4-muxer` or `webm-muxer` writes the file. Both load only at export.
4. Without WebCodecs the picture is recorded in real time with `MediaRecorder`.

### Limits

- Sound of source files over 600 MB is not decoded, so it cannot be edited or exported.
- Export moves through the source frame by frame, so its speed depends on the device and on how the source was encoded.
- Speech recognition is not included; face detection exists in few browsers.
- Tested in Chromium. Safari and Firefox have not been tested for this version.

---

## 🛠️ Technology Stack

| Technology | Role |
| --- | --- |
| **Next.js 16** | App Router with `output: 'export'`. |
| **React 19** and **TypeScript 5** | Components and strict types. |
| **WebGL** | Colour correction and chroma key. |
| **WebCodecs**, **MediaRecorder**, **Web Audio**, **Canvas**, **IndexedDB** | Editing and export in the browser. |
| **mp4-muxer**, **webm-muxer**, **gifenc** | MIT, loaded at export. |
| Schibsted Grotesk | Self-hosted, SIL OFL (`public/fonts/LICENSE.txt`). |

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

A neutral graphite suite (`#1b1d21`, `#24272c`, `#2e3238`) in which colour belongs to the clips: teal for video, green for voice, coral for text, pink for pictures, blue for music. One action colour, coral `#ff5a4f`. One typeface. Light and dark themes for the site and the editor.

The sample footage, a sea, a ridge, a cup, a rainy window and a toy boat on green, is computed by the shaders in `scripts/sample`. The sound is synthesised in the browser.

---

## ♿ Accessibility

- Keyboard access to transport, clips, trim handles (arrow keys), picture handles and every tool.
- The loop on the home page has a pause button and does not start with `prefers-reduced-motion`.
- The accessibility panel floats on the site and opens from the menu in the editor.

---

## 📄 License

MIT © [Dawid Olko](https://dawidolko.pl)

---

## 👨‍💻 Author

**Dawid Olko** · Fullstack / AI Developer

[Portfolio](https://olkodawid.dawidolko.pl) · [CV](https://cv.dawidolko.pl) · [LinkedIn](https://www.linkedin.com/in/dawidolko/) · [GitHub](https://github.com/dawidolko)

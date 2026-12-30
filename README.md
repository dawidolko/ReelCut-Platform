<p align="center">
  <a href="https://reelcut.dawidolko.pl/"><img src="docs/screenshots/banner.webp" alt="ReelCut: the editor with the transcript, the picture and the timeline of the sample project" width="100%"></a>
</p>

# ReelCut

> **Choose a recording, get a finished clip.** A video editor that cuts by words, tidies speech, frames for a phone and captions, entirely in your browser.

**ReelCut** is a static site: no backend, no account, no upload. Decoding, editing and encoding happen on your own device, and projects are kept in the browser.

[![Deploy](https://github.com/dawidolko/ReelCut-Platform/actions/workflows/deploy.yml/badge.svg)](https://github.com/dawidolko/ReelCut-Platform/actions/workflows/deploy.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![WCAG](https://img.shields.io/badge/WCAG%202.2-AA-16A34A?logo=accessibleicon&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

**[Live site](https://reelcut.dawidolko.pl/)** · **[Editor](https://reelcut.dawidolko.pl/editor/)** · [Screenshots](#screenshots) · [Getting started](#getting-started)

## Features

- **Edit by text**: delete words in the transcript and the picture and sound go with them; search, correct, bring back, name speakers. Hesitations, repeats, empty phrases and pauses are marked in Polish and English. The words come from pasted text, SRT or VTT. A speech model on the device is [prepared but not installed](docs/models.md).
- **Make a clip** in one press: tidies the speech, reduces noise, levels to -14 LUFS, follows the action in a vertical frame and adds captions. Every step can be undone.
- **Check a recording**: add your own file and see its loudness, noise, distortion, light, colour cast and resolution. Split it into scenes or into parts with speech, listen to each part, cut out what you do not need, and mend sound and picture in one press.
- **Clips from a long recording**: whole statements that stand on their own, each with the reasons it was picked, exported together.
- **Timeline** with video, overlay, text, voice and music tracks: drag between tracks, trim handles, snapping with a guide line, ripple delete, multi-selection, copy and paste, markers, mute, solo, lock and hide, zoom at the pointer and an overview strip. Thumbnails and waveforms on every clip.
- **Work on the picture**: select, move, scale and rotate video, pictures, text and stickers with handles, alignment guides and safe zones of TikTok, Reels and Shorts.
- **Keyframes** for position, size, rotation, opacity and volume, with easing.
- **Transitions**: dissolve, through black, slide, zoom and wipe, with a length handle on the timeline. Transitions and looks change the clip under the playhead, so nothing has to be selected first.
- **Captions**: eighteen styles that light up word by word, own accent colour, a caption list, SRT and WebVTT in and out, five typefaces with Polish letters.
- **Colour**: exposure, contrast, warmth, vibrance, hue, three colour wheels, one press that corrects light and colours, sharpness, glow and grain, twenty-one looks with live thumbnails, and a chroma key with edge and spill controls. All in one WebGL shader.
- **Voice**: ten ready sounds (podcast, clear, warm, narrator, old radio, telephone, hall, echo, deeper, higher), or tones, evenness, softer s, room, echo and pitch by hand.
- **Sound**: noise reduction, noise gate, levelling, volume keyframes, fades, music that steps back under speech, silence removal with a preview on the timeline, pictures cut on the beat.
- **Speed** from 0.25x to 4x with a ramp and optional pitch preservation. **Automatic reframing** that follows movement, or a face where the browser can detect one.
- **Recording** of a voice over, the camera or the screen, straight onto the timeline.
- **Export** to MP4 (H.264, HEVC, AV1, VP9, whichever the browser can write), WebM, GIF, PNG, M4A or WAV, with platform presets, a size limit, an estimate, progress, cancel and a queue.
- **Projects** saved on the device by themselves, or as one `.reelcut` file. Undo history, J K L and a sheet of shortcuts.
- **On a phone**: the picture stays in view while you work in the lower half, a grip sets how tall that half is, two fingers zoom the timeline, and the editor can fill the whole screen.
- **Seventeen guides** in English and Polish, each opening the editor in the right state, and a page that checks what your browser can do.

## Screenshots

[![A sample recording tidied into a vertical clip with captions](docs/screenshots/way.gif)](https://reelcut.dawidolko.pl/)

*From a recording to a vertical clip, filmed in the real editor.*

![The editor with a film on several tracks](docs/screenshots/editor.webp)

| Edit by text | Clips from a long recording |
| --- | --- |
| ![Selected words in the transcript next to the picture](docs/screenshots/words.webp) | ![Suggested clips with their reasons](docs/screenshots/clips.webp) |

| Checking a recording | Working on a phone |
| --- | --- |
| ![The report about a recording with the corrected picture](docs/screenshots/check.webp) | <img src="docs/screenshots/check-phone.webp" alt="Editing a clip on a phone with the picture in view" width="260"> |

| Green screen | Vertical frame with a safe zone |
| --- | --- |
| ![A presenter keyed out of green and placed on a plain yellow ground](docs/screenshots/greenscreen.webp) | ![A 9:16 frame with the TikTok safe zone](docs/screenshots/vertical.webp) |

| Home page with a film to cut | On a phone |
| --- | --- |
| ![The home page in the light theme](docs/screenshots/home.webp) | <img src="docs/screenshots/editor-phone.webp" alt="The phone layout of the editor" width="260"> |

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/lib` | Framework-free logic with unit tests: the project model, timeline edits, keyframes and ramps, grading, sound curves, transcripts and cuts by words, noise reduction, loudness, suggested clips, silence, captions, reframing, project files, text and sticker drawing. |
| `src/editor` | The editor: `session.ts` holds the project, history, clock and autosave outside React; around it the timeline, stage, panels, inspector and export window. |
| `src/editor/engine` | Media loading, the WebGL grader, the compositor, playback, the sound graph, file writers and IndexedDB. |
| `src/ui` | The one set of controls and icons used everywhere. |
| `src/components`, `src/content` | Site pages and all their texts, English and Polish. |
| `public/models` | The description of optional model files, empty for now. See [docs/models.md](docs/models.md). |
| `scripts` | Product pictures, the frames and the film of the home page and share cards (taken from the real editor), a walk through the main features in a headless browser (`check.mjs`), `llms.txt` and `docs/seo.md`. |

One compositor draws the preview, the exported file, the GIF and stills. One sound graph is scheduled on a live audio context for preview and on an offline one for export. What you see and hear is what you get.

### How export works

1. The sound graph is rendered offline: cuts, speed, gates, fades, ducking and music.
2. For each output frame the needed videos are moved to the exact time, corrected on the graphics card and drawn on a canvas.
3. `VideoEncoder` compresses the frames and `mp4-muxer` or `webm-muxer` writes the file. Both load only at export.
4. Without WebCodecs the picture is recorded in real time with `MediaRecorder`.

### Limits

- Sound of source files over 600 MB is not decoded, so it cannot be edited or exported.
- Export moves through the source frame by frame, so its speed depends on the device and on how the source was encoded.
- Speech is not recognised and a person is not cut out until model files are installed; face detection exists in few browsers.
- Tested in Chromium. Safari and Firefox have not been tested for this version.

## Technology Stack

| Technology | Role |
| --- | --- |
| **Next.js 16** | App Router with `output: 'export'`. |
| **React 19** and **TypeScript 5** | Components and strict types. |
| **WebGL** | Colour correction and chroma key. |
| **WebCodecs**, **MediaRecorder**, **Web Audio**, **Canvas**, **IndexedDB** | Editing and export in the browser. |
| **mp4-muxer**, **webm-muxer**, **gifenc** | MIT, loaded at export. |
| Schibsted Grotesk, Mona Sans (wide cut) | Self-hosted, SIL OFL (`public/fonts/LICENSE.txt`). |

## Getting Started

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

## Design

A neutral graphite suite (`#141518`, `#1d1f23`, `#2b2e34`) with quiet clips, so that colour belongs to the pictures. One action colour, coral `#ff5a4f`. The slanted cut of the logo divides the first screen of every page into a light and a black field. Schibsted Grotesk for text, the wide cut of Mona Sans for headings. Light and dark themes for the site and the editor.

The home page starts with the film itself. Its words stand next to it, and a click on a word cuts it out of the picture and the sound.

## Sample recordings

There are three sample projects: a rocket launch, a film trailer and a green screen. The launch and the green screen are made of recordings in the public domain, and what the commentator says is transcribed word by word. The trailer is cut from an open film that asks for one thing, the names of its makers. Films are 1920 pixels wide. Full credits with the changes made are on the page [Sources](https://reelcut.dawidolko.pl/credits/) and in `src/content/credits.ts`.

| Files in `public/sample` | Recording | Made by |
| --- | --- | --- |
| `count` | The launch of Artemis II on 1 April 2026: [live coverage](https://images.nasa.gov/details/KSC-20260401-VP-JCR01-0001-Artemis_II_Live_Launch_Coverage_1080p-Part1of2-M19183) with the voice of the commentator, and [highlights](https://images.nasa.gov/details/KSC-20260401-VP-MWC01-001-ARTEMISII-LAUNCH-HIGHLIGHTS-1080) for the picture of the last seconds | NASA, Kennedy Space Center, public domain |
| `crew` | [The crew walks out to the launch](https://images.nasa.gov/details/KSC-20260401-MH-AJN01-0001-Artemis_II_Launch_ISO_C7_Exit_Walkout_4K) | NASA, Kennedy Space Center, public domain |
| `pad` | [The rocket on the pad at sunset](https://images.nasa.gov/details/SLS_KSC_01282026_ART%20II%20at%20Pad%20sunset%20anamorphic) | NASA, public domain |
| `climb` | [The launch seen from a drone](https://images.nasa.gov/details/KSC-20260401-MH-JMB01-0001-Artemis_II_Launch_UAS_4K-M19183) | NASA, Kennedy Space Center, public domain |
| `moon` | [Earth sets behind the Moon](https://images.nasa.gov/details/art002m1200962241_Goodnight-Earth), filmed from Orion | NASA, public domain |
| `presenter` | [A presenter in front of a green screen](https://commons.wikimedia.org/wiki/File:All_of_this_filming_of_Anna_is_just_for_a_few_seconds_in_an_upcoming_video!.webm) | VOA Learning English, public domain |
| `music` | [Erik Satie, Gymnopédie No. 1](https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg) | Robin Alciatore, Musopen, public domain |
| `engines`, `launch`, `eye`, `lab`, `dome`, `canal`, `arm`, `tower`, `hall` | [Tears of Steel](https://mango.blender.org/), nine shots without their sound | (CC) Blender Foundation, mango.blender.org, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `score` | [A Mission](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100343), 26 seconds | Kevin MacLeod (incompetech.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

`ground` is a plain yellow picture made for the sample. The presenter is never shown in front of a real place, because she was not there.

NASA, Voice of America, Musopen, the Blender Foundation and Kevin MacLeod have no part in this project, and nobody in the recordings endorses it.

## Accessibility

- Keyboard access to transport, clips, trim handles (arrow keys), picture handles and every tool.
- The film on the home page starts without sound, has a pause button and does not start with `prefers-reduced-motion`.
- The accessibility panel floats on the site and opens from the menu in the editor.

## Support

If ReelCut was useful to you, you can support further work through [GitHub Sponsors](https://github.com/sponsors/dawidolko) or [Buy Coffee](https://buycoffee.to/dawidolko).

## License

[MIT](LICENSE) © [Dawid Olko](https://dawidolko.pl).

## Author

**Dawid Olko**, Fullstack / AI Developer

[Website](https://dawidolko.pl) · [Portfolio](https://olkodawid.dawidolko.pl) · [CV](https://cv.dawidolko.pl) · [LinkedIn](https://www.linkedin.com/in/dawidolko/) · [GitHub](https://github.com/dawidolko)

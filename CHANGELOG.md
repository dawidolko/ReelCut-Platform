# Changelog

## 2.6.0 - 2026-12-31

### Added
- Looks and transitions work without selecting a clip first: they change the clip under the playhead, and the panel says which one that is.
- A caption style can be chosen before there are captions. The captions are then made in that style.
- Transcript, highlights and silence no longer end in "add a recording first". They offer to choose a recording, to record a voice, or to open the rocket launch with its commentator.

### Changed
- A sample project shows its picture at once: a still stands in until the shot has arrived, on the timeline as well, and the shot under the playhead is loaded before the others.
- The timeline opens where the playhead stands and follows it when it jumps, which on a phone used to leave it out of sight.
- Writing in a text that is not on the picture moves the playhead to it.

### Fixed
- Stickers were cut in half in their panel.

## 2.5.1 - 2026-12-30

### Fixed
- The white frame of a clip that is larger than the picture, or turned, was drawn over the whole editor. The frame and its handles now stay inside the picture and can always be reached.
- The text of the second button on the home page was invisible under the pointer.

## 2.5.0 - 2026-12-30

### Added
- Checking a recording. After a file is added, the editor offers to measure it: loudness, background noise, distorted peaks, light, colour cast and resolution, each with a plain verdict.
- Splitting a recording into scenes or into parts with speech. Every part can be played and unticked, and what is not needed is cut out in one go.
- One press that mends what the check has found: noise, evenness of the voice, -14 LUFS, and the light and colours of every scene separately.
- Ten ready sounds of a voice, from podcast to telephone, and the values behind them: tones, evenness, softer s, room, echo and pitch. The preview and the file sound the same.
- Ten more looks, automatic correction of a clip, vibrance, hue, sharpness, glow and grain. Colours and sound of one part can be given to the whole recording.
- The editor can fill the whole screen, from the menu.

### Changed
- On a phone panels and the settings of a clip open in the lower half, so the picture is always in view. A grip sets the height of that half, and two fingers zoom the timeline.

## 2.4.1 - 2026-12-26

New pictures for shared links.

- The pictures of shared links keep the title and the editor and stand above a band with the logo, the name and the address.

## 2.4.0 - 2026-12-25

### Added
- A tutorial inside the editor: seven steps on a real project, with a light on the control a step is about. A step is ticked when it has really been done. It opens from the empty editor, the menu, the home page and `?tour=1`, and is offered once on a first visit.
- A third sample project: a presenter filmed in front of a green cloth, on a plain ground.

### Changed
- The first sample is the launch of Artemis II, with the live voice of the commentator, the crew, the rocket, the flight seen from a drone and Earth setting behind the Moon. All of it is 1920 by 1080. The interview about the telescope is gone. Projects saved with it open with the new recordings in their place.
- The shots of the film trailer are 1920 pixels wide instead of 1280, and samples export in 1080p.
- The empty editor offers the tutorial first, then the three samples side by side.
- All pictures of the editor, share cards, the trailer and the film of three presses were taken again.

## 2.3.0 - 2026-12-24

### Added
- A second sample project: a film trailer. Nine shots of the open film Tears of Steel by the Blender Foundation (CC BY 3.0), cut on the beat to an orchestra by Kevin MacLeod (CC BY 4.0), with a title. It opens from the home page, the empty editor and the menu, and its shots and music can be added to any project.
- The home page shows the finished trailer, saved by the editor itself, and lets it be heard.

### Changed
- Guides about the picture (trim, merge, speed, crop, rotate, compress, GIF) are shown and tried on the trailer. Guides about speech and sound stay with the interview.
- The page with the sources names the makers of the film and of the music, links to their licences and says what was changed.

## 2.2.0 - 2026-12-24

### Changed
- The site takes the slanted cut of the logo as its sign: the first screen of every page is cut into a light and a black field, headings are set in a wide, heavy typeface, and light sections alternate with black ones.
- Functions on the home page stand in a mosaic of large frames of the sample film, each with its name on it and a link to its guide. Below it is an index of all seventeen tools, and the page ends with a photograph, a clear button and a black footer.
- The navigation has a black strip on top with facts, language and theme, a link to the browsers page and one strong button.
- The editor reads as a desktop program: neutral graphite panels with clear edges, one row for a name, a slider and its value, a mark at the default value, the kind and length of the selected clip in the inspector, separators between groups of tools, and labels of at least 12 px.
- The timeline has a finer ruler, faint lines through the tracks, the switch for picture or sound always in view, and clip names that stay readable when a long clip is scrolled.
- The empty editor shows where to drop files and offers the sample project with its picture.
- On a phone the timeline of a wide film gets more room.
- All pictures of the editor, share cards, the banner and the film of three presses were taken again.

### Fixed
- The playhead no longer slides over the track names when the timeline is scrolled.
- On a phone the window for editing a clip is no longer wider than the screen when a clip is selected.
- The menu of the editor shows all its entries at once.
- The text of the page for a missing address is no longer cut off on a phone.

## 2.1.0 - 2026-12-24

### Changed
- The sample project is a real recording: an interview about the Webb telescope, shots of the telescope, a presenter from a real green screen on a plain yellow ground, and a piano. The footage computed by shaders and the synthesised voice are gone. Projects saved with the old sample open with the new recordings in their place.
- The home page starts with the film, large, and its words. A click on a word cuts it out of the picture and the sound, another click brings it back. It plays without sound until somebody asks for it.
- Functions on the home page are shown with frames of the film instead of small pictures of the whole editor. All pictures, share cards and the film of three presses were taken again. Share cards and the banner show the stars and the telescope, never a face.
- The sample opens on a frame where the speaker looks at the viewer, and still plays from its first word.
- The timeline is quieter: clips are grey and blue-grey with readable names, red is left for what is acted on.

### Added
- A page with the sources, authors and terms of every recording, in both languages.

### Fixed
- An arrow key on the time slider no longer jumps back to the old time when the film is paused.
- The word "like" is marked as an empty phrase only between commas, not in "a place like this".
- A keyed person keeps no yellow rim in the hair.

## 2.0.0 - 2026-12-24

### Added
- Transcript panel: cut, correct, search and bring back words, marks for hesitations, repeats, empty phrases and pauses, speakers, SRT and VTT.
- Make a clip: one press tidies, levels, reframes and captions a recording. The home page hands a chosen file straight to it.
- Clips suggested from a long recording, with reasons, exported together.
- Eighteen caption styles, four more typefaces, noise reduction, levelling to -14 LUFS, pictures cut on the beat, layouts, a frame that follows a chosen spot.
- An interface for optional speech and person models (`docs/models.md`). No model files are included.
- The live editor on the home page, a page about browsers with a check, three guides: edit by text, clips from a long video, noise. `scripts/check.mjs`.
- A new editor with video, overlay, text, voice and music tracks, work on the picture with handles, keyframes, five transitions, speed ramps, colour wheels, looks, chroma key, stickers, noise gate, ducking, beat markers, voice, camera and screen recording, automatic reframing.
- Export queue with H.264, HEVC, AV1 and VP9, WebM, M4A and WAV, presets and a size estimate.
- Several projects with thumbnails and project files. Projects from the first version open on tracks.
- Sample footage computed by shaders and sample sound made in the browser.
- Six new job pages in both languages: green screen, rotate, music, mute, extract audio, screen recorder. `docs/seo.md`.
- One set of controls in `src/ui`, a tools menu with pictures, a full-height menu on phones.

### Changed
- New look: neutral graphite and white, coral for actions, Schibsted Grotesk, a new mark. Tailwind was removed.
- The eight older job pages are rewritten with tables and pictures of the real editor. No address changed.
- The site follows the theme of the system until somebody chooses one.

### Fixed
- The preview keeps the last frame while seeking instead of flashing black.
- Playback no longer jumps to the start after a seek.
- An imported project file is checked and can never overwrite stored projects.
- Colour correction works without canvas filters, which Safari lacks.

## Before the redesign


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

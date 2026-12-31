# ReelCut: TODO

Work list for any coding agent or person. Read `AGENTS.md`, the README, [optional model files](../docs/models.md) and the [search plan](../docs/seo.md) first. Tick a task only after `npm run verify` passes.

## State (2026-12-31)

Version 2.6.0, live at https://reelcut.dawidolko.pl. The editor works in the browser without an upload. Two features, writing down speech and cutting out a person, wait for model files and say so on the screen.

Progress: 62% (5 of 8 tasks of this list are done, each counts as one).

## Who can take what

| Who | Open tasks | Start with |
| --- | --- | --- |
| An agent alone | 0 | nothing |
| An agent, then a person reads it | 1 | Model files for speech and for a person. |
| Any person | 2 | Real recordings in both languages.<br>Safari and Firefox. |
| The owner | 0 | nothing |
| The lawyer | 0 | nothing |

## Open

- [ ] **Model files for speech and for a person.** `public/models/manifest.json` lists none. Choose weights with a free licence, check that the host takes files of that size, add the licences and change the texts named in `docs/models.md`. Who: agent; review by a person.
- [ ] **Real recordings in both languages.** The two features were checked with stand-ins only, never with real weights. After the files are in place. Who: person.
- [ ] **Safari and Firefox.** The README says that this version was tested in Chromium only. Walk through cutting, subtitles and export, and write the result on the page about browsers. Who: person.

## Done

- [x] Cutting by words from a transcript, tidying of speech, subtitles with word by word styles.
- [x] Frame for a phone, colour correction, chroma key, music with ducking.
- [x] Recording of the screen and the camera.
- [x] Export to MP4 and WebM on the device through WebCodecs, with a fallback to MediaRecorder.
- [x] Pages for the common jobs in Polish and English, with tests of titles and descriptions.

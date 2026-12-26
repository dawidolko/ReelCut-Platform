/* Writes public/llms.txt and docs/seo.md from the page texts, so neither can drift from the site. Usage: node scripts/seo-files.mjs
   PHRASES: Phrases are grouped by what the person wants, from our own knowledge of the field. No search
   volumes were measured. */
import { writeFileSync } from 'node:fs';
import { JOBS } from '../src/content/jobs.ts';
import { browsersPath, creditsPath, editorPath, home, JOB_IDS, jobPath, SITE } from '../src/content/routes.ts';
import { CREDITS } from '../src/content/credits.ts';
import { SITE_COPY } from '../src/content/site.ts';

const list = (locale) => JOB_IDS.map((id) => `- [${JOBS[locale][id].h1}](${SITE}${jobPath(locale, id)}): ${JOBS[locale][id].lead}`).join('\n');
writeFileSync('public/llms.txt', `# ReelCut

> A free video editor that runs entirely in the browser: cutting by deleting words of a transcript, tidying of pauses and hesitations, captions in eighteen styles, vertical framing, clips from a long recording, noise reduction, green screen, colour, music with ducking, screen recording, and export to MP4, WebM, GIF, PNG, M4A or WAV. Files are never uploaded; the site has no backend and no account.

Limits worth knowing: the words of a transcript are pasted or imported from SRT and VTT. The editor has a place for a speech model that runs on the device, but the model files are not published on this site, so speech is not recognised here. Which video codecs can be saved depends on the browser. Sound of source files over 600 MB cannot be edited. A GIF is limited to 30 seconds.

## Editor

- [Online video editor](${SITE}${editorPath('en')})
- [Edytor wideo online](${SITE}${editorPath('pl')})

## Pages in English

- [Home](${SITE}${home('en')}): ${SITE_COPY.en.meta.description}
${list('en')}
- [${SITE_COPY.en.browsers.h1}](${SITE}${browsersPath('en')}): ${SITE_COPY.en.browsers.lead}
- [${CREDITS.en.h1}](${SITE}${creditsPath('en')}): ${CREDITS.en.lead}

## Strony po polsku

- [Strona główna](${SITE}${home('pl')}): ${SITE_COPY.pl.meta.description}
${list('pl')}
- [${SITE_COPY.pl.browsers.h1}](${SITE}${browsersPath('pl')}): ${SITE_COPY.pl.browsers.lead}
- [${CREDITS.pl.h1}](${SITE}${creditsPath('pl')}): ${CREDITS.pl.lead}

## Source

- [Code on GitHub, MIT licence](https://github.com/dawidolko/ReelCut-Platform)
`);

const PHRASES = {
  home: ['video editor online no upload, free online video editor, edit video in browser', 'montaż filmów online, edytor wideo online, darmowy program do montażu bez instalacji'],
  words: ['edit video by text, edit video by deleting words, transcript video editor', 'montaż filmu przez tekst, edycja wideo przez usuwanie słów, montaż z transkrypcji'],
  clips: ['make shorts from a long video, podcast clips, cut podcast into shorts', 'shorty z długiego filmu, klipy z podcastu, rolki z nagrania'],
  noise: ['remove background noise from video, clean audio online, reduce hiss in video', 'usunąć szum z nagrania, odszumianie wideo online, szum mikrofonu w filmie'],
  browsers: ['video editor for Safari, video editor for Firefox, WebCodecs support', 'edytor wideo w Safari, montaż filmów w Firefoxie, edytor wideo na telefon'],
  trim: ['trim video online, cut video, video cutter', 'przyciąć film, przycinanie filmów online, wyciąć fragment filmu'],
  merge: ['merge videos, join video clips, combine videos online', 'połączyć filmy, łączenie filmów online, scalić pliki mp4'],
  silence: ['remove silence from video, cut pauses automatically, jump cut tool', 'usunąć ciszę z nagrania, wycinanie pauz z filmu'],
  speed: ['speed up video, slow motion video online, change video speed', 'przyspieszyć film, zwolnione tempo online, zmiana prędkości filmu'],
  crop: ['crop video to 9:16, vertical video converter, resize video for TikTok', 'film na 9:16, przerobić film na pion, kadrowanie wideo'],
  subtitles: ['add subtitles to video, burn srt into video, add captions online', 'dodać napisy do filmu, wtopić napisy srt, napisy do filmu online'],
  greenscreen: ['green screen video online, chroma key editor, remove green background', 'usunąć zielone tło z filmu, green screen online, kluczowanie koloru'],
  rotate: ['rotate video, flip video, fix sideways video', 'obrócić film, film nagrany bokiem, odbicie lustrzane wideo'],
  music: ['add music to video, background music for video, add audio to video', 'dodać muzykę do filmu, podkład muzyczny pod film'],
  mute: ['mute video, remove sound from video, remove audio from mp4', 'wyciszyć film, usunąć dźwięk z filmu'],
  audio: ['extract audio from video, video to audio, save sound from mp4', 'wyodrębnić dźwięk z filmu, wideo na audio, wyciągnąć dźwięk z mp4'],
  compress: ['compress video, reduce video size, video under 16 MB', 'zmniejszyć rozmiar filmu, kompresja wideo, film na WhatsApp'],
  gif: ['video to gif, make a gif from video, mp4 to gif', 'wideo na GIF, zrobić gif z filmu, mp4 na gif'],
  record: ['screen recorder online, record screen in browser, record screen no install', 'nagrywanie ekranu online, nagrać ekran w przeglądarce'],
};
const row = (id, i) => {
  const locale = i ? 'pl' : 'en';
  const { title, description } = id === 'home' ? SITE_COPY[locale].meta : id === 'browsers' ? SITE_COPY[locale].browsers.meta : JOBS[locale][id];
  const path = id === 'home' ? home(locale) : id === 'browsers' ? browsersPath(locale) : jobPath(locale, id);
  return `| ${PHRASES[id][i]} | \`${path}\` | ${title.replace('|', '\\|')} | ${description} |`;
};
const table = (i) => `| Phrases | Page | Title | Description |\n| --- | --- | --- | --- |\n${['home', ...JOB_IDS, 'browsers'].map((id) => row(id, i)).join('\n')}`;
writeFileSync('docs/seo.md', `# Search: phrases and pages

Generated by \`node scripts/seo-files.mjs\` from the page texts. The phrases come from knowledge of the field and from the brief of the owner; search volumes were not measured.

## Intent

- **Do one thing now** ("trim video online"): a job page with the action button first, a real picture of that state of the editor and the steps right below.
- **Find a tool** ("online video editor no upload"): the home page. The editor address answers the same intent for people who already know the name.
- **Turn a long talk into something short** ("clips from a podcast", "edit video by text"): the pages about words and clips, which the home page leads to first.
- **Solve a problem** ("video plays sideways", "film larger than 16 MB"): the sections, tables and questions of the job pages.

One phrase group belongs to one page, so pages do not compete with each other. Every page is linked from the tools menu, the home page, the footer and at least one related page.

## English

${table(0)}

## Polish

${table(1)}

## Technical rules

- Titles under 60 and descriptions under 155 characters, checked by \`tests/content.test.ts\`.
- One h1, canonical, \`en\`, \`pl\` and \`x-default\` pairs, a share picture per page and language.
- Structured data: SoftwareApplication, WebSite and FAQPage on the home page; WebPage, BreadcrumbList, HowTo and FAQPage on job pages, all repeating visible text.
- No address changed in this version, so no redirects are needed.
- The code of the editor belongs to \`/editor/\` and \`/pl/edytor/\`. The home page shows a frame of the film first and loads the working film after the page has settled, on phones only when it is tapped. No other page loads it.
`);

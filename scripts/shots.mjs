/*
 * Takes every product picture of the site from the real editor: job pages, menu, phone, share cards, the frames, the trailer and the film of the home page, and the README.
 * Usage: npm run build, serve out/ on BASE, then
 * PLAYWRIGHT=/path/to/playwright-core/index.mjs CHROME=/path/to/chrome BASE=http://localhost:3000 node scripts/shots.mjs [jobs|phone|frames|trailer|loop|home|og|readme] [job]
 * The share cards of `og` land in the temporary folder reelcut-shots/share. public/og holds them with the band of all projects at the bottom:
 * standard/share in github.com/dawidolko/dawidolko adds it to each card.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CAPTION_STYLE_IDS } from '../src/lib/caption-styles.ts';
import { JOBS } from '../src/content/jobs.ts';
import { FILM_JOBS, JOB_IDS } from '../src/content/routes.ts';
import { SITE_COPY } from '../src/content/site.ts';

const { chromium } = await import(process.env.PLAYWRIGHT);
const BASE = process.env.BASE ?? 'http://localhost:3000';
const what = process.argv[2];
const only = process.argv[3];
const work = join(tmpdir(), 'reelcut-shots');
const WIDE = [['wide-latin', 'U+0000-00FF'], ['wide-latin-ext', 'U+0100-02BA']].map(([file, range]) => `@font-face{font-family:W;font-weight:700 900;src:url(${BASE}/fonts/${file}.woff2);unicode-range:${range}}`).join('');
const CARDS = join(work, 'share');
mkdirSync(CARDS, { recursive: true });
mkdirSync('public/shots', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const lab = await browser.newPage();
/** Crops, scales and writes a WebP with the browser's own encoder. */
async function webp(input, name, { crop, width, quality = 0.8 } = {}) {
  const data = await lab.evaluate(async ([source, area, wanted, q]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const [x, y, w, h] = area ?? [0, 0, image.width, image.height];
    const canvas = Object.assign(document.createElement('canvas'), { width: wanted ?? w, height: Math.round(((wanted ?? w) * h) / w) });
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', q).split(',')[1];
  }, [readFileSync(input).toString('base64'), crop, width, quality]);
  writeFileSync(`public/shots/${name}.webp`, Buffer.from(data, 'base64'));
}

async function editor(locale, query, { width = 1200, height = 750, scale = 1.5, touch = false, film = false, green = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  await context.addInitScript(() => (localStorage.setItem('reelcut:theme', 'dark'), localStorage.setItem('reelcut:tour', '1')));
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale === 'pl' ? 'pl/edytor' : 'editor'}/?sample=${film ? 'film' : green ? 'green' : 1}${query ? `&${query}` : ''}`);
  await page.waitForFunction((least) => document.querySelectorAll('[data-clip] canvas').length >= least && !document.querySelector('.busy'), green ? 2 : 8, { timeout: 60000 });
  return page;
}
const seek = async (page, seconds) => {
  const area = await page.locator('.clip.k-music').evaluate((node) => ({ x: node.getBoundingClientRect().x, y: document.querySelector('.tl-ruler').getBoundingClientRect().y }));
  const px = await page.evaluate(() => {
    const [minutes, whole] = document.querySelector('.clock span').textContent.split(':').map(Number);
    return document.querySelector('.clip.k-music').getBoundingClientRect().width / (minutes * 60 + whole);
  });
  await page.mouse.click(area.x + seconds * px, area.y + 6);
  await page.waitForTimeout(700);
};
/* Clips by their place in the sample project, so both languages take the same path. */
const clip = async (page, kind, index) => {
  const node = page.locator(`.clip.k-${kind}`).nth(index);
  await node.locator('.clip-b').dispatchEvent('click', { detail: 0 });
  await page.waitForTimeout(300);
  return node;
};
const tab = (page, index) => page.locator('.right [role=tab]').nth(index).click();

/* Overlay clips come first: 0 the crew, 1 the pad, 2 the climb. Then the main row: 3, 4 and 5 the countdown and the liftoff, 6 the Moon. The green screen has one film clip, 0 the presenter.
 * The trailer has one row: its nine shots in order, 0 the engines to 8 the hall. FILM_JOBS says which jobs are shown on it. */
const STATES = {
  words: ['tool=transcript', async (p) => { await seek(p, 4.6); await p.locator('.w', { hasText: /^brave$/ }).click(); await p.keyboard.down('Shift'); await p.locator('.w', { hasText: /^ride$/ }).click(); await p.keyboard.up('Shift'); }],
  clips: ['tool=clips&format=vertical', async (p) => { await seek(p, 33.4); await p.keyboard.press('Escape'); }],
  noise: ['tool=sound', async (p) => { await seek(p, 33.4); await p.locator('.left .sw input').nth(1).click(); await p.waitForTimeout(3000); await p.locator('.left .side-b').evaluate((n) => n.scrollTo(0, 9999)); await clip(p, 'video', 5); await tab(p, 3); await p.locator('#inspector .tabs button').nth(2).click(); await p.waitForTimeout(2500); await p.locator('.right .side-b').evaluate((n) => n.scrollTo(0, 300)); }],
  trim: ['', async (p) => { await seek(p, 12.5); await clip(p, 'video', 5); }],
  merge: ['tool=transitions', async (p) => { await seek(p, 2.2); await clip(p, 'video', 1); }],
  silence: ['tool=silence', async (p) => { await seek(p, 26.5); await p.locator('.left input[type=range]').nth(0).fill('-30'); await p.locator('.left input[type=range]').nth(1).fill('0.3'); await p.waitForTimeout(400); }],
  speed: ['', async (p) => { await seek(p, 8.9); await clip(p, 'video', 4); await tab(p, 2); await p.locator('#inspector .sw').first().click(); await p.locator('#inspector input[type=range]').last().fill('2.5'); }],
  crop: ['tool=templates&format=vertical', async (p) => { await seek(p, 12.6); await p.locator('.ends button').first().click(); await p.locator('[role=menuitem]').nth(1).click(); }],
  subtitles: ['tool=captions', async (p) => { await p.locator('[role=group][aria-label] .shot').nth(CAPTION_STYLE_IDS.indexOf('plate')).click(); await seek(p, 33.4); }],
  greenscreen: ['', async (p) => { await seek(p, 2.5); await clip(p, 'video', 0); await tab(p, 1); await p.locator('.right .side-b').evaluate((n) => n.scrollTo(0, 9999)); }],
  rotate: ['', async (p) => { await seek(p, 12.8); await clip(p, 'video', 5); await p.locator('#inspector input[type=range]').nth(3).fill('-8'); await p.locator('#inspector input[type=range]').nth(2).fill('0.8'); }],
  music: ['tool=sound', async (p) => { await seek(p, 37.4); await clip(p, 'music', 0); await p.locator('.tl-body').evaluate((n) => n.scrollTo(0, 9999)); }],
  mute: ['', async (p) => { await seek(p, 30.4); await clip(p, 'video', 5); await tab(p, 3); await p.locator('#inspector .keyb').first().click(); await seek(p, 31); await p.locator('#inspector input[type=range]').first().fill('0.1'); await seek(p, 34.6); await p.locator('#inspector input[type=range]').first().fill('0.9'); await seek(p, 33.4); }],
  audio: ['tool=export&as=sound', async () => {}],
  compress: ['tool=export', async (p) => { await p.locator('dialog .cols .inp').fill('16'); }],
  gif: ['tool=export&as=gif', async () => {}],
  record: ['tool=record', async (p) => { await seek(p, 33.4); await p.locator('.left .tabs button').nth(2).click(); }],
};
/** The frame of the film itself, at full size, without the editor around it. */
const frame = async (page, name, options) => {
  await page.waitForTimeout(500);
  const file = join(work, `${name}.png`);
  writeFileSync(file, Buffer.from(await page.evaluate(() => document.querySelector('.stage canvas').toDataURL('image/png').split(',')[1]), 'base64'));
  await webp(file, name, options);
};
/* Which part of the picture the narrow version shows: x, y, width in the 1800 px file, always 4:3. */
const PART = { words: [126, 81, 1100], clips: [126, 81, 1180], noise: [126, 81, 900], trim: [620, 430, 920], merge: [0, 81, 1000], silence: [0, 81, 1240], speed: [880, 81, 920], crop: [126, 81, 1200], subtitles: [126, 81, 1240], greenscreen: [560, 81, 1240], rotate: [560, 81, 1240], music: [0, 465, 880], mute: [560, 81, 1240], audio: [420, 150, 960], compress: [420, 100, 960], gif: [420, 150, 960], record: [0, 81, 1100] };

/*
 * Share cards stand for the product, so nobody's face is on them: the same tools, on a shot of the rocket, its engines or the robot of the trailer.
 * Seconds of the sample, and the panel at the left where the usual one shows a face.
 */
const CARD = { editor: [12.5, 'text'], browsers: [33.4], words: [33.4], clips: [33.4], noise: [33.4], trim: [12.5, 'text'], merge: [2.2], silence: [26.5], speed: [8.9, 'text'], crop: [12.6, 'text&format=vertical'], subtitles: [33.4], greenscreen: [12.5, 'text'], rotate: [12.8, 'text'], music: [37.4], mute: [33.4, 'text'], audio: [33.4], compress: [12.5], gif: [12.5], record: [33.4] };
const cardShot = async (id, locale) => {
  const [seconds, tool] = CARD[id];
  const [query, act] = STATES[{ editor: 'trim', browsers: 'compress' }[id] ?? id];
  const film = id === 'editor' || id === 'greenscreen' || FILM_JOBS.includes(id);
  const page = await editor(locale, tool ? `tool=${tool}` : query, { film });
  const inWindow = query.includes('export');
  if (inWindow) {
    await page.keyboard.press('Escape');
    if (!film) await page.locator('.rail button').nth(1).click(); // The transcript, behind the window.
    await seek(page, seconds);
    await page.locator('.top .b-main').click();
    await page.locator('dialog .tabs button').nth({ gif: 2, audio: 4 }[id] ?? 0).click();
  }
  await act(page);
  if (!inWindow) await seek(page, seconds);
  await page.mouse.move(640, 30);
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(work, `card-${id}-${locale}.png`) });
  await page.context().close();
};

for (const locale of ['en', 'pl']) {
  if (!what || what === 'jobs') {
    for (const id of JOB_IDS.filter((one) => !only || only === one)) {
      const [query, act] = STATES[id];
      const page = await editor(locale, query, { film: FILM_JOBS.includes(id), green: id === 'greenscreen' });
      try {
        await page.waitForTimeout(500);
        await act(page);
      } catch (error) {
        console.log('!', id, locale, String(error).split('\n')[0]);
      }
      await page.mouse.move(640, 30);
      await page.waitForTimeout(900);
      const file = join(work, `${id}-${locale}.png`);
      await page.screenshot({ path: file });
      const [x, y, w] = PART[id];
      const h = Math.min(Math.round((w * 3) / 4), 1125 - y);
      await webp(file, `${id}-${locale}`);
      await webp(file, `${id}-${locale}-m`, { crop: [x, y, w, h], width: 900, quality: 0.72 });
      await webp(file, `${id}-${locale}-s`, { crop: [x, y, w, Math.round(w * 0.625)], width: 192, quality: 0.7 });
      await page.context().close();
    }
  }
  if (!what || what === 'phone') {
    const page = await editor(locale, '', { width: 390, height: 780, scale: 2, touch: true });
    const at = async (x) => { const r = await page.locator('.tl-ruler').boundingBox(); await page.touchscreen.tap(r.x + x, r.y + 8); await page.waitForTimeout(700); };
    await at(136);
    await page.screenshot({ path: join(work, 'p1.png') });
    await page.locator('.dock button').nth(3).tap(); // The tool for captions: a clip, media and the transcript stand before it.
    await page.waitForTimeout(700);
    await page.locator('dialog .dlg-b').evaluate((n) => n.scrollTo(0, 190));
    await page.screenshot({ path: join(work, 'p2.png') });
    await page.locator('dialog .dlg-h button').tap();
    await page.locator('.top .b-main').tap();
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(work, 'p3.png') });
    for (const [i, name] of ['timeline', 'captions', 'export'].entries()) await webp(join(work, `p${i + 1}.png`), `phone-${name}-${locale}`, { width: 600 });
    await page.context().close();
  }
  if (!what || what === 'frames') {
    const page = await editor(locale, '', { width: 1800, height: 1200, scale: 2, green: true });
    await seek(page, 2.5);
    await frame(page, `green-after-${locale}`, { quality: 0.82 });
    await page.context().close();
  }
  if ((!what || what === 'frames') && locale === 'en') {
    // The pictures of the home page are frames of the sample film, made by the editor and the same in both languages.
    const page = await editor(locale, 'tool=captions', { width: 1800, height: 1200, scale: 2 });
    for (const [id, seconds] of [['plate', 33.4], ['loud', 26.5], ['editorial', 4.6]]) {
      await page.locator('[role=group][aria-label=Style] .shot').nth(CAPTION_STYLE_IDS.indexOf(id)).click();
      await seek(page, seconds);
      await frame(page, `look-${id}`, { quality: 0.82 });
    }
    execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-ss', '2.3', '-i', 'public/sample/presenter.mp4', '-frames:v', '1', join(work, 'green.png')]);
    await webp(join(work, 'green.png'), 'green-before', { quality: 0.82 });
    await page.context().close();
    const tall = await editor(locale, 'tool=captions&format=vertical', { width: 1800, height: 1200, scale: 2 });
    await tall.locator('[role=group][aria-label=Style] .shot').nth(CAPTION_STYLE_IDS.indexOf('plate')).click();
    for (const [i, seconds] of [33.4, 37.4, 26.5].entries()) {
      await seek(tall, seconds);
      await frame(tall, `tall-${i + 1}`, { width: 540, quality: 0.8 });
    }
    await tall.context().close();
    // Plain frames of the shots for the mosaic of functions and the end of the page, and one square frame with captions on it.
    for (const [id, seconds] of [['crew', '3'], ['launch', '1.5'], ['dome', '0.5'], ['canal', '5']]) {
      execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-ss', seconds, '-i', `public/sample/${id}.mp4`, '-frames:v', '1', join(work, `${id}.png`)]);
      await webp(join(work, `${id}.png`), `frame-${id}`, { quality: 0.82 });
    }
    const square = await editor(locale, 'tool=captions', { width: 1800, height: 1200, scale: 2 });
    await square.getByRole('button', { name: /Square/ }).first().click();
    await square.locator('[role=group][aria-label=Style] .shot').nth(CAPTION_STYLE_IDS.indexOf('marker')).click();
    await seek(square, 33.4);
    await frame(square, 'frame-count', { quality: 0.84 });
    await square.context().close();
  }
  if (!what || what === 'trailer') {
    // The trailer of the home page is the file the editor saves, without the black bars above and under it.
    const page = await editor(locale, 'tool=export', { film: true });
    await page.locator('.go .b-main').click();
    await page.waitForFunction(() => document.querySelector('.queue li .b') && ![...document.querySelectorAll('.queue small')].some((n) => /%/.test(n.textContent)), null, { timeout: 600000 });
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.queue li .b').first().click()]);
    const raw = join(work, `trailer-${locale}`);
    await file.saveAs(raw);
    const input = ['-nostdin', '-y', '-loglevel', 'error', '-i', raw, '-vf', 'crop=1920:800:0:140'];
    execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', `public/shots/trailer-${locale}.mp4`]);
    execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '37', '-b:v', '0', '-row-mt', '1', '-c:a', 'libopus', '-b:a', '96k', `public/shots/trailer-${locale}.webm`]);
    execFileSync('ffmpeg', [...input.slice(0, 4), '-ss', '12.8', ...input.slice(4), '-frames:v', '1', '-c:v', 'png', join(work, `trailer-${locale}.png`)]);
    await webp(join(work, `trailer-${locale}.png`), `trailer-${locale}`, { quality: 0.82 });
    await page.context().close();
  }
  if (!what || what === 'loop') {
    // The three presses, filmed: the sample is tidied into a vertical film, and the film plays.
    const page = await editor(locale, 'tool=transcript', { width: 1200, height: 750, scale: 1 });
    await page.addStyleTag({ content: '#hand { position: fixed; z-index: 2147483647; left: 0; top: 0; width: 26px; height: 26px; transition: translate .45s cubic-bezier(.3,0,.2,1), scale .12s; pointer-events: none } dialog #hand { position: fixed }' });
    const folder = join(work, `loop-${locale}`);
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    let count = 0;
    const take = async (times = 1) => {
      const image = await page.screenshot({ type: 'jpeg', quality: 94 });
      for (let i = 0; i < times; i += 1) writeFileSync(join(folder, `${String(count++).padStart(4, '0')}.jpg`), image);
    };
    // Pointer drawn in the page, inside the open window when there is one, since a window covers everything else.
    const point = async (target) => {
      const area = await target.boundingBox();
      await page.evaluate(([x, y]) => {
        const old = document.querySelector('#hand');
        const hand = old ?? Object.assign(document.createElement('div'), { id: 'hand', innerHTML: '<svg viewBox="0 0 26 26"><path d="M4 2v19l5-4.500 3.200 7 3.300-1.500-3.200-6.800H19z" fill="#fff" stroke="#16181c" stroke-width="1.500"/></svg>' });
        const home = document.querySelector('dialog[open]') ?? document.body;
        if (hand.parentElement !== home) home.append(hand);
        const base = getComputedStyle(home).transform === 'none' ? { x: 0, y: 0 } : home.getBoundingClientRect();
        if (!old) hand.style.translate = '600px 420px';
        requestAnimationFrame(() => (hand.style.translate = `${x - base.x}px ${y - base.y}px`));
      }, [area.x + area.width / 2, area.y + area.height / 2]);
      for (let i = 0; i < 12; i += 1) await take();
      await take(8);
    };
    await seek(page, 0.6);
    await take(24);
    await point(page.locator('.top .b', { has: page.locator('svg') }).nth(-1));
    await page.locator('.top > .b:not(.b-icon):not(.b-main)').last().click();
    await page.waitForTimeout(400);
    await take(24);
    await point(page.locator('.tidy .b-main'));
    await page.locator('.tidy .b-main').click();
    const began = Date.now();
    while (!(await page.locator('.tidy-was').count()) && Date.now() - began < 120000) await take(2);
    await page.waitForTimeout(300);
    await take(40);
    await page.locator('.tidy .row-end .b').nth(1).click();
    await page.locator('.play').click();
    await page.locator('.side-h .b').first().click();
    await page.keyboard.press('Home');
    await page.waitForTimeout(400);
    for (let i = 0; i < 150; i += 1) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(60);
      await take();
      if (i === 27) {
        await page.screenshot({ path: join(folder, 'still.png') });
        await webp(join(folder, 'still.png'), `way-${locale}`, { quality: 0.8 });
      }
    }
    const input = ['-nostdin', '-y', '-loglevel', 'error', '-framerate', '30', '-i', join(folder, '%04d.jpg'), '-pix_fmt', 'yuv420p', '-an'];
    execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-movflags', '+faststart', `public/shots/way-${locale}.mp4`]);
    execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '0', '-row-mt', '1', `public/shots/way-${locale}.webm`]);
    await page.context().close();
  }
  if (!what || what === 'home' || (what === 'og' && (!only || only === 'home'))) {
    // The working film of the home page: on the liftoff for its share card, and as it is for the README.
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, serviceWorkers: 'block' });
    await context.addInitScript(() => localStorage.setItem('reelcut:theme', 'light'));
    const page = await context.newPage();
    await page.goto(`${BASE}/${locale === 'pl' ? 'pl/' : ''}`);
    await page.waitForSelector('.film[data-state=on]', { timeout: 60000 });
    await page.locator('.film-play').click();
    await page.locator('.film-strip input').fill('33.4');
    await page.waitForTimeout(900);
    const [film, row] = [await page.locator('.film').boundingBox(), await page.locator('.film-row').boundingBox()];
    await page.screenshot({ path: join(work, `card-home-${locale}.png`), clip: { ...film, height: row.y - film.y } });
    if (locale === 'en' && what !== 'og') {
      await page.locator('.film-strip input').fill('33.4');
      await page.waitForTimeout(900);
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(work, 'page.png') });
      await webp(join(work, 'page.png'), '../../docs/screenshots/home', { width: 1600 });
    }
    await context.close();
  }
  if (!what || what === 'og') {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`${BASE}/robots.txt`);
    const cards = [['home', SITE_COPY[locale].hero.h1], ['editor', locale === 'pl' ? 'Edytor wideo online' : 'Online video editor'], ['browsers', SITE_COPY[locale].browsers.h1], ...JOB_IDS.map((id) => [id, JOBS[locale][id].h1])].filter(([id]) => !only || only === id);
    for (const [id, title] of cards) {
      if (id !== 'home') await cardShot(id, locale);
      const shot = readFileSync(join(work, `card-${id}-${locale}.png`)).toString('base64');
      await page.setContent(`<base href="${BASE}/"><style>${WIDE}
        body{margin:0;width:1200px;height:630px;overflow:hidden;background:#f3f4f6;font-family:W}h1{margin:0;position:absolute;left:56px;top:44px;width:850px;color:#0b0c0e;font-size:54px;line-height:1.02;letter-spacing:-.03em;font-weight:900;text-wrap:balance}
        i{position:absolute;inset:-10px -200px -10px 960px;background:#0b0c0e;border-left:26px solid #ff5a4f;transform:skewX(-18.3deg)}
        img{position:absolute;left:56px;top:150px;width:1088px;border-radius:6px 6px 0 0;box-shadow:0 0 0 1px #2f3238}svg{position:absolute;right:56px;top:46px}</style>
        <i></i><h1>${title}</h1><svg viewBox="0 0 32 32" width="64" height="64"><path d="M8 3h11.2L10.600 29H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z" fill="#fff"/><path d="M22.800 3H24a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5h-9.800Z" fill="#ff5a4f"/></svg><img src="data:image/png;base64,${shot}">`);
      await page.evaluate(() => Promise.all([document.fonts.load('900 50px W', 'Aą'), document.images[0].decode()]));
      if (id === 'home') await page.addStyleTag({ content: 'img { top: auto !important; bottom: 0 }' });
      // A title of two lines is set smaller and moves the picture down.
      await page.evaluate(() => {
        const [head] = document.getElementsByTagName('h1');
        if (head.offsetHeight < 90) return;
        head.style.fontSize = '46px';
        if (head.offsetHeight > 70) document.images[0].style.top = '172px';
      });
      await page.screenshot({ path: `${CARDS}/${id}-${locale}.jpg`, type: 'jpeg', quality: 92 });
    }
    await page.close();
  }
}
if (!what || what === 'readme') {
  for (const [name, from] of [['editor', 'trim-en'], ['words', 'words-en'], ['clips', 'clips-en'], ['greenscreen', 'greenscreen-en'], ['vertical', 'crop-en'], ['editor-phone', 'phone-timeline-en']]) copyFileSync(`public/shots/${from}.webp`, `docs/screenshots/${name}.webp`);
  execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-i', 'public/shots/way-en.mp4', '-vf', 'fps=8,scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', 'docs/screenshots/way.gif']);
  const page = await browser.newPage({ viewport: { width: 1600, height: 500 } });
  await page.goto(`${BASE}/robots.txt`);
  const film = readFileSync('public/shots/frame-canal.webp').toString('base64');
  await page.setContent(`<style>${WIDE}@font-face{font-family:S;font-weight:400 900;src:url(${BASE}/fonts/schibsted-latin.woff2)}
    body{margin:0;width:1600px;height:500px;overflow:hidden;background:#f3f4f6;color:#0b0c0e}img{position:absolute;right:0;top:0;width:1060px;height:500px;object-fit:cover}i{position:absolute;inset:-10px auto -10px -300px;width:1010px;background:#f3f4f6;border-right:30px solid #ff5a4f;transform:skewX(-18.3deg)}
    h1{position:absolute;left:76px;top:128px;margin:0;font:900 98px/1 W;letter-spacing:-.035em}p{position:absolute;left:80px;top:252px;width:500px;margin:0;font:500 30px/1.32 S}svg{position:absolute;left:78px;top:44px}</style>
    <img src="data:image/webp;base64,${film}"><i></i><svg viewBox="0 0 32 32" width="64" height="64"><path d="M8 3h11.2L10.600 29H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5Z" fill="#16181c"/><path d="M22.800 3H24a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5h-9.800Z" fill="#ff5a4f"/></svg><h1>ReelCut</h1><p>A video editor that cuts by words, tidies speech and adds captions, all in your browser.</p>`);
  await page.evaluate(() => Promise.all([document.fonts.load('900 50px W'), document.fonts.load('500 30px S'), document.images[0].decode()]));
  await page.screenshot({ path: join(work, 'banner.png') });
  await webp(join(work, 'banner.png'), '../../docs/screenshots/banner');
}
await browser.close();

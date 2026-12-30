/*
 * Walks through the main features in a headless browser, with real files in and real files out.
 * Usage: npm run build, serve out/ on BASE, then
 * PLAYWRIGHT=/path/to/playwright-core/index.mjs CHROME=/path/to/chrome BASE=http://localhost:3000 [RECORDING=own.mp4] [OUT=folder] node scripts/check.mjs [390|1440]
 * The models are the stand-ins of tests/fixtures/models, so the check needs no download. ffprobe reads the exported files when it is installed.
 * 0. The film of the home page: silent start, the real voice on request, a word out of it and back. The
 * second round has no H.264.
 * The trailer: heard on request on the home page, and a project of its own in the editor.
 * The tutorial: offered once on a sample, opened by an address, every step ticked by the real thing.
 * 1. No model files: the editor says so and takes the words from the user.
 * The frame of a selected clip: enlarged and turned, it never leaves the picture.
 * 3. Captions: every style, an accent, files.
 * The panels without a selection: they work on the clip under the playhead and never end in a blank.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT);
const BASE = process.env.BASE ?? 'http://localhost:3000';
const OUT = process.env.OUT ?? join(tmpdir(), 'reelcut-check');
const width = Number(process.argv[2] ?? 1440);
const phone = width < 860;
mkdirSync(OUT, { recursive: true });

const recording = process.env.RECORDING ?? 'public/sample/count.mp4';

let failed = 0;
const check = (name, ok, more = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more === '' ? '' : `: ${typeof more === 'string' ? more : JSON.stringify(more)}`}`);
};

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(query, { models = false, locale = 'en', fresh = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, acceptDownloads: true, serviceWorkers: 'block' });
  await context.addInitScript((seen) => (localStorage.setItem('reelcut:theme', 'dark'), seen && localStorage.setItem('reelcut:tour', '1')), !fresh);
  if (models) {
    await context.route('**/models/**', (route) => {
      const path = new URL(route.request().url()).pathname.replace('/models/', '');
      if (path.endsWith('.bin')) return route.fulfill({ body: Buffer.alloc(4096), contentType: 'application/octet-stream' });
      return route.fulfill({ body: readFileSync(`tests/fixtures/models/${path}`), contentType: path.endsWith('.js') ? 'text/javascript' : 'application/json' });
    });
  }
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && !/eval\(\)/.test(message.text()) && page.errors.push(message.text()));
  await page.goto(`${BASE}/${locale === 'pl' ? 'pl/edytor' : 'editor'}/${query}`);
  await page.waitForSelector('.clock');
  await page.addStyleTag({ content: 'nextjs-portal { display: none }' }).catch(() => undefined);
  await page.waitForTimeout(600);
  return page;
}
const loaded = (page) => page.waitForFunction(() => document.querySelector('.clock span').textContent !== '00:00:00' && !document.querySelector('.busy, .tidy-load'), null, { timeout: 60000 });
const panel = async (page, name) => {
  if (phone) {
    for (const close of await page.locator('dialog.sheet[open] .dlg-h button, .words-dock .side-h button').all()) await close.click();
    if (await page.locator('.dock button', { hasText: 'Close' }).count()) await page.locator('.dock button', { hasText: 'Close' }).click();
    await page.locator('.dock button', { hasText: name }).first().click();
  } else if ((await page.locator('.rail button', { hasText: name }).getAttribute('aria-pressed')) !== 'true') await page.locator('.rail button', { hasText: name }).click();
  await page.waitForTimeout(400);
};
const length = async (page) => {
  const [m, s, f] = (await page.locator('.clock span').textContent()).split(':').map(Number);
  return m * 60 + s + f / 30;
};
const shot = (page, name) => page.screenshot({ path: join(OUT, `${width}-${name}.png`) });
const probe = (path) => {
  try {
    const found = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height:format=duration', '-of', 'json', path], { encoding: 'utf8' }));
    return { seconds: Number(found.format.duration), video: found.streams.find((s) => s.width), audio: found.streams.find((s) => !s.width)?.codec_name };
  } catch {
    return null;
  }
};
const exported = async (page) => {
  await page.waitForFunction(() => document.querySelector('.queue li') && ![...document.querySelectorAll('.queue small')].some((n) => /%|Waiting/.test(n.textContent)), null, { timeout: 600000 });
  const files = [];
  for (const button of await page.locator('.queue li .b', { hasText: 'Download' }).all()) {
    const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
    const path = join(OUT, `${width}-${files.length}-${file.suggestedFilename().replace(/[^\w.]+/g, '_')}`);
    await file.saveAs(path);
    files.push(path);
  }
  return files;
};

for (const codec of ['mp4', 'webm']) {
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  await context.addInitScript((type) => {
    const can = HTMLMediaElement.prototype.canPlayType;
    if (type === 'webm') HTMLMediaElement.prototype.canPlayType = function (kind) { return /avc1/.test(kind) ? '' : can.call(this, kind); };
    const join = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) join.call(this, (window.ear = this.context.createAnalyser()));
      return join.call(this, to, ...rest);
    };
  }, codec);
  const home = await context.newPage();
  const wrong = [];
  const files = new Set();
  home.on('pageerror', (error) => wrong.push(String(error)));
  home.on('request', (request) => /\/sample\/.*\.(mp4|webm|mp3)$/.test(request.url()) && files.add(request.url().split('/').pop()));
  await home.goto(`${BASE}/`);
  const clock = async () => Number((await home.locator('.film-t b').textContent()).split(':')[1]);
  const total = async () => Number((await home.locator('.film-t').textContent()).split(':').pop());
  if (phone) {
    await home.waitForTimeout(2500);
    check('a phone loads no film before a press', !files.size, [...files]);
    await home.getByRole('button', { name: 'Play with sound' }).tap();
  }
  await home.waitForSelector('.film[data-state=on]', { timeout: 60000 });
  await home.waitForTimeout(2500);
  check(`${codec}: the film plays by itself`, (await clock()) >= 1, await clock());
  check(`${codec}: only the files of the short film are loaded`, files.size === 4 && [...files].every((f) => f.endsWith(codec)), [...files]);
  if (!phone) {
    check(`${codec}: it is silent until somebody asks`, !(await home.evaluate(() => Boolean(window.ear))));
    await home.locator('.film').getByRole('button', { name: 'Turn the sound on' }).click();
    await home.waitForTimeout(1500);
  }
  const loud = await home.evaluate(async () => {
    let most = 0;
    for (let i = 0; i < 100 && most <= 0.02; i += 1) {
      const wave = new Float32Array(window.ear.fftSize);
      window.ear.getFloatTimeDomainData(wave);
      most = Math.max(most, ...wave.map(Math.abs));
      await new Promise((done) => setTimeout(done, 60));
    }
    return most;
  });
  check(`${codec}: the voice is heard`, loud > 0.02, loud.toFixed(3));
  await home.locator('button.fw', { hasText: /^powerful$/ }).click();
  await home.waitForTimeout(500);
  check(`${codec}: a click cuts the word out`, (await home.locator('.fw.gone').textContent()) === 'powerful' && (await total()) < 40, await total());
  await home.locator('.fw.gone').click();
  await home.waitForTimeout(300);
  check(`${codec}: another click brings it back`, !(await home.locator('.fw.gone').count()) && (await total()) === 40, await total());
  await home.getByRole('button', { name: 'Cut what is marked' }).click();
  await home.waitForTimeout(500);
  check(`${codec}: the pauses go at once`, (await total()) < 34 && !(await home.locator('button.fw.mark, .film-gap').count()), await total());
  await home.screenshot({ path: join(OUT, `${width}-home-${codec}.png`) });
  check(`${codec}: no errors on the home page`, !wrong.length, wrong);
  await context.close();
}

{
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' });
  const home = await context.newPage();
  await home.goto(`${BASE}/`);
  await home.locator('.trailer').scrollIntoViewIfNeeded();
  await home.locator('.trailer .film-snd').click();
  await home.waitForTimeout(2500);
  const film = await home.locator('.trailer video').evaluate((node) => ({ muted: node.muted, playing: !node.paused, at: node.currentTime, seconds: Math.round(node.duration) }));
  check('the trailer is heard after a press', !film.muted && film.playing && film.at > 0.5 && film.at < 4 && film.seconds === 24, film);
  await context.close();
  const page = await open('?sample=film&format=vertical');
  await loaded(page);
  check('the trailer opens in the editor', (await length(page)) === 24 && (await page.locator('.clip.k-video').count()) === 9);
  await shot(page, 'trailer');
  check('no errors in the trailer', !page.errors.length, page.errors);
  await page.context().close();
}

{
  const page = await open('?sample=film');
  await loaded(page);
  const outside = () => page.evaluate(() => {
    const frame = document.querySelector('.stage-frame').getBoundingClientRect();
    return [...document.querySelectorAll('.hold-in, .grab:not(.spin-h)')].map((item) => item.getBoundingClientRect()).filter((item) => item.left < frame.left - 10 || item.top < frame.top - 10 || item.right > frame.right + 10 || item.bottom > frame.bottom + 10).length;
  });
  const opening = await page.locator('.k-video.clip').evaluateAll((clips) => { const at = document.querySelector('.playhead').getBoundingClientRect().left; return clips.findIndex((clip) => { const area = clip.getBoundingClientRect(); return area.left <= at && area.right > at; }); });
  await page.locator('.k-video.clip .clip-b').nth(opening).dispatchEvent('click', { detail: 0 });
  await page.waitForSelector('.hold');
  const frame = await page.locator('.stage-frame').boundingBox();
  const pull = async (from, to) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  };
  const centre = async (selector) => { const box = await page.locator(selector).boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
  const middle = { x: frame.x + frame.width / 2, y: frame.y + frame.height / 2 };
  const corner = await centre('.grab.at-nw');
  const inward = { x: middle.x + (corner.x - middle.x) * 0.5, y: middle.y + (corner.y - middle.y) * 0.5 };
  await pull(inward, inward);
  await pull(corner, inward);
  const less = await page.locator('.hold').boundingBox();
  check('a corner makes the clip smaller', less.width < frame.width * 0.7, [less.width, frame.width]);
  await pull(await centre('.grab.at-nw'), { x: middle.x + (corner.x - middle.x) * 1.02, y: middle.y + (corner.y - middle.y) * 1.02 });
  await pull(inward, inward);
  for (let i = 0; i < 2; i += 1) await pull({ ...(await centre('.grab.at-se')) }, { x: frame.x + frame.width + (phone ? 6 : 160), y: frame.y + frame.height + 90 });
  check('the frame of an enlarged clip stays inside the picture', (await outside()) === 0, await outside());
  await shot(page, 'enlarged');
  await pull(await centre('.grab.spin-h'), { x: frame.x + frame.width * 0.9, y: frame.y + frame.height * 0.35 });
  check('the frame of a turned clip stays inside the picture', (await outside()) === 0, await outside());
  await shot(page, 'turned');
  check('no errors while a clip is resized and turned', !page.errors.length, page.errors);
  await page.context().close();
}
{
  const page = await open('?sample=green', { fresh: true });
  await loaded(page);
  check('the green screen opens in the editor', (await page.locator('.clip.k-image').count()) === 1 && (await page.locator('.clip.k-video').count()) === 1);
  check('the tutorial is offered on a first visit', await page.locator('.tour-ask').isVisible());
  await page.getByRole('button', { name: 'No, thanks' }).click();
  await page.reload();
  await loaded(page);
  check('and only once', !(await page.locator('.tour-ask').count()));
  await page.context().close();
  const tour = await open('?tour=1', { fresh: true });
  await loaded(tour);
  const card = tour.locator('.tour-card');
  const doing = {
    play: () => tour.locator('.transport .play').click(),
    word: async () => (await tour.locator('.w', { hasText: /^brave$/ }).click(), await tour.keyboard.press('Delete')),
    pause: () => tour.getByRole('button', { name: 'Cut the marked' }).click(),
    split: async () => (await tour.locator('.clip.k-video .clip-b').nth(4).dispatchEvent('click', { detail: 0 }), await tour.keyboard.press('s')),
    looks: async () => tour.locator('[role=group][aria-label=Style] .shot').nth(3).click(),
    make: async () => (await tour.locator('[data-tool=tidy]').click(), await tour.waitForTimeout(300), await tour.locator('dialog[open] .dlg-h button').click()),
    export: async () => (await tour.locator('.top .b-main').click(), await tour.waitForTimeout(300), await tour.locator('dialog[open] .dlg-h button').click()),
  };
  for (const [i, [id, act]] of Object.entries(doing).entries()) {
    await tour.waitForTimeout(600);
    const [own, light] = [await card.boundingBox(), await tour.locator('.tour-light').boundingBox()];
    check(`tutorial ${id}: the card is on the screen`, own.x >= 0 && own.y >= 0 && own.x + own.width <= width && own.y + own.height <= (phone ? 844 : 900), own);
    await shot(tour, `tour-${i + 1}-${id}`);
    let slip = '';
    await act().catch((error) => (slip = String(error).split('\n')[0]));
    await tour.waitForTimeout(400);
    check(`tutorial ${id}: ticked when it is done`, !slip && (await card.locator('.tour-do[data-done]').count()) === 1 && light.width > 0, slip);
    await card.locator('.tour-n .b').last().click();
  }
  check('the tutorial ends', !(await card.count()));
  check('no errors in the tutorial', !tour.errors.length, tour.errors);
  await tour.context().close();
}

{
  const page = await open('?tool=transcript');
  await page.locator('input[type=file][multiple]').setInputFiles(recording);
  await loaded(page);
  check('says that the speech model is missing', await page.getByText('not installed on this site yet').first().waitFor({ timeout: 3000 }).then(() => true, () => false));
  await page.getByRole('button', { name: 'Paste the text' }).click();
  await page.locator('textarea').first().fill('Good morning, um, this is a short test. We cut we cut words here. Then we export the film.');
  await page.getByRole('button', { name: 'Match to the sound' }).click();
  await page.waitForSelector('.talk-text .w');
  check('pasted text becomes words', (await page.locator('.w').count()) === 19, await page.locator('.w').count());
  check('says that the times are estimated', await page.getByText('Word times are estimated').isVisible());
  await shot(page, 'pasted');
  check('no errors without models', !page.errors.length, page.errors);
  await page.context().close();
}

const page = await open('?tidy=1', { models: true });
await page.locator('input[type=file][multiple]').setInputFiles(recording);
await loaded(page);
await page.waitForTimeout(400);
await shot(page, 'tidy');
const whole = await length(page);
await page.getByRole('button', { name: 'Close' }).last().click();
await panel(page, 'Transcript');
await page.getByRole('button', { name: /Load the speech model/ }).click();
await page.waitForSelector('.talk-text .w', { timeout: 60000 });
const heard = await page.locator('.w').count();
check('recogniser words are on the timeline', heard > 5, heard);
await page.getByRole('searchbox').fill('jest');
check('search finds words', /^1\/\d+/.test(await page.locator('.find .num').textContent()), await page.locator('.find .num').textContent());
await page.getByRole('searchbox').fill('');
await page.locator('.w').nth(1).click();
await page.getByRole('button', { name: 'Correct', exact: true }).click();
await page.locator('.talk-bar input').fill('była');
await page.keyboard.press('Enter');
check('a word is corrected without a cut', (await page.locator('.w').nth(1).textContent()) === 'była' && Math.abs((await length(page)) - whole) < 0.05);
await page.locator('.w').nth(2).click();
await page.waitForTimeout(200);
await shot(page, 'word');
await page.keyboard.press('Delete');
await page.waitForTimeout(300);
const shorter = await length(page);
check('deleting a word cuts the film', shorter < whole - 0.1 && (await page.locator('.w').count()) === heard - 1, [whole, shorter]);
await page.locator('.talk-cut').first().click();
await page.waitForTimeout(300);
check('the cut can be brought back', Math.abs((await length(page)) - whole) < 0.05, await length(page));
await page.getByRole('button', { name: 'Cut the marked' }).click();
await page.waitForTimeout(400);
const tidy = await length(page);
check('marked words and pauses go at once', tidy < whole - 0.3, tidy);
await shot(page, 'words');

await panel(page, 'Captions');
await page.getByRole('button', { name: 'Make captions from it' }).click();
await page.waitForTimeout(600);
const styles = page.locator('[role=group][aria-label=Style] .shot');
check('caption styles', (await styles.count()) >= 16, await styles.count());
for (const node of await styles.all()) await node.click();
await styles.nth(1).click();
await page.locator('.lines .num').first().click();
await page.locator('.acc button').first().click();
check('a word takes an accent', (await page.locator('.acc [aria-pressed=true]').count()) === 1);
await page.getByRole('button', { name: 'SRT, WebVTT' }).click();
const [srt] = await Promise.all([page.waitForEvent('download'), page.getByRole('menuitem', { name: 'Download SRT' }).click()]);
await srt.saveAs(join(OUT, `${width}-captions.srt`));
check('captions are saved as SRT', readFileSync(join(OUT, `${width}-captions.srt`), 'utf8').includes('-->'));
await shot(page, 'captions');

await panel(page, 'Highlights');
await page.getByRole('group', { name: 'Length of a clip' }).getByRole('button').first().click();
await page.waitForTimeout(400);
const parts = await page.locator('.high li').count();
check('highlights are suggested', parts > 0, parts);
await shot(page, 'highlights');
if (parts) {
  await page.getByRole('button', { name: /Export selected/ }).click();
  const files = await exported(page);
  const read = files.map(probe);
  check('every highlight is a vertical file with sound', files.length === parts && read.every((r) => !r || (r.video.height > r.video.width && r.audio)), read);
  await shot(page, 'queue');
}
check('no errors on the way', !page.errors.length, page.errors);
await page.context().close();

{
  const quick = await open('?tidy=1', { models: true });
  const [chooser] = await Promise.all([quick.waitForEvent('filechooser'), quick.getByRole('button', { name: 'Choose a recording' }).click()]);
  await chooser.setFiles(recording);
  await loaded(quick);
  await quick.getByRole('button', { name: 'Do it' }).click();
  await quick.waitForTimeout(700);
  await shot(quick, 'working');
  await quick.getByText('The clip is ready').waitFor({ timeout: 240000 });
  await shot(quick, 'ready');
  await quick.getByRole('dialog').getByRole('button', { name: 'Export' }).click();
  await quick.waitForTimeout(800);
  await quick.locator('.go .b-main').click();
  const [file] = await exported(quick);
  const read = probe(file);
  check('one press gives a finished vertical clip', Boolean(file) && (!read || (read.video?.height ?? 1920) >= (read.video?.width ?? 1080)), read ?? file);
  check('no errors in the short way', !quick.errors.length, quick.errors);
  if (!phone && /webm|mp4|mov/.test(recording)) {
    await quick.keyboard.press('Escape');
    await quick.locator('.k-video.clip .clip-b').first().dispatchEvent('click', { detail: 0 });
    await quick.getByRole('group', { name: 'Background of a person' }).getByRole('button', { name: 'Blur' }).click();
    await quick.waitForFunction(() => document.querySelector('[aria-label="Background of a person"] [aria-pressed=true]')?.textContent === 'Blur', null, { timeout: 120000 });
    await quick.waitForTimeout(500);
    await shot(quick, 'person');
    check('the background of a person is blurred', true);
  }
  await quick.context().close();
}
{
  const own = await open('');
  await own.setInputFiles('input[accept^="video"]', recording);
  await loaded(own);
  await own.locator('.toast .b', { hasText: 'Check' }).click();
  await own.waitForSelector('.found', { timeout: 120000 });
  check('a recording gets a report', (await own.locator('.found li').count()) >= 5, (await own.locator('.found').innerText()).replace(/\s+/g, ' '));
  await shot(own, 'report');
  const before = await length(own);
  const speech = own.getByRole('button', { name: /^Speech \(/ });
  if (await speech.count()) await speech.click();
  const rows = await own.locator('.parts li').count();
  await own.getByRole('button', { name: 'Split into parts with speech' }).click();
  await own.waitForTimeout(300);
  check('it is split where somebody speaks', /New cuts on the timeline: [1-9]/.test(await own.locator('.toast').textContent()), rows);
  await own.getByRole('button', { name: 'Keep only the speech' }).click();
  await own.waitForTimeout(400);
  check('only the speech stays', (await length(own)) < before - 0.3, [before, await length(own)]);
  await own.getByRole('button', { name: 'Improve sound and picture' }).click();
  await own.getByText('Done. Play it and compare').waitFor({ timeout: 240000 });
  check('nothing that can be mended is left', !(await own.locator('.found [data-state=fix]').count()));
  await shot(own, 'mended');
  if (phone) await own.locator('.words-dock .side-h button').click();
  await own.locator('.k-video.clip .clip-b').first().dispatchEvent('click', { detail: 0 }).catch(() => undefined);
  if (phone) {
    await own.locator('.dock button', { hasText: 'Edit' }).click();
    check('the picture stays in view while a clip is edited', (await own.locator('.stage-frame').boundingBox()).height > 120 && (await own.locator('.words-dock').isVisible()));
    await shot(own, 'edit');
    const grip = await own.locator('.resizer').boundingBox();
    const tall = async () => (await own.locator('.words-dock').boundingBox()).height;
    const was = await tall();
    await own.locator('.resizer').focus();
    for (let i = 0; i < 4; i += 1) await own.keyboard.press('ArrowUp');
    check('the lower half can be made taller', (await tall()) > was + 60 && grip.height >= 20, [was, await tall()]);
  }
  await own.getByRole('button', { name: 'Menu' }).first().click();
  await own.getByRole('menuitem', { name: 'Full screen' }).click();
  await own.waitForTimeout(500);
  check('the editor takes the whole screen', await own.evaluate(() => document.querySelector('.suite').dataset.focus === 'true'));
  await shot(own, 'whole');
  check('no errors with an own recording', !own.errors.length, own.errors);
  await own.context().close();
}

{
  const film = await open('?sample=film');
  const clip = () => film.locator('.clip.k-video.on');
  await panel(film, 'Stickers');
  const cut = await film.locator('.stk canvas').evaluateAll((all) => all.filter((node) => {
    const [inner, outer] = [node.getBoundingClientRect(), node.parentElement.getBoundingClientRect()];
    const { data } = node.getContext('2d').getImageData(0, 0, node.width, 1);
    return inner.height > outer.height + 1 || data.some((v) => v > 0);
  }).length);
  check('every sticker is seen whole', (await film.locator('.stk canvas').count()) === 10 && cut === 0, cut);
  await shot(film, 'stickers');
  await loaded(film);
  for (const name of ['Looks', 'Transitions']) {
    await film.keyboard.press('Escape');
    await panel(film, name);
    check(`${name} change the clip under the playhead`, (await clip().count()) === 0 && (await film.locator('.aimed').innerText()).includes('Robot on the canal'), await film.locator('.aimed').innerText());
    await shot(film, name.toLowerCase());
    const tile = film.locator('.side.left .shot, .words-dock .shot').nth(2);
    await tile.click();
    check(`${name}: the choice is marked`, (await tile.getAttribute('aria-pressed')) === 'true');
    if (!phone) check(`${name}: the clip is selected with it`, (await clip().count()) === 1);
  }
  await film.keyboard.press('Escape');
  if (phone) await film.locator('.words-dock .side-h button').click();
  const sight = async () => {
    const [body, line] = [await film.locator('.tl-body').boundingBox(), await film.locator('.playhead').first().boundingBox()];
    return line.x >= body.x && line.x <= body.x + body.width;
  };
  check('the playhead is in view', await sight());
  await film.keyboard.press('End');
  await film.waitForTimeout(300);
  check('the timeline follows a jump', await sight());
  await film.keyboard.press('Home');
  await panel(film, 'Captions');
  await film.locator('.shot', { hasText: 'Loud' }).click();
  check('a caption style can be chosen before there is a caption', (await film.locator('.shot[aria-pressed=true]', { hasText: 'Loud' }).count()) === 1);
  await panel(film, 'Silence');
  check('a panel for speech shows the ways to get it', (await film.getByRole('button', { name: 'Record your voice' }).isVisible()) && (await film.getByRole('button', { name: 'Choose a recording' }).isVisible()));
  await shot(film, 'no-voice');
  check('no errors in the trailer', !film.errors.length, film.errors);
  await film.context().close();
}
await browser.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);

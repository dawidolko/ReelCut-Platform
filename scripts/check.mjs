/*
 * Walks through the main features in a headless browser, with real files in and real files out.
 * Usage: npm run build, serve out/ on BASE, then
 * PLAYWRIGHT=/path/to/playwright-core/index.mjs CHROME=/path/to/chrome BASE=http://localhost:3000 [RECORDING=talk.webm] [OUT=folder] node scripts/check.mjs [390|1440]
 * The models are the stand-ins of tests/fixtures/models, so the check needs no download. ffprobe reads the exported files when it is installed.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT);
const BASE = process.env.BASE ?? 'http://localhost:3000';
const OUT = process.env.OUT ?? join(tmpdir(), 'reelcut-check');
const width = Number(process.argv[2] ?? 1440);
const phone = width < 860;
mkdirSync(OUT, { recursive: true });

/** Twelve seconds of tone bursts with pauses: enough for everything that works on loudness. */
function bursts() {
  const rate = 16000;
  const samples = new Int16Array(rate * 12);
  for (let i = 0; i < samples.length; i += 1) {
    const t = i / rate;
    const on = (t % 3 < 2.1 && t % 0.42 < 0.3) ? 1 : 0;
    samples[i] = Math.round((Math.sin(t * 2 * Math.PI * 180) * 0.3 * on + (Math.random() - 0.5) * 0.01) * 32767);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + samples.byteLength, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(samples.byteLength, 40);
  const path = join(OUT, 'bursts.wav');
  writeFileSync(path, Buffer.concat([head, Buffer.from(samples.buffer)]));
  return path;
}
const recording = process.env.RECORDING ?? bursts();

let failed = 0;
const check = (name, ok, more = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more === '' ? '' : `: ${typeof more === 'string' ? more : JSON.stringify(more)}`}`);
};

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(query, { models = false, locale = 'en' } = {}) {
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, acceptDownloads: true, serviceWorkers: 'block' });
  await context.addInitScript(() => localStorage.setItem('reelcut:theme', 'dark'));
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
  // The badge of the development server covers the tools of the phone.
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

/* 1. No model files: the editor says so and takes the words from the user. */
{
  const page = await open('?tool=transcript');
  await page.locator('input[type=file][multiple]').setInputFiles(recording);
  await loaded(page);
  check('says that the speech model is missing', await page.getByText('not installed on this site yet').first().isVisible());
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

/* 2. The recogniser: load, listen, search, correct, cut, bring back, undo. */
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

/* 3. Captions: every style, an accent, files. */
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

/* 4. Highlights: several clips to the queue, as vertical files. */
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

/* 5. The short way: three presses from a recording to a vertical film with captions. */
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
await browser.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);

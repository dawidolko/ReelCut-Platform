/* Guards the copy that search engines see: lengths, uniqueness and matching pages in both languages. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SITE_COPY } from '../src/content/site.ts';
import { JOBS, RELATED } from '../src/content/jobs.ts';
import { JOB_IDS, JOB_ROUTES } from '../src/content/routes.ts';

test('titles and descriptions fit a search result and are unique', () => {
  const metas = [SITE_COPY.en.meta, SITE_COPY.pl.meta, SITE_COPY.en.browsers.meta, SITE_COPY.pl.browsers.meta, ...Object.values(JOBS.en), ...Object.values(JOBS.pl)];
  for (const { title, description } of metas) {
    assert.ok(title.length < 60, `${title.length}: ${title}`);
    assert.ok(description.length < 155, `${description.length}: ${description}`);
  }
  assert.equal(new Set(metas.map((m) => m.title)).size, metas.length);
  assert.equal(new Set(metas.map((m) => m.description)).size, metas.length);
});

test('every job has its own address and a share picture in both languages', () => {
  const slugs = JOB_IDS.flatMap((id) => Object.values(JOB_ROUTES[id].slug));
  assert.equal(new Set(slugs).size, slugs.length);
  for (const locale of ['en', 'pl']) {
    for (const card of ['home', 'editor', 'browsers', ...JOB_IDS]) assert.ok(existsSync(`public/og/${card}-${locale}.jpg`), `${card}-${locale}`);
    for (const shot of ['home', 'way', ...JOB_IDS]) assert.ok(existsSync(`public/shots/${shot}-${locale}.webp`), `${shot}-${locale}`);
    for (const [file] of SITE_COPY[locale as 'en'].features.flatMap((f) => f.shots)) assert.ok(existsSync(`public/shots/${file}.webp`), file);
  }
});

test('both languages say the same amount, and related pages exist', () => {
  for (const id of JOB_IDS) {
    const [en, pl] = [JOBS.en[id], JOBS.pl[id]];
    for (const part of ['steps', 'sections', 'faq'] as const) assert.equal(en[part].length, pl[part].length, `${id} ${part}`);
    assert.equal(en.table.rows.length, pl.table.rows.length, id);
    assert.ok(en.table.rows.every((row) => row.length === en.table.head.length), id);
    assert.ok(RELATED[id].length >= 3 && !RELATED[id].includes(id), id);
    // Every page is linked from at least one other page besides the menu.
    assert.ok(Object.values(RELATED).some((list) => list.includes(id)), `${id} is an orphan`);
  }
});

test('visible copy has no long dashes', () => {
  assert.ok(!JSON.stringify([SITE_COPY, JOBS]).includes('—'));
});

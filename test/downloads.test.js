'use strict';
// Download count on the website: api/downloads.js, the button and the vercel.json rules it needs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/downloads.js');
const tpl = require('../site/src/templates');
const vercel = require('../vercel.json');

const release = (counts, extra = {}) => ({ draft: false, assets: Object.entries(counts).map(([name, download_count]) => ({ name, download_count })), ...extra });

async function call(t, answer) {
  t.mock.method(globalThis, 'fetch', answer);
  t.mock.method(console, 'error', () => {});
  const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { this.body = JSON.parse(b); } };
  await handler({}, res);
  return res;
}
const ok = (data) => async () => ({ ok: true, status: 200, json: async () => data });

test('only the .exe files of published releases are counted', () => {
  assert.equal(handler.countDownloads([
    release({ 'C-Plate-Setup-0.1.7.exe': 40, 'C-Plate-0.1.7-portable.exe': 25, 'SHA256SUMS.txt': 900 }),
    release({ 'C-Plate-Setup-0.1.6.exe': 3 }),
    release({ 'C-Plate-Setup-0.1.8.exe': 500 }, { draft: true }),
  ]), 68);
  assert.throws(() => handler.countDownloads({ message: 'API rate limit exceeded' }));
});

test('the number is given from 100 downloads on, not before', async (t) => {
  assert.deepEqual((await call(t, ok([release({ 'a.exe': 99 })]))).body, { downloads: null });
  const res = await call(t, ok([release({ 'a.exe': 60, 'b.exe': 40 })]));
  assert.deepEqual(res.body, { downloads: 100 });
  assert.match(res.headers['cache-control'], /s-maxage=3600/);
});

test('when GitHub fails there is no number and the failure is not cached', async (t) => {
  for (const answer of [async () => ({ ok: false, status: 403 }), async () => { throw new Error('timeout'); }, ok({ message: 'odd' })]) {
    const res = await call(t, answer);
    assert.equal(res.statusCode, 502);
    assert.deepEqual(res.body, { downloads: null });
    assert.equal(res.headers['cache-control'], 'no-store');
  }
});

test('the button hides the count until there is one, and vercel.json lets it load', () => {
  for (const lang of ['en', 'zh']) assert.match(tpl.downloadButton(lang), /<small class="dl-count" data-label="[^"]*\{n\}[^"]*" hidden><\/small>/);
  assert.deepEqual(vercel.rewrites, [{ source: '/downloads.json', destination: '/api/downloads' }]);
  const csp = vercel.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
  assert.match(csp, /connect-src 'self';/);
  assert.match(vercel.ignoreCommand, / api /);
});

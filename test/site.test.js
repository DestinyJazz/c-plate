'use strict';
// Website build (site/build.js): SEO tags, links, crawler files and the strict-CSP rules.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build } = require('../site/build.js');

const SITE = 'https://example.test';
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'cplate-site-'));
const r = build({ outDir: out, site: SITE });
const pages = r.pages.map((p) => ({ ...p, html: fs.readFileSync(p.file, 'utf8') }));
const url = (lang, p) => (lang === 'en' ? p : `/zh${p}`);
after(() => fs.rmSync(out, { recursive: true, force: true }));

const meta = (html, re) => (re.exec(html) || [])[1];

test('English and Chinese have the same pages', () => {
  const en = pages.filter((p) => p.lang === 'en').map((p) => p.path).sort();
  const zh = pages.filter((p) => p.lang === 'zh').map((p) => p.path).sort();
  assert.deepEqual(zh, en);
  assert.ok(en.length >= 30, `only ${en.length} pages`);
});

test('every page has its own title, description, canonical, hreflang and one h1', () => {
  const titles = new Set();
  for (const p of pages) {
    const where = `${p.lang} ${p.path}`;
    const title = meta(p.html, /<title>([^<]+)<\/title>/);
    const desc = meta(p.html, /<meta name="description" content="([^"]+)">/);
    assert.ok(title && !titles.has(title), `${where}: missing or duplicate title`);
    titles.add(title);
    assert.ok(desc && desc.length >= 40 && desc.length <= 230, `${where}: description length ${desc && desc.length}`);
    assert.equal(meta(p.html, /<link rel="canonical" href="([^"]+)">/), SITE + url(p.lang, p.path), where);
    assert.equal(meta(p.html, /hreflang="en" href="([^"]+)"/), SITE + url('en', p.path), where);
    assert.equal(meta(p.html, /hreflang="zh-Hans" href="([^"]+)"/), SITE + url('zh', p.path), where);
    assert.equal(meta(p.html, /hreflang="x-default" href="([^"]+)"/), SITE + url('en', p.path), where);
    assert.match(p.html, /<meta property="og:image" content="https:\/\//, where);
    assert.equal((p.html.match(/<h1[\s>]/g) || []).length, 1, `${where}: h1 count`);
  }
});

test('no inline scripts, inline styles or event handlers (the CSP would block them)', () => {
  const files = [...pages.map((p) => [p.file, p.html]), [path.join(out, '404.html'), fs.readFileSync(path.join(out, '404.html'), 'utf8')]];
  for (const [file, html] of files) {
    for (const tag of html.match(/<script\b[^>]*>/g) || []) {
      assert.ok(/\bsrc="\/assets\//.test(tag) || /type="application\/(ld\+json|json)"/.test(tag), `${file}: ${tag}`);
    }
    assert.doesNotMatch(html, /\sstyle=/, file);
    assert.doesNotMatch(html, /\son[a-z]+=/i, file);
  }
});

test('structured data parses and the home page describes the app', () => {
  for (const p of pages) {
    const blocks = [...p.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length, 1, `${p.lang} ${p.path}`);
    const ld = JSON.parse(blocks[0][1]);
    assert.ok(Array.isArray(ld['@graph']) && ld['@graph'].length, p.path);
    if (p.path === '/') {
      const types = ld['@graph'].map((n) => n['@type']);
      for (const t of ['SoftwareApplication', 'FAQPage', 'WebSite']) assert.ok(types.includes(t), `${p.lang} home lacks ${t}`);
      const app = ld['@graph'].find((n) => n['@type'] === 'SoftwareApplication');
      assert.equal(app.offers.price, '0');
      assert.match(app.softwareVersion, /^\d+\.\d+\.\d+$/);
    }
  }
});

test('internal links and #anchors resolve', () => {
  const fileFor = (p) => path.join(out, p.endsWith('/') ? `${p}index.html` : p);
  for (const p of pages) {
    for (const [, href] of p.html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const [pathPart, hash] = href.split('?')[0].split('#');
      const file = fileFor(decodeURI(pathPart));
      assert.ok(fs.existsSync(file), `${p.lang} ${p.path} → ${href}`);
      if (hash && file.endsWith('.html')) assert.match(fs.readFileSync(file, 'utf8'), new RegExp(`id="${hash}"`), `${href} anchor`);
    }
  }
});

test('commands are escaped, never raw HTML', () => {
  const net = pages.find((p) => p.lang === 'en' && p.path === '/windows/network/');
  assert.ok(net, 'Windows network page exists');
  assert.match(net.html, /&lt;host&gt;/);
  assert.doesNotMatch(net.html, /<host>/);
});

test('sitemap lists every page once, with language alternates', () => {
  const xml = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length);
  assert.deepEqual(locs.sort(), pages.map((p) => SITE + url(p.lang, p.path)).sort());
  assert.equal((xml.match(/hreflang="zh-Hans"/g) || []).length, locs.length);
});

test('robots.txt, llms.txt and llms-full.txt are there for crawlers and AI', () => {
  const robots = fs.readFileSync(path.join(out, 'robots.txt'), 'utf8');
  assert.match(robots, new RegExp(`Sitemap: ${SITE}/sitemap.xml`));
  assert.doesNotMatch(robots, /Disallow:\s*\//);
  for (const bot of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) assert.match(robots, new RegExp(`User-agent: ${bot}\\nAllow: /`));
  const llms = fs.readFileSync(path.join(out, 'llms.txt'), 'utf8');
  assert.match(llms, /^# C-Plate\n\n> /);
  assert.match(llms, /releases\/latest/);
  const full = fs.readFileSync(path.join(out, 'llms-full.txt'), 'utf8');
  assert.ok((full.match(/^- `/gm) || []).length >= r.items, 'every command listed');
});

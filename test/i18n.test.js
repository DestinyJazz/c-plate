'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { STRINGS, resolveLang, errorText } = require('../lib/i18n-main');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function loadRendererStrings() {
  const ctx = { window: {} };
  vm.runInNewContext(read('src/i18n.js'), ctx);
  return ctx.window.I18N;
}

const sameKeys = (a, b) => assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());

test('renderer strings: zh and en have the same keys and value types', () => {
  const { zh, en } = loadRendererStrings();
  sameKeys(zh, en);
  for (const k of Object.keys(zh)) assert.equal(typeof zh[k], typeof en[k], k);
});

test('main-process strings: zh and en have the same keys and value types', () => {
  sameKeys(STRINGS.zh, STRINGS.en);
  for (const k of Object.keys(STRINGS.zh)) assert.equal(typeof STRINGS.zh[k], typeof STRINGS.en[k], k);
});

test('every key used by index.html and app.js exists', () => {
  const { zh } = loadRendererStrings();
  const html = read('src/index.html');
  const js = read('src/app.js');
  const used = new Set([
    ...[...html.matchAll(/data-i18n(?:-html|-ph|-title|-aria)?="([^"]+)"/g)].map((m) => m[1]),
    ...[...js.matchAll(/\bT\('([A-Za-z]+)'/g)].map((m) => m[1]),
  ]);
  const missing = [...used].filter((k) => !(k in zh));
  assert.deepEqual(missing, []);
  assert.ok(used.size > 40, `expected many keys, found ${used.size}`);
});

test('no hard-coded Chinese left in app.js or main.js', () => {
  for (const f of ['src/app.js', 'main.js']) {
    const lines = read(f).split('\n').filter((l) => /[一-鿿]/.test(l) && !/^\s*(\/\/|\*)/.test(l));
    assert.deepEqual(lines, [], f);
  }
});

test('language follows the system locale until the user picks one', () => {
  assert.equal(resolveLang('', 'zh-CN'), 'zh');
  assert.equal(resolveLang('', 'zh-TW'), 'zh');
  assert.equal(resolveLang('', 'en-US'), 'en');
  assert.equal(resolveLang('', 'ja'), 'en');
  assert.equal(resolveLang('en', 'zh-CN'), 'en');
  assert.equal(resolveLang('zh', 'en-US'), 'zh');
  assert.equal(resolveLang('fr', 'zh-CN'), 'zh', 'unknown setting falls back to the locale');
});

test('importer error codes map to localized messages', () => {
  const e = Object.assign(new Error('x'), { code: 'TEXT_TOO_BIG' });
  assert.equal(errorText(e, STRINGS.zh), STRINGS.zh.errTextTooBig);
  assert.equal(errorText(e, STRINGS.en), STRINGS.en.errTextTooBig);
  assert.equal(errorText(new Error('Unexpected token'), STRINGS.en), 'Unexpected token');
});

'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const imp = require('../lib/importers');
const { loadBuiltin } = require('../lib/library');

const ALL = ['windows', 'linux', 'macos'];

test('CSV with English header, quotes, embedded commas and newlines', () => {
  const csv = 'cmd,desc,platform,category,tags\r\n' +
    '"netsh advfirewall firewall add rule name=""x"" dir=in",加规则,win,防火墙,"fw, rule"\r\n' +
    'ss -tulpn,看端口,linux,网络,port\r\n' +
    '"line1\nline2",多行,all,,\r\n' +
    ',,,,\r\n';
  const { items } = imp.parseCSV(csv);
  assert.equal(items.length, 3);
  assert.equal(items[0].cmd, 'netsh advfirewall firewall add rule name="x" dir=in');
  assert.deepEqual(items[0].platforms, ['windows']);
  assert.deepEqual(items[0].tags, ['fw', 'rule']);
  assert.equal(items[0].cat, '防火墙');
  assert.deepEqual(items[1].platforms, ['linux']);
  assert.equal(items[2].cmd, 'line1\nline2');
  assert.deepEqual(items[2].platforms, ALL);
  assert.equal(items[2].cat, '未分类');
});

test('CSV with Chinese header in any column order', () => {
  const { items } = imp.parseCSV('说明,命令,平台\n查看IP,ipconfig /all,Windows\n');
  assert.equal(items.length, 1);
  assert.equal(items[0].cmd, 'ipconfig /all');
  assert.equal(items[0].desc, '查看IP');
});

test('CSV without header uses default column order; TSV detected', () => {
  const { items } = imp.parseCSV('ipconfig /all\t查看网卡\twindows\n');
  assert.equal(items[0].cmd, 'ipconfig /all');
  assert.equal(items[0].desc, '查看网卡');
  assert.deepEqual(items[0].platforms, ['windows']);
});

test('platform parsing and guessing', () => {
  assert.deepEqual(imp.parsePlatforms('win, mac').platforms, ['windows', 'macos']);
  assert.deepEqual(imp.parsePlatforms('通用').platforms, ALL);
  assert.equal(imp.parsePlatforms('PowerShell').shell, 'ps');
  assert.deepEqual(imp.parsePlatforms('unix').platforms, ['linux', 'macos']);
  assert.equal(imp.parsePlatforms('').platforms, null);
  assert.deepEqual(imp.guessPlatforms('Get-Process -Name x'), { platforms: ['windows'], shell: 'ps' });
  assert.deepEqual(imp.guessPlatforms('sudo systemctl restart nginx').platforms, ['linux']);
  assert.deepEqual(imp.guessPlatforms('brew install jq').platforms, ['macos']);
  assert.equal(imp.guessPlatforms('ssh-keygen -t ed25519'), null);
  assert.equal(imp.guessPlatforms('apt-get install x').platforms[0], 'linux');
});

test('JSON: array of objects, bare strings, tuples, commands wrapper', () => {
  const a = imp.parseJSON('[{"command":"ls -la","description":"列出","os":"linux"},"pwd",["dir","列目录","windows"],{"x":1}]');
  assert.equal(a.items.length, 3);
  assert.equal(a.skipped, 1);
  assert.equal(a.items[0].desc, '列出');
  assert.deepEqual(a.items[2].platforms, ['windows']);
  const b = imp.parseJSON('{"commands":[{"cmd":"whoami"}]}');
  assert.equal(b.items[0].cmd, 'whoami');
  assert.throws(() => imp.parseJSON('{"foo":1}'));
});

test('JSON: our own backup format round-trips', () => {
  const backup = { app: 'c-plate', version: 1, commands: [{ cmd: 'x', desc: 'd', en: 'e', platforms: ['linux'], shell: '', cat: 'c', tags: ['t'], note: 'n' }] };
  const { items } = imp.parseJSON(JSON.stringify(backup));
  assert.deepEqual(items[0], { cmd: 'x', desc: 'd', en: 'e', platforms: ['linux'], shell: '', cat: 'c', tags: ['t'], note: 'n' });
});

test('TXT sticky-note styles', () => {
  const txt = [
    '[Windows 网络]',
    '查看端口占用',
    'netstat -ano',
    '清 DNS：ipconfig /flushdns',
    '1. tracert -d 8.8.8.8',
    '',
    '[Linux]',
    'ss -tulpn  # 看监听端口',
    '# 测试连通',
    'nc -zv 10.0.0.1 443',
    'df -h  查看磁盘',
    'free -h - 看内存',
    'Check open ports:',
    'lsof -i :80',
    'cd C:',
    '192.168.1.1',
  ].join('\n');
  const { items } = imp.parseText(txt, 'txt');
  const by = Object.fromEntries(items.map((i) => [i.cmd, i]));
  assert.equal(by['netstat -ano'].desc, '查看端口占用');
  assert.equal(by['netstat -ano'].cat, 'Windows 网络');
  assert.deepEqual(by['netstat -ano'].platforms, ['windows']);
  assert.equal(by['ipconfig /flushdns'].desc, '清 DNS');
  assert.ok(by['tracert -d 8.8.8.8']);
  assert.equal(by['tracert -d 8.8.8.8'].desc, '');
  assert.equal(by['ss -tulpn'].desc, '看监听端口');
  assert.deepEqual(by['ss -tulpn'].platforms, ['linux']);
  assert.equal(by['nc -zv 10.0.0.1 443'].desc, '测试连通');
  assert.equal(by['df -h'].desc, '查看磁盘');
  assert.equal(by['free -h'].desc, '看内存');
  assert.equal(by['lsof -i :80'].desc, 'Check open ports');
  assert.ok(by['cd C:'], 'drive-letter line is a command, not a description');
  assert.ok(by['192.168.1.1'], 'IP is not mistaken for a numbered bullet');
  assert.equal(items.length, 10);
});

test('Markdown: headings are categories, fenced comments describe the next line', () => {
  const md = [
    '# PowerShell 常用',
    '```powershell',
    '# 测试端口',
    'Test-NetConnection 1.2.3.4 -Port 443',
    'Get-Service',
    '```',
    '## macOS',
    '- `brew upgrade`',
  ].join('\n');
  const { items } = imp.parseText(md, 'md');
  assert.equal(items.length, 3);
  assert.equal(items[0].desc, '测试端口');
  assert.equal(items[0].cat, 'PowerShell 常用');
  assert.equal(items[0].shell, 'ps');
  assert.equal(items[1].desc, '');
  assert.equal(items[2].cat, 'macOS');
  assert.deepEqual(items[2].platforms, ['macos']);
});

test('parseByName dispatches on extension; parseClipboard sniffs content', () => {
  assert.equal(imp.parseByName('a.JSON', '["x"]').items.length, 1);
  assert.equal(imp.parseByName('a.csv', 'cmd\nx\n').items.length, 1);
  assert.equal(imp.parseByName('notes.md', '# Cat\nls').items[0].cat, 'Cat');
  assert.equal(imp.parseByName('notes.txt', '# 说明\nls').items[0].desc, '说明');
  assert.equal(imp.parseClipboard('[{"cmd":"a"}]').items[0].cmd, 'a');
  assert.equal(imp.parseClipboard('cmd,desc\nwhoami,我是谁').items[0].desc, '我是谁');
  assert.equal(imp.parseClipboard('查看IP\nipconfig').items[0].desc, '查看IP');
  assert.equal(imp.parseClipboard('[not json').items[0].cmd, '[not json');
  assert.equal(imp.parseClipboard('   ').items.length, 0);
});

test('decodeBuffer handles UTF-8 BOM, UTF-16LE and GBK (Excel default on Chinese Windows)', () => {
  assert.equal(imp.decodeBuffer(Buffer.from('\ufeff命令', 'utf8')), '命令');
  assert.equal(imp.decodeBuffer(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('命令', 'utf16le')])), '命令');
  // "命令,说明" in GBK
  const gbk = Buffer.from([0xc3, 0xfc, 0xc1, 0xee, 0x2c, 0xcb, 0xb5, 0xc3, 0xf7]);
  assert.equal(imp.decodeBuffer(gbk), '命令,说明');
});

test('template CSVs (zh and en) parse to 3 items', () => {
  for (const tpl of [imp.TEMPLATE_CSV, imp.TEMPLATE_CSV_EN]) {
    const { items } = imp.parseCSV(tpl);
    assert.equal(items.length, 3);
    assert.deepEqual(items[2].platforms, ALL);
  }
});

test('JSON shape error carries a code for localized messages', () => {
  assert.throws(() => imp.parseJSON('{"foo":1}'), (e) => e.code === 'JSON_SHAPE');
});

test('every built-in note has an English version', () => {
  const items = loadBuiltin(path.join(__dirname, '..', 'data', 'builtin'));
  const missing = items.filter((it) => it.note && !it.noteEn).map((it) => it.cmd);
  assert.deepEqual(missing, []);
});

test('built-in library is well-formed', () => {
  const items = loadBuiltin(path.join(__dirname, '..', 'data', 'builtin'));
  assert.ok(items.length > 300, `expected >300 built-in commands, got ${items.length}`);
  const seen = new Set();
  for (const it of items) {
    assert.ok(it.cmd && it.desc && it.en && it.cat, `incomplete: ${JSON.stringify(it)}`);
    assert.ok(it.platforms.length && it.platforms.every((p) => ALL.includes(p)), `bad platforms: ${it.cmd}`);
    const key = `${it.platforms.join()}|${it.cmd}`;
    assert.ok(!seen.has(key), `duplicate: ${it.cmd}`);
    seen.add(key);
  }
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'data', 'builtin'))) {
    // every builtin file must also be importable by the user-facing JSON parser
    const res = imp.parseJSON(fs.readFileSync(path.join(__dirname, '..', 'data', 'builtin', f), 'utf8'));
    assert.ok(res.items.length > 0 && res.skipped === 0, f);
  }
});

// ---- fill-in table (paste dialog) ------------------------------------------------------

test('table paste: Excel cells, quoted multi-line cells, quotes typed in a command', () => {
  const r = imp.splitPaste('ipconfig /all\tShow IP\twindows\r\n' +
    '"line1\nline2"\tmulti\r\n' +
    '"C:\\Program Files\\x.exe" /s\tquote kept\r\n' +
    '"say ""hi"""\tescaped\r\n');
  assert.equal(r.columns, null);
  assert.deepEqual(r.rows, [
    ['ipconfig /all', 'Show IP', 'windows'],
    ['line1\nline2', 'multi'],
    ['"C:\\Program Files\\x.exe" /s', 'quote kept'],
    ['say "hi"', 'escaped'],
  ]);
});

test('table paste: a header row places the columns, in any language and order', () => {
  const zh = imp.splitPaste('说明\t命令\t不认识\nShow IP\tipconfig\tx\n');
  assert.deepEqual(zh.columns, ['desc', 'cmd', null]);
  assert.deepEqual(zh.rows, [['Show IP', 'ipconfig', 'x']]);
  const en = imp.splitPaste('cmd,desc\nls,list'); // no tab: plain lines, the comma header is not a table header
  assert.equal(en.columns, null);
});

test('table paste: plain text goes one line per row, whatever the language', () => {
  const r = imp.splitPaste('Check open ports\nnetstat -ano\nПроверить порты\n\n');
  assert.deepEqual(r.rows, [['Check open ports'], ['netstat -ano'], ['Проверить порты']]);
  assert.deepEqual(imp.splitPaste('  \n').rows, []);
});

test('table import: every column optional, rows without a command are left out', () => {
  const { items, skipped } = imp.parseRows([
    { cmd: 'ls -la', desc: 'List files', platform: 'linux', cat: 'Files', tags: 'ls, dir', note: 'n' },
    { cmd: 'Get-Process' },
    { desc: 'only a description' },
    { cmd: '  ', desc: '' },
    {},
    null,
    { cmd: 'whoami', platform: 'all', __proto__: { desc: 'not mine' } },
  ]);
  assert.equal(items.length, 3);
  assert.equal(skipped, 1);
  assert.deepEqual(items[0], {
    cmd: 'ls -la', desc: 'List files', en: '', platforms: ['linux'], shell: '', cat: 'Files', tags: ['ls', 'dir'], note: 'n',
  });
  assert.deepEqual(items[1].platforms, ['windows'], 'platform left empty is detected from the command');
  assert.equal(items[1].shell, 'ps');
  assert.deepEqual(items[2].platforms, ALL);
  assert.equal(items[2].desc, '');
});

test('editing: a saved command goes to a table row and comes back unchanged', () => {
  const saved = [
    { cmd: 'Get-Service', desc: '服务', en: 'Services', platforms: ['windows'], shell: 'ps', cat: 'Sys', tags: ['svc', 'x'], note: 'n' },
    { cmd: 'dir /s', desc: 'd', en: '', platforms: ['windows'], shell: 'cmd', cat: 'Files', tags: [], note: '' },
    { cmd: 'pwsh -v', desc: 'v', en: '', platforms: ALL, shell: 'ps', cat: 'X', tags: [], note: '' },
    { cmd: 'ls\n-la', desc: 'multi', en: '', platforms: ['linux', 'macos'], shell: '', cat: 'Y', tags: [], note: '' },
    { cmd: 'whoami', desc: 'who', en: '', platforms: ALL, shell: '', cat: '未分类', tags: [], note: '' },
  ];
  const rows = saved.map(imp.itemToRow);
  assert.equal(rows[4].cat, '', 'the default category shows as an empty cell');
  assert.equal(rows[1].platform, 'cmd');
  assert.equal(rows[2].platform, 'all powershell');
  assert.deepEqual(imp.parseRows(rows).items, saved);
});

test('editing: an English-only command shows its text as the description', () => {
  const row = imp.itemToRow({ cmd: 'x', desc: '', en: 'English only', platforms: ALL, shell: '', cat: 'c', tags: [], note: '' });
  assert.equal(row.desc, 'English only');
  assert.equal(row.en, '');
});

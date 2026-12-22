// What to capture for the README: demo GIF frames + feature screenshots, in zh and en.
// Each spec: { out, lang, theme, width, height, mine: 'zh'|'en', js } — js runs in the window before the capture.
'use strict';

const W = 620, H = 600;
const iife = (fn, ...args) => `(${fn.toString()})(...${JSON.stringify(args)})`;

// Runs in the renderer: type a query, move the selection, optionally fake the copy toast
// (the real copy would overwrite the clipboard of the machine taking the screenshots).
async function frame(query, downs, toastFmt) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const q = document.querySelector('#q');
  q.focus();
  q.value = query;
  q.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(150);
  for (let i = 0; i < downs; i++) {
    q.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  }
  if (toastFmt) {
    const sel = document.querySelector('.item.sel');
    const cmd = sel.querySelector('.cmd').textContent;
    const t = document.querySelector('#toast');
    t.textContent = toastFmt.replace('%s', cmd);
    t.classList.add('show');
    sel.classList.add('flash');
    await sleep(500);
  }
}

async function platform(plat, query) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.querySelector(`#plat button[data-v="${plat}"]`).click();
  const q = document.querySelector('#q');
  q.focus();
  q.value = query;
  q.dispatchEvent(new Event('input', { bubbles: true }));
  await sleep(200);
}

async function table(tsv, name) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.querySelector('#btnPaste').click();
  await sleep(200);
  const cell = document.querySelector('#gridBody textarea');
  cell.focus();
  const dt = new DataTransfer();
  dt.setData('text/plain', tsv);
  cell.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  await sleep(600);
  document.querySelector('#pasteName').value = name;
  document.querySelector('#gridBody tr:nth-child(5) textarea')?.focus();
  await sleep(100);
}

const tsv = (rows) => rows.map((r) => r.join('\t')).join('\n');
const L = {
  zh: {
    typing: ['', '端', '端口', '端口 ', '端口 监', '端口 监听'],
    toast: '已复制：%s',
    platQuery: '磁盘',
    table: tsv([
      ['命令', '说明', '平台', '分类', '标签'],
      ['kubectl get pods -A', '查看所有命名空间的 Pod', '', '容器', 'k8s'],
      ['git stash push -m "<msg>"', 'Save work in progress', '', 'Git', 'stash'],
      ['Get-Process | Sort-Object CPU -Descending | Select-Object -First 10', 'CPU 占用最高的 10 个进程', '', '进程', 'cpu'],
      ['brew upgrade', 'すべてのパッケージを更新', 'mac', '', ''],
    ]),
    tableName: '我的笔记',
  },
  en: {
    typing: ['', 'p', 'po', 'por', 'port', 'port ', 'port l', 'port li', 'port lis', 'port list', 'port liste', 'port listen'],
    toast: 'Copied: %s',
    platQuery: 'disk',
    table: tsv([
      ['cmd', 'desc', 'platform', 'category', 'tags'],
      ['kubectl get pods -A', 'List pods in all namespaces', '', 'Containers', 'k8s'],
      ['git stash push -m "<msg>"', 'Save work in progress', '', 'Git', 'stash'],
      ['Get-Process | Sort-Object CPU -Descending | Select-Object -First 10', 'Top 10 processes by CPU', '', 'Processes', 'cpu'],
      ['brew upgrade', 'Actualizar paquetes', 'mac', '', ''],
    ]),
    tableName: 'My notes',
  },
};

const specs = [];
for (const lang of ['zh', 'en']) {
  const l = L[lang];
  const last = l.typing[l.typing.length - 1];
  l.typing.forEach((qy, i) => specs.push({
    out: `${lang}-f${String(i).padStart(2, '0')}.png`, lang, mine: lang, width: W, height: H, js: iife(frame, qy, 0, ''),
  }));
  const n = l.typing.length;
  specs.push({ out: `${lang}-f${n}.png`, lang, mine: lang, width: W, height: H, js: iife(frame, last, 1, '') });
  specs.push({ out: `${lang}-f${n + 1}.png`, lang, mine: lang, width: W, height: H, js: iife(frame, last, 1, l.toast) });
  specs.push({ out: `${lang}-platform-dark.png`, lang, theme: 'dark', mine: lang, width: W, height: H, js: iife(platform, 'linux', l.platQuery) });
  specs.push({ out: `${lang}-table.png`, lang, mine: lang, width: 980, height: 740, js: iife(table, l.table, l.tableName) });
  // dark version for the website
  specs.push({ out: `${lang}-table-dark.png`, lang, theme: 'dark', mine: lang, width: 980, height: 740, js: iife(table, l.table, l.tableName) });
}
module.exports = { specs };

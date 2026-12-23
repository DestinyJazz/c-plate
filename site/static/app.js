// C-Plate website: copy buttons, the download count and the typing demo. Everything works without
// this file; it only adds behavior. The one request is /downloads.json on this site. No storage.
(() => {
  'use strict';
  document.documentElement.classList.add('js');

  // ------------------------------------------------------------ copy buttons
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button.copy');
    if (!b) return;
    try {
      await navigator.clipboard.writeText(b.dataset.cmd);
    } catch {
      // Clipboard blocked: select the command so the user can press Ctrl+C.
      const code = b.parentElement.querySelector('code');
      const r = document.createRange();
      r.selectNodeContents(code);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
      return;
    }
    if (!b.dataset.label) b.dataset.label = b.textContent;
    b.textContent = b.dataset.done;
    b.classList.add('done');
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.textContent = b.dataset.label; b.classList.remove('done'); }, 1400);
  });

  // ------------------------------------------------------------ download count
  // GitHub's number, read by api/downloads.js. It stays hidden below 100 or when it can't be loaded.
  const counts = document.querySelectorAll('.dl-count');
  if (counts.length) {
    fetch('/downloads.json').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!Number.isSafeInteger(d?.downloads)) return;
      for (const c of counts) {
        c.textContent = c.dataset.label.replace('{n}', d.downloads.toLocaleString('en-US'));
        c.hidden = false;
      }
    }).catch(() => { /* offline or blocked: the button works without the count */ });
  }

  // ------------------------------------------------------------ typing demo
  const demo = document.querySelector('.demo');
  const dataEl = document.getElementById('demo-data');
  if (!demo || !dataEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let data;
  try { data = JSON.parse(dataEl.textContent); } catch { return; }
  const qEl = demo.querySelector('.demo-q');
  const list = demo.querySelector('.demo-list');
  const toast = demo.querySelector('.demo-toast');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = () => new Promise((r) => {
    if (!document.hidden) return r();
    document.addEventListener('visibilitychange', function on() {
      if (!document.hidden) { document.removeEventListener('visibilitychange', on); r(); }
    });
  });

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function code(cmd) {
    const c = el('code');
    String(cmd).split(/(<[^<>\s][^<>]*>)/).forEach((part, i) => {
      if (!part) return;
      c.appendChild(i % 2 ? el('span', 'ph', part) : document.createTextNode(part));
    });
    return c;
  }
  function render(results) {
    list.replaceChildren(...results.map((r, i) => {
      const li = el('li', i === 0 ? 'sel' : '');
      const badges = el('span', 'db');
      for (const [cls, text] of r.badges) badges.appendChild(el('span', `b ${cls}`, text));
      li.append(code(r.cmd), el('span', 'dd', r.desc), badges);
      return li;
    }));
  }

  async function run() {
    const step = /[^\x00-\x7f]/.test(data[0].q) ? 170 : 75;
    // The page already shows the first query, so the animation starts with the second one.
    for (let n = 1 % data.length, first = true; ; n = (n + 1) % data.length, first = false) {
      const { q, results } = data[n];
      await sleep(first ? 2600 : 900);
      await visible();
      // erase, then type the query
      while (qEl.textContent.length) { qEl.textContent = qEl.textContent.slice(0, -1); await sleep(28); }
      for (const ch of q) { qEl.textContent += ch; await sleep(step); }
      render(results);
      await sleep(900);
      // move down one and "copy"
      const items = list.children;
      const pick = items.length > 1 ? 1 : 0;
      items[0].classList.remove('sel');
      items[pick].classList.add('sel');
      await sleep(650);
      items[pick].classList.add('flash');
      toast.textContent = `${toast.dataset.label}: ${results[pick].cmd}`;
      toast.classList.add('show');
      await sleep(1700);
      toast.classList.remove('show');
    }
  }
  run();
})();

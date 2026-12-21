'use strict';
(() => {
  const api = window.cplate;
  const MAX_RENDER = 300;
  const PLAT_SHORT = { windows: 'Win', linux: 'Linux', macos: 'mac' };
  const SHELL_LABEL = { ps: 'PowerShell', cmd: 'cmd' };
  const $ = (s) => document.querySelector(s);

  const els = {
    q: $('#q'), list: $('#list'), cat: $('#cat'), count: $('#count'), toast: $('#toast'),
    dlg: $('#dlg'), pin: $('#pin'), themeBtn: $('#themeBtn'), sources: $('#sources'),
    hotkey: $('#hotkey'), hkMsg: $('#hkMsg'),
  };

  const state = {
    all: [], results: [], sel: 0, tokens: [],
    plat: 'all', src: 'all', cat: '',
    settings: {}, sources: [], lang: 'zh',
  };

  // ------------------------------------------------------------ i18n

  /** Translate a key; function entries take arguments. */
  function T(key, ...args) {
    const v = (window.I18N[state.lang] || window.I18N.zh)[key];
    return typeof v === 'function' ? v(...args) : v ?? key;
  }

  /** Fill every data-i18n* attribute in the static HTML. */
  function applyI18n() {
    document.documentElement.lang = T('htmlLang');
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = T(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-html]')) el.innerHTML = T(el.dataset.i18nHtml); // static, trusted strings
    for (const el of document.querySelectorAll('[data-i18n-ph]')) el.placeholder = T(el.dataset.i18nPh);
    for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = T(el.dataset.i18nTitle);
    for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', T(el.dataset.i18nAria));
  }

  /** Built-in categories pair a Chinese and an English name (e.g. "... Network"): show the part for the current language. */
  function catLabel(cat) {
    const m = /^(.*[\u3400-\u9fff].*?)\s+([A-Za-z][\w &/.-]*)$/.exec(cat);
    if (!m) return cat;
    return state.lang === 'en' ? m[2] : m[1];
  }

  // ------------------------------------------------------------ helpers

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

  /** Escape text, wrap query matches in <mark> and <placeholders> in .ph — computed on raw text so tags never break. */
  function hl(text, tokens, placeholders = false) {
    const n = text.length;
    if (!n) return '';
    const flags = new Uint8Array(n);
    const lower = text.toLowerCase();
    if (lower.length === n) {
      for (const t of tokens) {
        for (let p = lower.indexOf(t); p !== -1; p = lower.indexOf(t, p + t.length)) flags.fill(1, p, p + t.length);
      }
    }
    if (placeholders) {
      const re = /<[A-Za-z\u4e00-\u9fff][^<>\s]*>/g;
      for (let m; (m = re.exec(text));) for (let i = m.index; i < m.index + m[0].length; i++) flags[i] |= 2;
    }
    let out = '';
    for (let i = 0; i < n;) {
      const f = flags[i];
      let j = i + 1;
      while (j < n && flags[j] === f) j++;
      let seg = esc(text.slice(i, j));
      if (f & 1) seg = `<mark>${seg}</mark>`;
      if (f & 2) seg = `<span class="ph">${seg}</span>`;
      out += seg;
      i = j;
    }
    return out;
  }

  function prep(it) {
    it._cmd = it.cmd.toLowerCase();
    it._hay = [it.cmd, it.desc, it.en, it.cat, (it.tags || []).join(' '), it.note, it.noteEn || '', it.shell, it.sourceName || '']
      .join('\n').toLowerCase();
    return it;
  }

  let toastTimer = 0;
  function toast(msg, isErr = false, ms = 1600) {
    els.toast.textContent = msg;
    els.toast.classList.toggle('err', isErr);
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), ms);
  }

  const fmtDate = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(T('dateLocale'), {
      hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  };

  // ------------------------------------------------------------ data

  async function load() {
    const d = await api.getData();
    document.title = `C-Plate ${d.version}`;
    $('#ver').textContent = `v${d.version}`;
    state.sources = d.sources;
    state.all = [...d.user, ...d.builtin].map(prep);
    applySettings(d.settings);
    fillCats();
    renderSources();
    search();
  }

  function fillCats() {
    const counts = new Map();
    for (const it of state.all) counts.set(it.cat, (counts.get(it.cat) || 0) + 1);
    if (state.cat && !counts.has(state.cat)) state.cat = '';
    els.cat.innerHTML = `<option value="">${esc(T('allCats'))}</option>` +
      [...counts].map(([c, n]) => `<option value="${esc(c)}">${esc(T('catOption', catLabel(c), n))}</option>`).join('');
    els.cat.value = state.cat;
  }

  // ------------------------------------------------------------ search & render

  function search() {
    const tokens = els.q.value.toLowerCase().split(/\s+/).filter(Boolean);
    state.tokens = tokens;
    const out = [];
    for (const it of state.all) {
      if (state.plat !== 'all' && !it.platforms.includes(state.plat)) continue;
      if (state.src === 'builtin' && it.source !== 'builtin') continue;
      if (state.src === 'mine' && it.source === 'builtin') continue;
      if (state.cat && it.cat !== state.cat) continue;
      let score = it.source === 'builtin' ? 0 : 3;
      let ok = true;
      for (const t of tokens) {
        if (!it._hay.includes(t)) { ok = false; break; }
        score += it._cmd.startsWith(t) ? 10 : it._cmd.includes(t) ? 5 : 1;
      }
      if (ok) out.push({ it, score, i: out.length });
    }
    if (tokens.length) out.sort((a, b) => b.score - a.score || a.i - b.i);
    state.results = out.map((o) => o.it);
    state.sel = 0;
    render();
  }

  function badges(it) {
    let h = it.platforms.length === 3
      ? `<span class="b all">${esc(T('badgeAll'))}</span>`
      : it.platforms.map((p) => `<span class="b ${p}">${PLAT_SHORT[p] || esc(p)}</span>`).join('');
    if (it.cmd.includes('\n')) h += `<span class="b warn" title="${esc(T('badgeMultiTitle'))}">${esc(T('badgeMulti'))}</span>`;
    if (it.shell) h += `<span class="b sh">${esc(SHELL_LABEL[it.shell] || it.shell)}</span>`;
    if (it.source !== 'builtin') h += `<span class="b mine" title="${esc(it.sourceName || '')}">${esc(T('mine'))}</span>`;
    return h;
  }

  /**
   * zh: Chinese description, English underneath.
   * en: English description only; commands that only have one description show that one.
   */
  function itemHtml(it, i) {
    const t = state.tokens;
    const en = state.lang === 'en';
    const main = en ? it.en || it.desc : it.desc || it.en;
    const sub = en ? '' : it.desc && it.en ? it.en : '';
    const note = en ? it.noteEn || it.note : it.note;
    const cat = `<span class="cat">${esc(catLabel(it.cat))}</span>`;
    // With a second-language line, the category sits at its right; otherwise on the description line.
    const body = sub
      ? `<div class="desc">${hl(main, t)}</div><div class="meta"><span class="en">${hl(sub, t)}</span>${cat}</div>`
      : `<div class="desc line"><span class="dtext">${main ? hl(main, t) : ''}</span>${cat}</div>`;
    return `<div class="item${i === state.sel ? ' sel' : ''}" data-i="${i}" role="option">` +
      `<div class="top"><div class="cmd">${hl(it.cmd, t, true)}</div><div class="badges">${badges(it)}</div></div>` +
      body +
      (note ? `<div class="note">${hl(note, t)}</div>` : '') +
      '</div>';
  }

  function render() {
    const r = state.results;
    if (!r.length) {
      const mine = state.all.some((it) => it.source !== 'builtin');
      els.list.innerHTML = `<div class="empty">${esc(T('noMatch'))}<br>${
        esc(state.src === 'mine' && !mine ? T('emptyMine') : T('emptyOther'))}</div>`;
    } else {
      els.list.innerHTML = r.slice(0, MAX_RENDER).map(itemHtml).join('');
    }
    els.list.scrollTop = 0;
    updateCount();
  }

  function updateCount() {
    const shown = state.results.length;
    const mine = state.all.filter((it) => it.source !== 'builtin').length;
    els.count.textContent = T('count', shown, shown > MAX_RENDER ? MAX_RENDER : 0, mine, state.settings.hotkeyLabel || '');
  }

  function itemEl(i) { return els.list.querySelector(`.item[data-i="${i}"]`); }

  function setSel(i, scroll = true) {
    const max = Math.min(state.results.length, MAX_RENDER) - 1;
    if (max < 0) return;
    i = Math.max(0, Math.min(max, i));
    itemEl(state.sel)?.classList.remove('sel');
    state.sel = i;
    const el = itemEl(i);
    if (!el) return;
    el.classList.add('sel');
    if (scroll) el.scrollIntoView({ block: 'nearest' });
  }

  async function copyAt(i) {
    const it = state.results[i];
    if (!it) return;
    setSel(i, false);
    await api.copy(it.cmd);
    if (it.cmd.includes('\n')) toast(T('copiedMulti'), true, 3500);
    else toast(T('copied', it.cmd));
    const el = itemEl(i);
    if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  }

  // ------------------------------------------------------------ filters

  function setSeg(id, value) {
    for (const b of document.querySelectorAll(`#${id} button`)) b.classList.toggle('on', b.dataset.v === value);
  }
  function setPlat(v) { state.plat = v; setSeg('plat', v); search(); }
  function setSrc(v) { state.src = v; setSeg('src', v); search(); }

  $('#plat').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.v; if (v) setPlat(v); });
  $('#src').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.v; if (v) setSrc(v); });
  els.cat.addEventListener('change', () => { state.cat = els.cat.value; search(); els.q.focus(); });

  els.q.addEventListener('input', (e) => { if (!e.isComposing) search(); });
  els.q.addEventListener('compositionend', search);

  els.list.addEventListener('click', (e) => {
    const el = e.target.closest('.item');
    if (el) copyAt(Number(el.dataset.i));
  });

  // ------------------------------------------------------------ keyboard

  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) return; // IME is converting pinyin; leave the keys alone
    if (els.dlg.open) return;
    const k = e.key;
    if (k === 'ArrowDown') { e.preventDefault(); setSel(state.sel + 1); }
    else if (k === 'ArrowUp') { e.preventDefault(); setSel(state.sel - 1); }
    else if (k === 'PageDown') { e.preventDefault(); setSel(state.sel + 8); }
    else if (k === 'PageUp') { e.preventDefault(); setSel(state.sel - 8); }
    else if (k === 'Enter' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); copyAt(state.sel); }
    else if (k === 'Escape') {
      e.preventDefault();
      if (els.q.value) { els.q.value = ''; search(); els.q.focus(); } else api.hide();
    } else if (e.altKey && !e.ctrlKey && /^[1-4]$/.test(k)) {
      e.preventDefault();
      setPlat(['all', 'windows', 'linux', 'macos'][Number(k) - 1]);
    } else if (e.ctrlKey && k === ',') { e.preventDefault(); openDlg(); }
    else if (e.ctrlKey && (k === 't' || k === 'T')) { e.preventDefault(); togglePin(); }
    else if (e.ctrlKey && (k === 'f' || k === 'F' || k === 'l' || k === 'L')) { e.preventDefault(); els.q.focus(); els.q.select(); }
    else if (k.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey &&
      document.activeElement !== els.q && document.activeElement?.tagName !== 'SELECT') {
      els.q.focus();
    }
  });

  // ------------------------------------------------------------ settings, theme, language

  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function updateThemeButton() {
    els.themeBtn.title = darkQuery.matches ? T('toLight') : T('toDark');
    els.themeBtn.setAttribute('aria-label', els.themeBtn.title);
  }
  darkQuery.addEventListener('change', updateThemeButton);

  function applySettings(s) {
    s = s || {};
    const langChanged = s.lang && s.lang !== state.lang;
    state.settings = s;
    if (s.lang) state.lang = s.lang;
    if (langChanged || !document.documentElement.dataset.i18nDone) {
      applyI18n();
      document.documentElement.dataset.i18nDone = '1';
      if (state.all.length) { fillCats(); renderSources(); render(); }
      hkMessage(T('hkHint'));
    }
    els.pin.classList.toggle('on', !!s.alwaysOnTop);
    els.pin.title = s.alwaysOnTop ? T('pinOn') : T('pinOff');
    els.pin.setAttribute('aria-label', els.pin.title);
    els.hotkey.value = s.hotkeyLabel || '';
    $('#optTop').checked = !!s.alwaysOnTop;
    $('#optHide').checked = !!s.hideAfterCopy;
    $('#optLogin').checked = !!s.launchAtLogin;
    $('#optLogin').disabled = !s.isPackaged;
    $('#loginNote').textContent = s.isPackaged ? '' : T('loginNote');
    setSeg('themeSeg', s.theme || 'system');
    setSeg('langSeg', state.lang);
    updateThemeButton();
    updateCount();
  }

  async function setSettings(patch) {
    const r = await api.setSettings(patch);
    applySettings(r.settings);
    return r;
  }

  async function togglePin() {
    const r = await setSettings({ alwaysOnTop: !state.settings.alwaysOnTop });
    toast(r.settings.alwaysOnTop ? T('pinnedToast') : T('unpinnedToast'));
  }

  els.pin.addEventListener('click', togglePin);
  els.themeBtn.addEventListener('click', () => setSettings({ theme: darkQuery.matches ? 'light' : 'dark' }));
  $('#themeSeg').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.v; if (v) setSettings({ theme: v }); });
  $('#langSeg').addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset.v; if (v) setSettings({ lang: v }); });
  $('#optTop').addEventListener('change', (e) => setSettings({ alwaysOnTop: e.target.checked }));
  $('#optHide').addEventListener('change', (e) => setSettings({ hideAfterCopy: e.target.checked }));
  $('#optLogin').addEventListener('change', (e) => setSettings({ launchAtLogin: e.target.checked }));
  $('#btnDataDir').addEventListener('click', () => api.openDataDir());

  const CODE_KEYS = {
    Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: 'Up', ArrowDown: 'Down',
    ArrowLeft: 'Left', ArrowRight: 'Right', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  };
  function accelKey(code) {
    let m;
    if ((m = code.match(/^Key([A-Z])$/))) return m[1];
    if ((m = code.match(/^Digit(\d)$/))) return m[1];
    if ((m = code.match(/^Numpad(\d)$/))) return `num${m[1]}`;
    if (/^F([1-9]|1\d|2[0-4])$/.test(code)) return code;
    return CODE_KEYS[code] || null;
  }

  function hkMessage(text, isErr) {
    els.hkMsg.textContent = text;
    els.hkMsg.classList.toggle('err', !!isErr);
  }

  els.hotkey.addEventListener('keydown', async (e) => {
    if (e.key === 'Tab') return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') { els.hotkey.blur(); return; }
    const key = accelKey(e.code);
    if (!key) return; // modifier only so far
    const mods = [];
    if (e.ctrlKey) mods.push('Control');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Super');
    if (!mods.length && !/^F\d+$/.test(key)) { hkMessage(T('hkNeedMod'), true); return; }
    if (mods.includes('Super')) hkMessage(T('hkSuper'), true);
    const r = await setSettings({ hotkey: [...mods, key].join('+') });
    if (r.ok) { if (!mods.includes('Super')) hkMessage(T('hkSet', r.settings.hotkeyLabel) + T('hkHint')); }
    else hkMessage(r.error, true);
  });
  $('#hkClear').addEventListener('click', async () => {
    await setSettings({ hotkey: '' });
    hkMessage(T('hkCleared'));
  });

  // ------------------------------------------------------------ import / dialog

  function renderSources() {
    if (!state.sources.length) {
      els.sources.innerHTML = `<li class="muted">${esc(T('noSources'))}</li>`;
      return;
    }
    els.sources.innerHTML = state.sources.map((s) =>
      `<li><span class="sname" title="${esc(s.name)}">${esc(s.name)}</span>` +
      `<span class="muted">${esc(T('sourceMeta', s.count, fmtDate(s.importedAt)))}</span>` +
      `<button data-edit="${esc(s.id)}" data-count="${s.count}">${esc(T('edit'))}</button>` +
      `<button data-del="${esc(s.id)}" data-name="${esc(s.name)}" data-count="${s.count}">${esc(T('del'))}</button></li>`).join('');
  }

  els.sources.addEventListener('click', async (e) => {
    const ed = e.target.closest('button[data-edit]');
    if (ed) { editSource(ed.dataset.edit, Number(ed.dataset.count)); return; }
    const b = e.target.closest('button[data-del]');
    if (!b) return;
    if (!confirm(T('delConfirm', b.dataset.name, b.dataset.count))) return;
    await api.deleteSource(b.dataset.del);
    await load();
    toast(T('deleted'));
  });

  async function report(results) {
    if (!results || !results.length) return;
    const msgs = results.map((r) => r.error
      ? T('resultErr', r.name, r.error)
      : T('resultOk', r.name, r.replaced, r.count, r.skipped));
    const anyErr = results.some((r) => r.error);
    const anyOk = results.some((r) => !r.error);
    toast(msgs.join(state.lang === 'en' ? '; ' : '；'), anyErr && !anyOk, 3500);
    if (anyOk) {
      await load();
      setSrc('mine');
    }
  }

  function openDlg() {
    renderSources();
    hkMessage(T('hkHint'));
    if (!els.dlg.open) els.dlg.showModal();
  }
  els.dlg.addEventListener('close', () => els.q.focus());
  $('#openDlg').addEventListener('click', openDlg);
  $('#dlgClose').addEventListener('click', () => els.dlg.close());
  els.dlg.addEventListener('click', (e) => { if (e.target === els.dlg) els.dlg.close(); });

  $('#btnImport').addEventListener('click', async () => report(await api.importDialog()));

  // ---- fill-in table: type or paste commands like in Excel; every column is optional

  const FIELDS = ['cmd', 'desc', 'platform', 'cat', 'tags', 'note'];
  const COL_KEY = { cmd: 'colCmd', desc: 'colDesc', platform: 'colPlat', cat: 'colCat', tags: 'colTags', note: 'colNote' };
  const START_ROWS = 8;
  const grid = {
    dlg: $('#pasteDlg'), body: $('#gridBody'), name: $('#pasteName'),
    status: $('#pasteStatus'), ok: $('#pasteOk'), cats: $('#dlCat'), title: $('#pasteTitle'),
  };
  const MAX_ROWS = 2000; // same cap as the importer (lib/importers.js MAX_GRID_ROWS)
  let gridNotice = null; // { msg, isErr }: shown before the count until the next edit
  let editing = null; // { id } while editing an imported source; null when adding new commands
  let dirty = false; // changed since the table was opened

  function pasteStatus(msg, isErr = false) {
    grid.status.textContent = msg;
    grid.status.classList.toggle('err', isErr);
  }

  function rowHtml() {
    const cell = (f) => {
      const label = ` aria-label="${esc(T(COL_KEY[f]))}"`;
      if (f === 'cmd') return `<td><textarea data-f="cmd" rows="1" spellcheck="false"${label}></textarea></td>`;
      const list = f === 'platform' ? ' list="dlPlat"' : f === 'cat' ? ' list="dlCat"' : '';
      const ph = f === 'platform' ? ` placeholder="${esc(T('platAuto'))}"` : '';
      return `<td><input data-f="${f}"${list}${ph} spellcheck="false" autocomplete="off"${label}></td>`;
    };
    const del = esc(T('delRow'));
    return `<tr><td class="rn"></td>${FIELDS.map(cell).join('')}` +
      `<td class="act"><button class="del" tabindex="-1" title="${del}" aria-label="${del}">✕</button></td></tr>`;
  }

  function numberRows() {
    [...grid.body.rows].forEach((tr, i) => { tr.cells[0].textContent = i + 1; });
  }
  function ensureRows(n) {
    const have = grid.body.rows.length;
    if (n > have) { grid.body.insertAdjacentHTML('beforeend', rowHtml().repeat(n - have)); numberRows(); }
  }
  const cellAt = (r, f) => grid.body.rows[r]?.querySelector(`[data-f="${f}"]`);

  /** Grow the command cell to fit its lines (Alt+Enter or pasted multi-line commands). */
  function fitCmd(ta) {
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }

  function setCell(r, f, v) {
    const el = cellAt(r, f);
    if (!el) return;
    el.value = f === 'cmd' ? v : v.replace(/[\t\n]+/g, ' ');
    if (f === 'cmd') fitCmd(el);
  }

  /** Table rows as objects. A row from an edited command keeps its English description until its description changes. */
  function readRows() {
    return [...grid.body.rows].map((tr) => {
      const row = Object.fromEntries(FIELDS.map((f) => [f, tr.querySelector(`[data-f="${f}"]`).value]));
      if (tr.dataset.en && row.desc === tr.dataset.desc0) row.en = tr.dataset.en;
      return row;
    });
  }

  function updateGridStatus() {
    const rows = readRows();
    const n = rows.filter((r) => r.cmd.trim()).length;
    const noCmd = rows.filter((r) => !r.cmd.trim() && FIELDS.some((f) => r[f].trim())).length;
    grid.ok.disabled = !n;
    const count = editing ? T('editCount', n, noCmd) : n || noCmd ? T('gridCount', n, noCmd) : T('gridEmpty');
    if (gridNotice) pasteStatus(`${gridNotice.msg} ${count}`, gridNotice.isErr);
    else pasteStatus(count, !n && noCmd > 0);
  }

  const gridHasContent = () => readRows().some((r) => FIELDS.some((f) => r[f].trim()));

  /** Spread pasted text over the table from row r0 / column c0, like Excel; a header row places the columns itself. */
  async function fillFrom(text, r0, c0) {
    const res = await api.splitPaste(text);
    if (!grid.dlg.open) return;
    if (res.error) { gridNotice = { msg: res.error, isErr: true }; updateGridStatus(); return; }
    if (!res.rows.length) return;
    ensureRows(r0 + res.rows.length + 1); // keep one empty row at the end
    res.rows.forEach((cells, i) => cells.forEach((v, j) => {
      const f = res.columns ? res.columns[j] : FIELDS[c0 + j];
      if (f) setCell(r0 + i, f, v);
    }));
    gridNotice = res.truncated ? { msg: T('pasteTruncated'), isErr: true } : null;
    dirty = true;
    updateGridStatus();
    cellAt(r0, res.columns ? 'cmd' : FIELDS[c0])?.focus();
  }

  function moveTo(r, f) {
    if (r < 0) return;
    ensureRows(r + 1);
    const el = cellAt(r, f);
    el.focus();
    el.select();
  }

  grid.body.addEventListener('paste', (e) => {
    const el = e.target.closest('[data-f]');
    if (!el) return;
    const text = e.clipboardData?.getData('text/plain') || '';
    const one = text.replace(/[\r\n]+$/, '');
    if (!/[\t\r\n]/.test(one)) {
      // A single value (one Excel cell ends with a line break): paste it here without the break.
      if (one !== text) { e.preventDefault(); document.execCommand('insertText', false, one); }
      return;
    }
    e.preventDefault();
    fillFrom(text, el.closest('tr').sectionRowIndex, FIELDS.indexOf(el.dataset.f));
  });

  grid.body.addEventListener('input', (e) => {
    const el = e.target;
    if (el.tagName === 'TEXTAREA') fitCmd(el);
    if (el.value && el.closest('tr') === grid.body.lastElementChild) ensureRows(grid.body.rows.length + 1);
    gridNotice = null;
    dirty = true;
    updateGridStatus();
  });

  grid.body.addEventListener('keydown', (e) => {
    const el = e.target.closest('[data-f]');
    if (!el || e.isComposing || e.keyCode === 229) return;
    const r = el.closest('tr').sectionRowIndex;
    const f = el.dataset.f;
    const multi = el.tagName === 'TEXTAREA';
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      if (!grid.ok.disabled) grid.ok.click();
    } else if (e.key === 'Enter' && e.altKey) {
      e.preventDefault();
      if (!multi) return;
      el.setRangeText('\n', el.selectionStart, el.selectionEnd, 'end');
      fitCmd(el);
      dirty = true;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      moveTo(r + (e.shiftKey ? -1 : 1), f);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !el.list && !(multi && el.value.includes('\n'))) {
      e.preventDefault(); // arrows stay with the suggestion list in platform / category cells
      moveTo(r + (e.key === 'ArrowDown' ? 1 : -1), f);
    }
  });

  grid.body.addEventListener('click', (e) => {
    const tr = e.target.closest('button.del')?.closest('tr');
    if (!tr) return;
    if (grid.body.rows.length > 1) tr.remove();
    else for (const x of tr.querySelectorAll('[data-f]')) { x.value = ''; if (x.tagName === 'TEXTAREA') fitCmd(x); }
    dirty = true;
    numberRows();
    updateGridStatus();
  });

  function resetGrid() {
    grid.body.innerHTML = '';
    ensureRows(START_ROWS);
    gridNotice = null;
  }

  /** Open the table. New commands start from an empty table: the clipboard is only read when the user pastes. */
  function openGrid(source) {
    editing = source ? { id: source.id } : null;
    dirty = false;
    resetGrid();
    const cats = new Set(state.all.filter((it) => it.source !== 'builtin').map((it) => it.cat));
    grid.cats.innerHTML = [...cats].map((c) => `<option value="${esc(c)}"></option>`).join('');
    grid.title.textContent = source ? T('editTitle', source.name) : T('pasteTitle');
    grid.ok.textContent = source ? T('save') : T('doImport');
    grid.name.value = source ? source.name : T('pasteName', fmtDate(new Date().toISOString()));
    grid.dlg.showModal(); // before filling, so command cells can measure their height
    if (source) {
      ensureRows(Math.max(START_ROWS, source.rows.length + 1));
      source.rows.forEach((row, i) => {
        for (const f of FIELDS) setCell(i, f, row[f] || '');
        if (row.en) Object.assign(grid.body.rows[i].dataset, { en: row.en, desc0: row.desc || '' });
      });
    }
    updateGridStatus();
    cellAt(0, 'cmd').focus();
  }

  const openPaste = () => openGrid(null);

  async function editSource(id, count) {
    if (count > MAX_ROWS) { toast(T('editTooMany', MAX_ROWS), true, 4000); return; }
    const src = await api.getSource(id);
    if (!src) { await load(); return; }
    openGrid(src);
  }

  /** Closing with unsaved changes asks first, so Esc or a stray click doesn't throw the work away. */
  function closePaste() {
    if (dirty && (editing || gridHasContent()) && !confirm(T(editing ? 'discardEdit' : 'discardConfirm'))) return;
    grid.dlg.close();
  }

  grid.ok.addEventListener('click', async () => {
    grid.ok.disabled = true;
    const r = editing
      ? await api.updateSource(editing.id, readRows(), grid.name.value)
      : await api.importRows(readRows(), grid.name.value);
    if (r.some((x) => !x.error)) {
      grid.dlg.close();
      report(r);
    } else {
      pasteStatus(r[0]?.error || T('importFailed'), true);
      grid.ok.disabled = false;
    }
  });
  $('#gridAdd').addEventListener('click', () => {
    ensureRows(grid.body.rows.length + 1);
    cellAt(grid.body.rows.length - 1, 'cmd').focus();
  });
  $('#gridClear').addEventListener('click', () => {
    if (gridHasContent() && !confirm(T('clearConfirm'))) return;
    resetGrid();
    dirty = true;
    updateGridStatus();
    cellAt(0, 'cmd').focus();
  });
  $('#pasteCancel').addEventListener('click', closePaste);
  $('#pasteClose').addEventListener('click', closePaste);
  grid.dlg.addEventListener('cancel', (e) => { e.preventDefault(); closePaste(); });
  grid.dlg.addEventListener('close', () => {
    grid.body.innerHTML = ''; // don't keep pasted text around in the hidden dialog
    editing = null;
  });

  $('#btnPaste').addEventListener('click', openPaste);
  $('#btnTpl').addEventListener('click', async () => { const p = await api.exportTemplate(); if (p) toast(T('tplSaved')); });
  $('#btnExport').addEventListener('click', async () => { const p = await api.exportMine(); if (p) toast(T('backupSaved')); });

  // drag & drop files anywhere in the window
  let dragDepth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    dragDepth++;
    document.body.classList.add('dragging');
  });
  window.addEventListener('dragleave', () => {
    if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); }
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dragging');
    const files = e.dataTransfer?.files;
    if (files && files.length) report(await api.importFiles(files));
  });

  // ------------------------------------------------------------ main-process events

  api.onFocusSearch(() => { if (!els.dlg.open) { els.q.focus(); els.q.select(); } });
  api.onSettings(applySettings);
  api.onOpenDialog(openDlg);

  load().catch((err) => {
    console.error(err);
    els.list.innerHTML = `<div class="empty">${esc(T('loadFail', err.message || err))}</div>`;
  });
})();

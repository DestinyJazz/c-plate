'use strict';
const {
  app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, clipboard, dialog, nativeImage, nativeTheme, shell, screen,
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { loadBuiltin } = require('./lib/library');
const {
  decodeBuffer, parseByName, splitPaste, parseRows, itemToRow, normalizeItem, TEMPLATE_CSV, TEMPLATE_CSV_EN,
} = require('./lib/importers');
const { STRINGS, resolveLang, errorText } = require('./lib/i18n-main');
const { readJson, writeJson } = require('./lib/store');
const { devOptions } = require('./lib/devhooks');

const dev = devOptions(process.env, app.isPackaged);
if (dev.userData) app.setPath('userData', path.resolve(dev.userData));

const DEFAULT_SETTINGS = {
  hotkey: 'Control+Alt+K',
  alwaysOnTop: false,
  hideAfterCopy: false,
  launchAtLogin: false,
  closeHintShown: false,
  lang: '', // '' = follow system locale
  theme: 'system', // 'system' | 'light' | 'dark'
  bounds: null,
};
const THEMES = ['system', 'light', 'dark'];
const IMPORT_EXTS = ['json', 'csv', 'tsv', 'txt', 'md', 'markdown'];
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

const startHidden = process.argv.includes('--hidden');
const snapshotPath = dev.snapshot;

let win = null;
let tray = null;
let quitting = false;
let settings = { ...DEFAULT_SETTINGS };
let userData = { version: 1, sources: [] };
let builtin = [];
let settingsFile = '';
let userFile = '';
let lang = 'zh';
let S = STRINGS.zh;

if (!app.requestSingleInstanceLock({ version: app.getVersion() })) {
  app.quit();
} else {
  app.on('second-instance', onSecondInstance);
  app.whenReady().then(init);
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => { /* stay in tray */ });
}

function init() {
  Menu.setApplicationMenu(null);
  const dir = app.getPath('userData');
  settingsFile = path.join(dir, 'settings.json');
  userFile = path.join(dir, 'user-commands.json');
  settings = { ...DEFAULT_SETTINGS, ...readJson(settingsFile, {}) };
  if (!THEMES.includes(settings.theme)) settings.theme = 'system';
  applyLang();
  nativeTheme.themeSource = settings.theme;
  nativeTheme.on('updated', () => win && win.setBackgroundColor(bgColor()));
  const ud = readJson(userFile, null);
  if (ud && Array.isArray(ud.sources)) {
    // Re-normalize on load so data imported by older versions also gets hidden characters stripped.
    for (const s of ud.sources) s.items = (Array.isArray(s.items) ? s.items : []).map((it) => normalizeItem(it)).filter(Boolean);
    userData = ud;
  }
  builtin = loadBuiltin(path.join(__dirname, 'data', 'builtin'));

  registerIpc();
  createWindow();
  createTray();
  if (!snapshotPath && settings.hotkey && !registerHotkey(settings.hotkey)) {
    console.warn(`Hotkey ${settings.hotkey} could not be registered`);
  }
}

// ---------------------------------------------------------------- window

function bgColor() {
  return nativeTheme.shouldUseDarkColors ? '#1e1f22' : '#ffffff';
}

function applyLang() {
  lang = resolveLang(settings.lang, app.getLocale());
  S = STRINGS[lang];
}

function nowLabel() {
  return new Date().toLocaleString(S.locale, { hour12: false });
}

function validBounds(b) {
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return null;
  const visible = screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width - 40 && b.x + b.width > a.x + 40 && b.y >= a.y - 10 && b.y < a.y + a.height - 40);
  return visible ? b : null;
}

function createWindow() {
  const bounds = validBounds(settings.bounds) || { width: 560, height: 720 };
  win = new BrowserWindow({
    ...bounds,
    minWidth: 360,
    minHeight: 280,
    show: false,
    title: `C-Plate ${app.getVersion()}`,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    alwaysOnTop: settings.alwaysOnTop,
    autoHideMenuBar: true,
    backgroundColor: bgColor(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  win.setMenu(null);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  win.once('ready-to-show', () => {
    if (!startHidden || snapshotPath) win.show();
  });

  let saveTimer = null;
  const saveBounds = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (win && !win.isDestroyed() && !win.isMinimized() && !win.isMaximized()) {
        settings.bounds = win.getBounds();
        saveSettings();
      }
    }, 400);
  };
  win.on('moved', saveBounds);
  win.on('resized', saveBounds);

  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!settings.closeHintShown && tray && process.platform === 'win32') {
      tray.displayBalloon({ title: S.closeHintTitle, content: S.closeHintBody });
      settings.closeHintShown = true;
      saveSettings();
    }
  });

  if (snapshotPath) setupSnapshot();
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  win.webContents.send('focus-search');
}

/**
 * Another copy was launched. Only one instance can hold the lock, so if it is a different
 * version, tell the user — otherwise they keep seeing this old window and think the new one is broken.
 */
let versionPromptOpen = false;
async function onSecondInstance(_e, _argv, _cwd, data) {
  showWindow();
  const other = data && typeof data.version === 'string' ? data.version.slice(0, 32) : '';
  if (!other || other === app.getVersion() || versionPromptOpen) return;
  versionPromptOpen = true;
  try {
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'C-Plate',
      message: S.versionMsg(other, app.getVersion()),
      detail: S.versionDetail,
      buttons: [S.versionClose(app.getVersion()), S.versionKeep],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (response === 0) {
      quitting = true;
      app.quit();
    }
  } finally {
    versionPromptOpen = false;
  }
}

function toggleWindow() {
  if (win.isVisible() && win.isFocused()) win.hide();
  else showWindow();
}

function setAlwaysOnTop(on) {
  settings.alwaysOnTop = !!on;
  win.setAlwaysOnTop(settings.alwaysOnTop);
  saveSettings();
  updateTray();
  win.webContents.send('settings-changed', publicSettings());
}

// ---------------------------------------------------------------- tray & hotkey

function prettyAccel(acc) {
  return acc.replace(/Control/g, 'Ctrl').replace(/CommandOrControl|CmdOrCtrl/g, 'Ctrl').replace(/Super/g, 'Win');
}

function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  tray = new Tray(img);
  tray.on('click', showWindow);
  updateTray();
}

function updateTray() {
  if (!tray) return;
  tray.setToolTip(`C-Plate ${app.getVersion()}${settings.hotkey ? ` (${prettyAccel(settings.hotkey)})` : ''}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: S.trayShow, click: showWindow },
    { label: S.trayTop, type: 'checkbox', checked: settings.alwaysOnTop, click: (m) => setAlwaysOnTop(m.checked) },
    { label: S.traySettings, click: () => { showWindow(); win.webContents.send('open-dialog'); } },
    { type: 'separator' },
    { label: S.trayQuit, click: () => { quitting = true; app.quit(); } },
  ]));
}

function registerHotkey(acc) {
  globalShortcut.unregisterAll();
  if (!acc) return true;
  try {
    return globalShortcut.register(acc, toggleWindow);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- persistence

function saveSettings() {
  try { writeJson(settingsFile, settings); } catch (e) { console.error('save settings failed', e); }
}

function saveUser() {
  writeJson(userFile, userData);
}

function publicSettings() {
  const { hotkey, alwaysOnTop, hideAfterCopy, launchAtLogin, theme } = settings;
  return {
    hotkey, hotkeyLabel: hotkey ? prettyAccel(hotkey) : '', alwaysOnTop, hideAfterCopy, launchAtLogin,
    isPackaged: app.isPackaged, lang, theme, dark: nativeTheme.shouldUseDarkColors,
  };
}

function userItems() {
  return userData.sources.flatMap((s) =>
    s.items.map((it, i) => ({ ...it, id: `${s.id}:${i}`, source: s.id, sourceName: s.name })));
}

function sourcesSummary() {
  return userData.sources.map((s) => ({ id: s.id, name: s.name, importedAt: s.importedAt, count: s.items.length }));
}

/** Add a source; re-importing a file with the same name replaces its previous contents. */
function upsertSource(name, items) {
  const importedAt = new Date().toISOString();
  const existing = userData.sources.find((s) => s.name === name);
  if (existing) Object.assign(existing, { items, importedAt });
  else userData.sources.push({ id: crypto.randomUUID(), name, importedAt, items });
  saveUser();
  return !!existing;
}

/** A source name typed by the user: no control characters, at most 60 characters. */
function sourceLabel(name) {
  // eslint-disable-next-line no-control-regex
  return String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
}

function importFile(file) {
  const name = path.basename(file);
  try {
    const ext = path.extname(file).slice(1).toLowerCase();
    if (!IMPORT_EXTS.includes(ext)) return { name, error: S.errType };
    const st = fs.statSync(file);
    if (!st.isFile()) return { name, error: S.errNotFile };
    if (st.size > MAX_IMPORT_BYTES) return { name, error: S.errTooBig };
    const res = parseByName(name, decodeBuffer(fs.readFileSync(file)));
    if (!res.items.length) return { name, error: S.errNone };
    const replaced = upsertSource(name, res.items);
    return { name, count: res.items.length, skipped: res.skipped, replaced };
  } catch (e) {
    return { name, error: errorText(e, S) };
  }
}

function applyLoginItem() {
  if (!app.isPackaged) return; // in dev this would register the bare electron.exe
  app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin, args: ['--hidden'] });
}

// ---------------------------------------------------------------- IPC

function registerIpc() {
  ipcMain.handle('data:get', () => ({
    version: app.getVersion(),
    builtin,
    user: userItems(),
    sources: sourcesSummary(),
    settings: publicSettings(),
  }));

  ipcMain.handle('clip:write', async (_e, text) => {
    await clipboard.writeText(String(text ?? ''));
    if (settings.hideAfterCopy) setTimeout(() => win.hide(), 120);
    return true;
  });

  ipcMain.handle('import:dialog', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: S.importTitle,
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: S.filterCmd, extensions: IMPORT_EXTS },
        { name: S.filterAll, extensions: ['*'] },
      ],
    });
    return r.canceled ? [] : r.filePaths.map(importFile);
  });

  ipcMain.handle('import:paths', (_e, paths) =>
    (Array.isArray(paths) ? paths : []).filter((p) => typeof p === 'string' && p).slice(0, 50).map(importFile));

  // Fill-in table: pasted text is split into cells here; the finished rows come back for import.
  ipcMain.handle('import:split', (_e, text) => {
    try {
      return splitPaste(String(text ?? ''));
    } catch (e) {
      return { rows: [], columns: null, truncated: false, error: errorText(e, S) };
    }
  });

  ipcMain.handle('import:rows', (_e, rows, name) => {
    const label = sourceLabel(name) || S.pasteName(nowLabel());
    let res;
    try {
      res = parseRows(rows);
    } catch (e) {
      return [{ name: label, error: errorText(e, S) }];
    }
    if (!res.items.length) return [{ name: label, error: S.errNone }];
    const replaced = upsertSource(label, res.items);
    return [{ name: label, count: res.items.length, skipped: res.skipped, replaced }];
  });

  // Editing an imported source: its commands go to the fill-in table, and the edited rows replace them.
  ipcMain.handle('source:get', (_e, id) => {
    const src = userData.sources.find((s) => s.id === id);
    return src ? { id: src.id, name: src.name, rows: src.items.map(itemToRow) } : null;
  });

  ipcMain.handle('source:update', (_e, id, rows, name) => {
    const src = userData.sources.find((s) => s.id === id);
    const label = sourceLabel(name) || (src && src.name) || '';
    if (!src) return [{ name: label, error: S.errNoSource }];
    if (userData.sources.some((s) => s !== src && s.name === label)) return [{ name: label, error: S.errNameTaken }];
    let res;
    try {
      res = parseRows(rows);
    } catch (e) {
      return [{ name: label, error: errorText(e, S) }];
    }
    if (!res.items.length) return [{ name: label, error: S.errEmptyEdit }];
    Object.assign(src, { name: label, items: res.items, importedAt: new Date().toISOString() });
    saveUser();
    return [{ name: label, count: res.items.length, skipped: res.skipped, replaced: true }];
  });

  ipcMain.handle('source:delete', (_e, id) => {
    const before = userData.sources.length;
    userData.sources = userData.sources.filter((s) => s.id !== id);
    if (userData.sources.length !== before) saveUser();
    return true;
  });

  ipcMain.handle('export:template', async () => {
    const r = await dialog.showSaveDialog(win, {
      title: S.tplTitle,
      defaultPath: path.join(app.getPath('documents'), S.tplName),
      filters: [{ name: 'CSV', extensions: ['csv'] }],
    });
    if (r.canceled || !r.filePath) return null;
    fs.writeFileSync(r.filePath, `\ufeff${lang === 'en' ? TEMPLATE_CSV_EN : TEMPLATE_CSV}`, 'utf8'); // BOM so Excel opens it as UTF-8
    shell.showItemInFolder(r.filePath);
    return r.filePath;
  });

  ipcMain.handle('export:mine', async () => {
    const r = await dialog.showSaveDialog(win, {
      title: S.backupTitle,
      defaultPath: path.join(app.getPath('documents'), S.backupName(new Date().toISOString().slice(0, 10))),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePath) return null;
    const commands = userData.sources.flatMap((s) => s.items.map(({ cmd, desc, en, platforms, shell: sh, cat, tags, note }) =>
      ({ cmd, desc, en, platforms, shell: sh, cat, tags, note })));
    fs.writeFileSync(r.filePath, JSON.stringify({ app: 'c-plate', version: 1, commands }, null, 2), 'utf8');
    shell.showItemInFolder(r.filePath);
    return r.filePath;
  });

  ipcMain.handle('settings:set', (_e, patch) => {
    if (!patch || typeof patch !== 'object') return { ok: false, settings: publicSettings() };
    if ('hotkey' in patch) {
      const hk = String(patch.hotkey || '');
      if (!registerHotkey(hk)) {
        registerHotkey(settings.hotkey);
        return { ok: false, error: S.errHotkey, settings: publicSettings() };
      }
      settings.hotkey = hk;
    }
    if ('alwaysOnTop' in patch) setAlwaysOnTop(!!patch.alwaysOnTop);
    if ('hideAfterCopy' in patch) settings.hideAfterCopy = !!patch.hideAfterCopy;
    if ('launchAtLogin' in patch) { settings.launchAtLogin = !!patch.launchAtLogin; applyLoginItem(); }
    if ('lang' in patch && (patch.lang === 'zh' || patch.lang === 'en')) { settings.lang = patch.lang; applyLang(); }
    if ('theme' in patch && THEMES.includes(patch.theme)) {
      settings.theme = patch.theme;
      nativeTheme.themeSource = settings.theme;
      win.setBackgroundColor(bgColor());
    }
    saveSettings();
    updateTray();
    return { ok: true, settings: publicSettings() };
  });

  ipcMain.handle('window:hide', () => { win.hide(); });
  ipcMain.handle('open:dataDir', () => shell.openPath(app.getPath('userData')));
}

// ---------------------------------------------------------------- dev snapshot (CPLATE_SNAPSHOT=out.png)

function setupSnapshot() {
  win.webContents.on('console-message', (e) => console.log(`[renderer:${e.level}] ${e.message}`));
  win.webContents.once('did-finish-load', () => {
    setTimeout(async () => {
      try {
        if (dev.snapshotJs) await win.webContents.executeJavaScript(dev.snapshotJs);
        await new Promise((r) => setTimeout(r, 400));
        const img = await win.webContents.capturePage();
        fs.writeFileSync(snapshotPath, img.toPNG());
        console.log(`snapshot written: ${snapshotPath}`);
      } catch (e) {
        console.error('snapshot failed', e);
      }
      quitting = true;
      app.quit();
    }, 600);
  });
}

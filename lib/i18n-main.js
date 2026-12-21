'use strict';
// Strings shown by the main process (tray, native dialogs, import results). Renderer strings live in src/i18n.js.

const STRINGS = {
  zh: {
    locale: 'zh-CN',
    closeHintTitle: 'C-Plate 仍在运行',
    closeHintBody: '窗口已隐藏到托盘。用快捷键或点击托盘图标重新打开，右键托盘图标可退出。',
    versionMsg: (other, cur) => `你打开的是 C-Plate ${other}，但 ${cur} 还在运行。`,
    versionDetail: '同一时间只能运行一个 C-Plate。要换成刚打开的版本：先关闭正在运行的这个，再重新打开一次。导入的命令和设置都会保留。',
    versionClose: (cur) => `关闭 ${cur}`,
    versionKeep: '继续使用',
    trayShow: '显示窗口',
    trayTop: '窗口置顶',
    traySettings: '导入与设置…',
    trayQuit: '退出 C-Plate',
    importTitle: '导入命令',
    filterCmd: '命令文件',
    filterAll: '所有文件',
    errType: '不支持的文件类型（支持 csv / tsv / json / txt / md）',
    errNotFile: '不是文件',
    errTooBig: '文件超过 5MB',
    errNone: '没有识别到命令',
    errJsonShape: 'JSON 需要是数组，或包含 commands 数组的对象',
    errTextTooBig: '内容太大（超过 5MB），请存成文件再导入',
    errTooManyRows: '一次最多 2000 行，更多请存成文件再导入',
    errNoSource: '找不到这组命令，可能已经删除了',
    errNameTaken: '已经有同名的一组命令，换个名称',
    errEmptyEdit: '没有命令了：要整组删除，请用“删除”按钮',
    pasteName: (d) => `粘贴 ${d}`,
    tplTitle: '保存导入模板',
    tplName: 'c-plate-模板.csv',
    backupTitle: '备份我的命令',
    backupName: (d) => `c-plate-备份-${d}.json`,
    errHotkey: '这个快捷键注册失败，可能已被其他程序占用，换一个试试',
  },
  en: {
    locale: 'en-US',
    closeHintTitle: 'C-Plate is still running',
    closeHintBody: 'The window was hidden to the tray. Use the hotkey or click the tray icon to reopen it; right-click the tray icon to quit.',
    versionMsg: (other, cur) => `You opened C-Plate ${other}, but ${cur} is still running.`,
    versionDetail: 'Only one C-Plate can run at a time. To switch to the version you just opened, close the one that is running, then open the new one again. Your imported commands and settings are kept.',
    versionClose: (cur) => `Close ${cur}`,
    versionKeep: 'Keep using',
    trayShow: 'Show window',
    trayTop: 'Always on top',
    traySettings: 'Import & Settings…',
    trayQuit: 'Quit C-Plate',
    importTitle: 'Import commands',
    filterCmd: 'Command files',
    filterAll: 'All files',
    errType: 'Unsupported file type (supported: csv / tsv / json / txt / md)',
    errNotFile: 'Not a file',
    errTooBig: 'File is larger than 5 MB',
    errNone: 'No commands found',
    errJsonShape: 'JSON must be an array, or an object with a "commands" array',
    errTextTooBig: 'Text is larger than 5 MB; save it as a file and import that',
    errTooManyRows: 'At most 2000 rows at a time; save more as a file and import that',
    errNoSource: "This group of commands wasn't found; it may have been deleted",
    errNameTaken: 'Another group already has this name; choose a different one',
    errEmptyEdit: 'No commands left: to remove the whole group, use "Delete"',
    pasteName: (d) => `Pasted ${d}`,
    tplTitle: 'Save import template',
    tplName: 'c-plate-template.csv',
    backupTitle: 'Back up my commands',
    backupName: (d) => `c-plate-backup-${d}.json`,
    errHotkey: "This hotkey couldn't be registered; another program may be using it. Try a different one.",
  },
};

/** 'zh' / 'en' if the user picked one; otherwise follow the system locale. */
function resolveLang(setting, systemLocale) {
  if (setting === 'zh' || setting === 'en') return setting;
  return /^zh/i.test(String(systemLocale || '')) ? 'zh' : 'en';
}

/** Localized text for an importer error (they carry a stable `code`). */
function errorText(e, s) {
  if (e && e.code === 'JSON_SHAPE') return s.errJsonShape;
  if (e && e.code === 'TEXT_TOO_BIG') return s.errTextTooBig;
  if (e && e.code === 'TOO_MANY_ROWS') return s.errTooManyRows;
  return (e && e.message) || String(e);
}

module.exports = { STRINGS, resolveLang, errorText };

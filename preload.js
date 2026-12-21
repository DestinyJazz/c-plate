'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('cplate', {
  getData: () => ipcRenderer.invoke('data:get'),
  copy: (text) => ipcRenderer.invoke('clip:write', String(text)),
  importDialog: () => ipcRenderer.invoke('import:dialog'),
  importFiles: (files) =>
    ipcRenderer.invoke('import:paths', Array.from(files, (f) => webUtils.getPathForFile(f)).filter(Boolean)),
  splitPaste: (text) => ipcRenderer.invoke('import:split', String(text)),
  importRows: (rows, name) => ipcRenderer.invoke('import:rows', Array.isArray(rows) ? rows : [], String(name)),
  getSource: (id) => ipcRenderer.invoke('source:get', String(id)),
  updateSource: (id, rows, name) =>
    ipcRenderer.invoke('source:update', String(id), Array.isArray(rows) ? rows : [], String(name)),
  deleteSource: (id) => ipcRenderer.invoke('source:delete', String(id)),
  exportTemplate: () => ipcRenderer.invoke('export:template'),
  exportMine: () => ipcRenderer.invoke('export:mine'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  hide: () => ipcRenderer.invoke('window:hide'),
  openDataDir: () => ipcRenderer.invoke('open:dataDir'),
  onFocusSearch: (cb) => ipcRenderer.on('focus-search', () => cb()),
  onSettings: (cb) => ipcRenderer.on('settings-changed', (_e, s) => cb(s)),
  onOpenDialog: (cb) => ipcRenderer.on('open-dialog', () => cb()),
});

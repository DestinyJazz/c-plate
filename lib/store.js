'use strict';
const fs = require('node:fs');
const path = require('node:path');

/** Read JSON; on a corrupt file keep a copy aside instead of silently losing the user's data. */
function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      try { fs.copyFileSync(file, `${file}.broken-${Date.now()}`); } catch { /* ignore */ }
    }
    return fallback;
  }
}

/** Atomic write: write a temp file, then rename over the target. */
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1), 'utf8');
  fs.renameSync(tmp, file);
}

module.exports = { readJson, writeJson };

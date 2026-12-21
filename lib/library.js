'use strict';
const fs = require('node:fs');
const path = require('node:path');

/**
 * Built-in library files (data/builtin/*.json) are compact:
 * { platforms: [...], groups: [{ cat, shell?, platforms?, note?, note_en?,
 *     items: [[cmd, zh, en, tags?, note?, noteEn?], ...] }] }
 */
function loadBuiltin(dir) {
  const out = [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const g of data.groups) {
      const platforms = g.platforms || data.platforms;
      for (const [cmd, desc, en, tags, note, noteEn] of g.items) {
        out.push({
          id: `b:${file}:${out.length}`,
          cmd,
          desc,
          en: en || '',
          platforms,
          shell: g.shell || '',
          cat: g.cat,
          tags: tags ? tags.split(/\s+/).filter(Boolean) : [],
          note: note || g.note || '',
          noteEn: note ? noteEn || '' : g.note_en || '',
          source: 'builtin',
        });
      }
    }
  }
  return out;
}

module.exports = { loadBuiltin };

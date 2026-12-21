'use strict';
// Parsers that turn user files (JSON / CSV / TSV / TXT / Markdown) into normalized command items.
// Pure functions: no Electron dependency, so they are unit-testable with plain Node.

const PLATFORMS = ['windows', 'linux', 'macos'];
const DEFAULT_CAT = '未分类';

const FIELDS = {
  cmd: ['cmd', 'command', 'commands', '命令', '指令'],
  desc: ['desc', 'description', 'zh', '说明', '描述', '用途', '作用'],
  en: ['en', 'english', '英文', '英文说明'],
  platform: ['platform', 'platforms', 'os', 'system', '平台', '系统'],
  cat: ['cat', 'category', 'group', '分类', '类别', '分组'],
  tags: ['tags', 'tag', 'keywords', '标签', '关键词', '关键字'],
  note: ['note', 'notes', 'remark', '备注', '注意'],
  shell: ['shell', '终端'],
};
const ALIAS = new Map();
for (const [field, names] of Object.entries(FIELDS)) for (const n of names) ALIAS.set(n, field);

const DEFAULT_COLUMNS = ['cmd', 'desc', 'platform', 'cat', 'tags', 'note'];
const MAX_FIELD = 4000;
const MAX_LINE = 4000; // longer text lines are skipped: bounds regex cost (security.md #59)
const MAX_TEXT_CHARS = 5 * 1024 * 1024; // clipboard import cap (security.md #56)

// Characters that make what is displayed differ from what is copied (security.md #26):
// C0/C1 controls except \t and \n, bidi embeddings/overrides/isolates and marks, zero-width chars, BOM.
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

/** Strip hidden characters; CR / CRLF become \n so a line break is always visible. */
function stripHidden(s) {
  return s.replace(/\r\n?/g, '\n').replace(HIDDEN, '');
}

function fieldOf(key) {
  return ALIAS.get(String(key).replace(/^\ufeff/, '').trim().toLowerCase()) || null;
}

/** Errors carry a stable code; the UI shows a message in the user's language for it. */
function codedError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** Multi-line text field (the command itself): hidden chars removed, line breaks kept. */
function cleanMulti(v) {
  if (v === null || v === undefined) return '';
  return stripHidden(String(v)).trim().slice(0, MAX_FIELD);
}

/** Single-line text field: hidden chars removed, tabs and line breaks become spaces. */
function clean(v) {
  return cleanMulti(v).replace(/[\t\n]+/g, ' ');
}

function toTags(v) {
  if (Array.isArray(v)) return v.map(clean).filter(Boolean);
  return clean(v).split(/[\s,;，、；]+/).filter(Boolean);
}

/** "win, linux" / ["mac"] / "all" / "通用" / "powershell" -> { platforms, shell } */
function parsePlatforms(value) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(/[\s,;/|，、；]+/);
  const set = new Set();
  let shell = '';
  for (const raw of list) {
    const t = String(raw).trim().toLowerCase();
    if (!t) continue;
    if (/^(all|any|\*|cross|通用|全部|所有)$/.test(t)) PLATFORMS.forEach((p) => set.add(p));
    else if (/^(win|windows|win\d+|windows\d+|cmd|powershell|ps|pwsh)$/.test(t)) {
      set.add('windows');
      if (t === 'cmd') shell = 'cmd';
      else if (/^(powershell|ps|pwsh)$/.test(t)) shell = 'ps';
    } else if (/^(linux|ubuntu|debian|centos|rhel|redhat|fedora|suse|alpine)$/.test(t)) set.add('linux');
    else if (/^(mac|macos|osx|darwin)$/.test(t)) set.add('macos');
    else if (/^(unix|posix|bash|zsh|sh)$/.test(t)) { set.add('linux'); set.add('macos'); }
  }
  return { platforms: set.size ? PLATFORMS.filter((p) => set.has(p)) : null, shell };
}

/** Infer platforms from a heading such as "## Windows 网络" or "[Linux 排障]". */
function platformsFromHeading(s) {
  const l = s.toLowerCase();
  const set = new Set();
  let shell = '';
  if (/windows|\bwin\b|powershell|\bcmd\b/.test(l)) {
    set.add('windows');
    if (l.includes('powershell')) shell = 'ps';
    else if (/\bcmd\b/.test(l)) shell = 'cmd';
  }
  if (/linux|ubuntu|centos|debian|redhat|rhel/.test(l)) set.add('linux');
  if (/macos|\bmac\b|osx|苹果/.test(l)) set.add('macos');
  return set.size ? { platforms: PLATFORMS.filter((p) => set.has(p)), shell } : null;
}

const WIN_FIRST = new Set(('ipconfig netsh tasklist taskkill tracert pathping robocopy findstr wevtutil gpupdate gpresult ' +
  'dsregcmd nltest certutil icacls takeown mstsc wmic reg systeminfo sc schtasks winget sfc dism chkdsk cmdkey klist ' +
  'quser qwinsta runas net getmac nbtstat pktmon w32tm diskpart bcdedit powercfg manage-bde').split(' '));
const LINUX_FIRST = new Set(('systemctl journalctl apt apt-get yum dnf rpm dpkg ip ss iptables nft firewall-cmd ufw ' +
  'nmcli ethtool lsblk lscpu free useradd usermod getenforce setenforce resolvectl hostnamectl timedatectl').split(' '));
const MAC_FIRST = new Set(('brew networksetup scutil defaults launchctl pbcopy pbpaste diskutil sw_vers dscacheutil ' +
  'mdfind softwareupdate pmset caffeinate system_profiler xattr dscl').split(' '));
const PS_VERB = /^(Get|Set|New|Remove|Test|Start|Stop|Restart|Invoke|Resolve|Clear|Enable|Disable|Add|Import|Export|Select|Where|Out|Format|Enter|Update|Install|Uninstall|Write|Read|Show|Unlock|Search|Rename|Copy|Move|Expand|Compress|Measure|Sort|ConvertTo|ConvertFrom)-[A-Za-z]\w*$/i;

/** Best-effort platform guess from the first word of a command. Returns null when unsure. */
function guessPlatforms(cmd) {
  const words = cmd.trim().split(/\s+/);
  let first = words[0] === 'sudo' ? words[1] || '' : words[0] || '';
  if (PS_VERB.test(first)) return { platforms: ['windows'], shell: 'ps' };
  first = first.toLowerCase().replace(/\.exe$/, '');
  if (WIN_FIRST.has(first)) return { platforms: ['windows'], shell: '' };
  if (LINUX_FIRST.has(first)) return { platforms: ['linux'], shell: '' };
  if (MAC_FIRST.has(first)) return { platforms: ['macos'], shell: '' };
  return null;
}

/**
 * Normalize one raw record (object with any alias keys, array tuple, or bare string).
 * ctx may carry defaults from a heading: { cat, platforms, shell }.
 */
function normalizeItem(raw, ctx = {}) {
  let obj = raw;
  if (typeof raw === 'string') obj = { cmd: raw };
  else if (Array.isArray(raw)) obj = Object.fromEntries(raw.map((v, i) => [DEFAULT_COLUMNS[i] || `x${i}`, v]));
  if (!obj || typeof obj !== 'object') return null;

  const f = {};
  for (const [k, v] of Object.entries(obj)) {
    const name = fieldOf(k);
    if (name && f[name] === undefined) f[name] = v;
  }
  const cmd = cleanMulti(f.cmd);
  if (!cmd) return null;

  let { platforms, shell } = parsePlatforms(f.platform ?? '');
  if (!platforms && ctx.platforms) { platforms = ctx.platforms; shell = shell || ctx.shell || ''; }
  if (!platforms) {
    const g = guessPlatforms(cmd);
    if (g) { platforms = g.platforms; shell = shell || g.shell; }
  }
  if (!platforms) platforms = [...PLATFORMS];
  const shellRaw = clean(f.shell).toLowerCase();
  if (shellRaw) shell = /^(ps|powershell|pwsh)$/.test(shellRaw) ? 'ps' : shellRaw.slice(0, 16);

  return {
    cmd,
    desc: clean(f.desc),
    en: clean(f.en),
    platforms,
    shell,
    cat: clean(f.cat) || ctx.cat || DEFAULT_CAT,
    tags: toTags(f.tags),
    note: clean(f.note),
  };
}

// ---------------------------------------------------------------- JSON

function parseJSON(text) {
  const data = JSON.parse(stripBom(text));
  const items = [];
  let skipped = 0;
  const add = (raw, ctx) => {
    const it = normalizeItem(raw, ctx);
    if (it) items.push(it); else skipped++;
  };

  if (data && !Array.isArray(data) && Array.isArray(data.groups)) {
    // Same shape as the built-in library files.
    const base = parsePlatforms(data.platforms || '');
    for (const g of data.groups) {
      const p = g.platforms ? parsePlatforms(g.platforms) : base;
      const ctx = { cat: clean(g.cat), platforms: p.platforms, shell: clean(g.shell) || p.shell };
      for (const raw of g.items || []) {
        if (Array.isArray(raw)) {
          const [cmd, desc, en, tags, note] = raw;
          add({ cmd, desc, en, tags, note: note || g.note }, ctx);
        } else add(raw, ctx);
      }
    }
    return { items, skipped };
  }

  const list = Array.isArray(data) ? data : data && (data.commands || data.items || data.cmds);
  if (!Array.isArray(list)) throw codedError('JSON_SHAPE', 'JSON must be an array, or an object with a "commands" array');
  for (const raw of list) add(raw, {});
  return { items, skipped };
}

// ---------------------------------------------------------------- CSV / TSV

function detectDelimiter(line) {
  let tabs = 0, commas = 0, semis = 0, q = false;
  for (const c of line) {
    if (c === '"') q = !q;
    else if (!q) {
      if (c === '\t') tabs++;
      else if (c === ',') commas++;
      else if (c === ';') semis++;
    }
  }
  if (tabs) return '\t';
  if (commas) return ',';
  if (semis) return ';';
  return ',';
}

function csvRows(text, delim) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
      } else field += c;
    } else if (c === '"' && field === '') q = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function parseCSV(text) {
  text = stripBom(text);
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const rows = csvRows(text, detectDelimiter(firstLine));
  if (!rows.length) return { items: [], skipped: 0 };

  let columns = DEFAULT_COLUMNS;
  const headerFields = rows[0].map(fieldOf);
  if (headerFields.includes('cmd')) {
    columns = headerFields;
    rows.shift();
  }
  const items = [];
  let skipped = 0;
  for (const row of rows) {
    if (!row.some((c) => c.trim())) continue;
    const obj = {};
    row.forEach((v, i) => { if (columns[i] && obj[columns[i]] === undefined) obj[columns[i]] = v; });
    const it = normalizeItem(obj);
    if (it) items.push(it); else skipped++;
  }
  return { items, skipped };
}

// ---------------------------------------------------------------- TXT / Markdown

const HAN = '\\u3400-\\u9fff\\uf900-\\ufaff';
const RE_STARTS_CJK = new RegExp(`^[${HAN}\\u3000-\\u303f\\uff00-\\uffef【「『（]`);
const RE_DESC_COLON_CMD = new RegExp(`^([${HAN}][^:：]*?)\\s*[:：]\\s*([\\x21-\\x7e].*)$`);
const RE_CMD_SPACES_DESC = new RegExp(`^(.*?[\\x21-\\x7e])\\s{2,}([${HAN}].*)$`);
const RE_CMD_DASH_DESC = new RegExp(`^(.*?[\\x21-\\x7e])\\s+[-–—]{1,2}\\s+([${HAN}].*)$`);

function isDescriptionLine(s) {
  if (RE_STARTS_CJK.test(s)) return true;
  if (/：$/.test(s)) return true;
  // "Check open ports:" — but not "cd C:" or "net use Z:".
  // One quantifier only: the old `[..]*\s[..]*` form backtracked quadratically (security.md #59).
  return /^[A-Za-z][\w'’ ,()-]*[a-z)]:$/.test(s) && /\s/.test(s) && !/\b[A-Za-z]:$/.test(s);
}

/**
 * Line-oriented format for sticky-note style text.
 *   mode 'md' : "# Heading" = category, ``` fences hold commands, "# xx" inside fences = description.
 *   mode 'txt': "[分类]" = category, "# xx" / "REM xx" / "// xx" = description for the next command.
 * Description styles: a CJK-only line before the command, "说明：命令", "命令  # 说明",
 * "命令<TAB>说明", "命令  中文说明", "命令 - 中文说明".
 */
function parseText(text, mode = 'txt') {
  text = stripBom(text);
  const lines = text.split(/\r\n|\r|\n/);
  const nonEmpty = lines.filter((l) => l.trim());
  if (nonEmpty.length && nonEmpty.every((l) => l.includes('\t'))) return parseCSV(text);

  const items = [];
  let skipped = 0;
  let cat = '', heading = null, pending = '', fence = false;
  const push = (cmd, desc) => {
    const it = normalizeItem({ cmd, desc: desc || pending }, { cat, platforms: heading?.platforms, shell: heading?.shell });
    if (it) items.push(it);
    pending = '';
  };
  const setCat = (name) => { cat = name.trim(); heading = platformsFromHeading(cat); pending = ''; };

  for (const raw of lines) {
    if (raw.length > MAX_LINE) { skipped++; pending = ''; continue; }
    const line = raw.trim();
    if (/^(```|~~~)/.test(line)) { fence = !fence; continue; }
    if (!line) { if (!fence) pending = ''; continue; }
    let m;
    if (!fence && mode === 'md' && (m = line.match(/^#{1,6}\s+(.+?)\s*#*$/))) { setCat(m[1]); continue; }
    if (!fence && mode !== 'md' && (m = line.match(/^[[【](.+?)[\]】]$/))) { setCat(m[1]); continue; }
    if ((m = line.match(/^(?:#(?!!)|\/\/|::|REM\s)\s*(.*)$/i))) { if (m[1]) pending = m[1]; continue; }

    const body = fence ? line : line.replace(/^(?:[-*+•·]\s+|\d+[.)]\s+|\d+、\s*)/, '');
    if (!body) continue;
    if (!fence) {
      if ((m = body.match(RE_DESC_COLON_CMD))) { push(m[2], m[1]); continue; }
      if (isDescriptionLine(body)) { pending = body.replace(/\s*[:：]$/, ''); continue; }
    }
    let cmd = body, desc = '';
    if ((m = body.match(/^(.*?\S)\t+(.+)$/))) [, cmd, desc] = m;
    else if ((m = body.match(/^(.*?\S)\s+#\s+(.+)$/))) [, cmd, desc] = m;
    else if ((m = body.match(RE_CMD_SPACES_DESC))) [, cmd, desc] = m;
    else if ((m = body.match(RE_CMD_DASH_DESC))) [, cmd, desc] = m;
    push(cmd, desc);
  }
  return { items, skipped };
}

// ---------------------------------------------------------------- entry points

function parseByName(name, text) {
  const ext = (String(name).match(/\.([^.\\/]+)$/) || [])[1]?.toLowerCase() || '';
  if (ext === 'json') return parseJSON(text);
  if (ext === 'csv' || ext === 'tsv') return parseCSV(text);
  if (ext === 'md' || ext === 'markdown') return parseText(text, 'md');
  return parseText(text, 'txt');
}

function parseClipboard(text) {
  const s = String(text || '');
  if (s.length > MAX_TEXT_CHARS) throw codedError('TEXT_TOO_BIG', 'Text is larger than 5 MB; save it as a file and import that');
  const t = stripBom(s).trim();
  if (!t) return { items: [], skipped: 0 };
  if (/^[[{]/.test(t)) {
    try { return parseJSON(t); } catch { /* not JSON, fall through */ }
  }
  const first = t.split(/\r?\n/, 1)[0];
  const delim = detectDelimiter(first);
  if (csvRows(first, delim)[0]?.map(fieldOf).includes('cmd')) return parseCSV(t);
  return parseText(t, /^(```|~~~)/m.test(t) ? 'md' : 'txt');
}

// ---------------------------------------------------------------- grid (fill-in table)

/** Columns of the fill-in table, in display order. Every one is optional; rows without a command are skipped. */
const GRID_COLUMNS = ['cmd', 'desc', 'platform', 'cat', 'tags', 'note'];
const MAX_GRID_ROWS = 2000;
const MAX_GRID_COLS = 20;

/**
 * Tab-separated text as Excel puts it on the clipboard: a cell starting with " is quoted ("" = ", may hold tabs and
 * line breaks) only when its closing quote is followed by a tab, a line break or the end; otherwise the quote is kept
 * as typed (e.g. "C:\Program Files\x.exe" /s). The quote search is bounded, so the cost stays linear (security.md #59).
 */
function tsvRows(text, maxRows) {
  const rows = [];
  const n = text.length;
  let row = [];
  let i = 0;
  let scanned = 0; // text before this was already searched by a quote scan that failed: don't search it again
  for (;;) {
    let field = null;
    if (text[i] === '"' && i >= scanned) {
      const limit = Math.min(n, i + 2 * MAX_FIELD + 2);
      let v = '';
      let j = i + 1;
      while (j < limit) {
        const k = text.indexOf('"', j);
        if (k === -1 || k >= limit) { j = limit; break; }
        if (text[k + 1] === '"') { v += text.slice(j, k + 1); j = k + 2; continue; }
        const next = text[k + 1];
        if (next === undefined || next === '\t' || next === '\n') { field = v + text.slice(j, k); i = k + 1; }
        j = k + 1;
        break;
      }
      if (field === null) scanned = j;
    }
    if (field === null) {
      let k = i;
      while (k < n && text[k] !== '\t' && text[k] !== '\n') k++;
      field = text.slice(i, k);
      i = k;
    }
    if (row.length < MAX_GRID_COLS) row.push(field);
    if (i >= n) { rows.push(row); break; }
    if (text[i] === '\n') {
      rows.push(row);
      row = [];
      if (rows.length >= maxRows) break;
    }
    i++;
  }
  return rows;
}

/**
 * Text pasted into the fill-in table -> cells. Tab-separated text (copied from Excel) fills several columns;
 * any other text puts one line in each row. A first row naming the columns (cmd / 命令 / desc / 说明 …) is used
 * to place the columns and is not returned as data.
 * Returns { rows: string[][], columns: (field|null)[] | null, truncated }.
 */
function splitPaste(text) {
  const s = String(text ?? '');
  if (s.length > MAX_TEXT_CHARS) throw codedError('TEXT_TOO_BIG', 'Text is larger than 5 MB; save it as a file and import that');
  const t = stripBom(s).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  if (!t.trim()) return { rows: [], columns: null, truncated: false };
  let rows = t.includes('\t') ? tsvRows(t, MAX_GRID_ROWS + 1) : t.split('\n', MAX_GRID_ROWS + 1).map((l) => [l]);
  let columns = null;
  const head = rows[0].map(fieldOf);
  if (head.includes('cmd')) {
    columns = head.map((f) => (GRID_COLUMNS.includes(f) ? f : null));
    rows = rows.slice(1);
  }
  const truncated = rows.length > MAX_GRID_ROWS;
  if (truncated) rows = rows.slice(0, MAX_GRID_ROWS);
  return { rows: rows.map((r) => r.map((c) => stripHidden(c).slice(0, MAX_FIELD))), columns, truncated };
}

/**
 * Rows from the fill-in table ({ cmd, desc, platform, cat, tags, note }, all optional) -> { items, skipped }.
 * A row may also carry `en`, an English description kept from an edited command but not shown as a column.
 */
function parseRows(rows) {
  if (!Array.isArray(rows)) return { items: [], skipped: 0 };
  if (rows.length > MAX_GRID_ROWS) throw codedError('TOO_MANY_ROWS', `More than ${MAX_GRID_ROWS} rows`);
  const items = [];
  let skipped = 0;
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;
    const obj = {};
    for (const f of [...GRID_COLUMNS, 'en']) obj[f] = Object.hasOwn(r, f) && typeof r[f] === 'string' ? r[f] : '';
    if (!GRID_COLUMNS.some((f) => obj[f].trim())) continue; // blank row (a leftover `en` alone doesn't count)
    const it = normalizeItem(obj);
    if (it) items.push(it); else skipped++;
  }
  return { items, skipped };
}

/** Platform cell text that parsePlatforms reads back to the same platforms and shell. */
function platformText(platforms, shell) {
  const p = Array.isArray(platforms) ? platforms : [];
  const sh = shell === 'ps' ? 'powershell' : shell === 'cmd' ? 'cmd' : '';
  if (PLATFORMS.every((x) => p.includes(x))) return sh ? `all ${sh}` : 'all';
  return p.map((x) => (x === 'windows' ? sh || 'windows' : x === 'macos' ? 'mac' : x)).join(' ');
}

/** A saved command -> a fill-in table row, for editing. parseRows(itemToRow(it)) gives the command back. */
function itemToRow(it) {
  const desc = it.desc || it.en || '';
  return {
    cmd: it.cmd || '',
    desc,
    platform: platformText(it.platforms, it.shell),
    cat: it.cat === DEFAULT_CAT ? '' : it.cat || '',
    tags: (it.tags || []).join(' '),
    note: it.note || '',
    en: it.desc ? it.en || '' : '', // English-only commands show it as the description instead
  };
}

/** Decode file bytes: UTF-8 (with/without BOM), UTF-16, or GBK/GB18030 (Excel's default CSV on Chinese Windows). */
function decodeBuffer(buf) {
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return buf.subarray(3).toString('utf8');
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le');
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const b = Buffer.from(buf.subarray(2, 2 + ((buf.length - 2) & ~1)));
    return b.swap16().toString('utf16le');
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { /* not UTF-8 */ }
  try { return new TextDecoder('gb18030').decode(buf); } catch { /* ICU without gb18030 */ }
  return buf.toString('latin1');
}

const TEMPLATE_CSV = [
  'cmd,desc,platform,category,tags,note',
  'ipconfig /all,查看网卡配置（示例）,windows,网络,ip dns,',
  'ss -tulpn,查看监听端口（示例）,linux,网络,端口 port,',
  '"curl -vk https://<host>",测试 HTTPS 连通（示例）,all,网络,http tls,尖括号里的内容是要替换的参数',
].join('\r\n') + '\r\n';

const TEMPLATE_CSV_EN = [
  'cmd,desc,platform,category,tags,note',
  'ipconfig /all,Show adapter configuration (example),windows,Network,ip dns,',
  'ss -tulpn,List listening ports (example),linux,Network,port,',
  '"curl -vk https://<host>",Test HTTPS connectivity (example),all,Network,http tls,Text in angle brackets is a parameter to replace',
].join('\r\n') + '\r\n';

module.exports = {
  PLATFORMS,
  MAX_TEXT_CHARS,
  parsePlatforms,
  guessPlatforms,
  normalizeItem,
  parseJSON,
  parseCSV,
  parseText,
  parseByName,
  parseClipboard,
  GRID_COLUMNS,
  MAX_GRID_ROWS,
  splitPaste,
  parseRows,
  itemToRow,
  decodeBuffer,
  TEMPLATE_CSV,
  TEMPLATE_CSV_EN,
};

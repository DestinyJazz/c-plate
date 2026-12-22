// Regenerates the README screenshots and demo GIFs in docs/images/.
// Usage: npm run readme-media [-- <name filter>]   (needs Python with Pillow for the GIFs)
//   e.g. npm run readme-media -- table-dark   only redoes the files whose name contains "table-dark"
//
// Each capture starts the app in dev mode with its own temporary data folder and sample
// commands, runs a script in the window (CPLATE_SNAPSHOT_JS), and saves a screenshot
// (CPLATE_SNAPSHOT). Nothing touches your real data or clipboard.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const filter = process.argv[2] || '';
const specs = require('./specs').specs.filter((s) => s.out.includes(filter));
if (!specs.length) { console.error(`no capture matches "${filter}"`); process.exit(1); }

const project = path.resolve(__dirname, '../..');
const { parseRows } = require(path.join(project, 'lib/importers.js'));
const electron = require('electron');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'c-plate-media-'));
const frames = path.join(work, 'frames');
fs.mkdirSync(frames);

const MINE = {
  zh: { name: '运维常用', rows: [
    { cmd: 'docker compose logs -f --tail 100 <service>', desc: '跟踪某个服务最近的日志', cat: '容器' },
    { cmd: 'kubectl rollout restart deploy/<name> -n <ns>', desc: '滚动重启部署', cat: '容器' },
    { cmd: 'ssh -L 8080:localhost:80 <user>@<host>', desc: '把远程的 80 端口转发到本机 8080', cat: '网络' },
    { cmd: 'journalctl -u <service> --since "1 hour ago"', desc: '查看服务最近一小时的日志', cat: '日志' },
  ] },
  en: { name: 'Ops', rows: [
    { cmd: 'docker compose logs -f --tail 100 <service>', desc: 'Follow recent logs of a service', cat: 'Containers' },
    { cmd: 'kubectl rollout restart deploy/<name> -n <ns>', desc: 'Rolling restart of a deployment', cat: 'Containers' },
    { cmd: 'ssh -L 8080:localhost:80 <user>@<host>', desc: 'Forward remote port 80 to local port 8080', cat: 'Network' },
    { cmd: 'journalctl -u <service> --since "1 hour ago"', desc: 'Service logs from the last hour', cat: 'Logs' },
  ] },
};

let failed = 0;
for (const s of specs) {
  const ud = path.join(work, path.basename(s.out, '.png'));
  fs.mkdirSync(ud);
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({
    lang: s.lang, theme: s.theme || 'light', closeHintShown: true, hotkey: 'Control+Alt+K',
    bounds: { x: 60, y: 60, width: s.width, height: s.height },
  }));
  if (s.mine) {
    const { items } = parseRows(MINE[s.mine].rows);
    fs.writeFileSync(path.join(ud, 'user-commands.json'), JSON.stringify({ version: 1, sources: [{
      id: 'sample', name: MINE[s.mine].name, importedAt: '2026-12-20T09:30:00.000Z', items }] }));
  }
  const out = path.join(frames, s.out);
  const r = spawnSync(electron, ['.'], {
    cwd: project, encoding: 'utf8', timeout: 60000,
    env: { ...process.env, CPLATE_USER_DATA: ud, CPLATE_SNAPSHOT: out, CPLATE_SNAPSHOT_JS: s.js },
  });
  const ok = fs.existsSync(out);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${s.out}${ok ? '' : `\n${r.stdout}${r.stderr}`}`);
}
if (failed) {
  console.error(`${failed} capture(s) failed; docs/images not changed. Frames: ${frames}`);
  process.exit(1);
}

const py = spawnSync(process.platform === 'win32' ? 'python' : 'python3',
  ['-I', path.join(__dirname, 'make_media.py'), frames, path.join(project, 'docs/images')], { stdio: 'inherit' });
if (py.status !== 0) {
  console.error(`make_media.py failed. Frames kept in ${frames}`);
  process.exit(1);
}
fs.rmSync(work, { recursive: true, force: true });

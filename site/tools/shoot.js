// Dev-only: full-page screenshots of the built site, to check the design.
// Usage: npx electron site/tools/shoot.js <out dir> [path ...]   (build the site first)
// Serves site/dist on a random localhost port; nothing leaves this machine.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow } = require('electron');

const DIST = path.resolve(__dirname, '../dist');
const [outDir, ...paths] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const PAGES = paths.length ? paths : ['/', '/windows/network/'];
const WIDTHS = [1440, 390];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.gif': 'image/gif', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml' };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(DIST, p);
    if (!file.startsWith(DIST) || !fs.existsSync(file)) {
      res.writeHead(404, { 'content-type': TYPES['.html'], connection: 'close' });
      return res.end(fs.readFileSync(path.join(DIST, '404.html')));
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', connection: 'close' });
    res.end(fs.readFileSync(file));
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

process.on('unhandledRejection', (e) => { console.error(e); app.exit(1); });

app.whenReady().then(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  fs.mkdirSync(outDir, { recursive: true });
  // One window for everything: destroying offscreen windows can take Electron's network service down with them.
  const win = new BrowserWindow({ width: 1440, height: 900, show: false, webPreferences: { sandbox: true, offscreen: true } });
  win.webContents.on('console-message', (e) => { if (!/Security Warning/.test(e.message)) console.log(`[page] ${e.message}`); });
  for (const p of PAGES) {
    for (const w of WIDTHS) {
      win.setContentSize(w, 900);
      console.log(`load ${p} @${w}`);
      await win.loadURL(base + p);
      await new Promise((r) => setTimeout(r, 900));
      const h = await win.webContents.executeJavaScript('Math.min(document.documentElement.scrollHeight, 12000)');
      win.setContentSize(w, h);
      await new Promise((r) => setTimeout(r, 500));
      const img = await win.webContents.capturePage();
      const name = `${p.replace(/\W+/g, '_').replace(/^_|_$/g, '') || 'home'}-${w}.png`;
      fs.writeFileSync(path.join(outDir, name), img.toPNG());
      console.log(`${name} ${w}x${h}`);
    }
  }
  win.destroy();
  server.close();
  app.quit();
});

#!/usr/bin/env node
// Builds the C-Plate website into site/dist (or the folder given to build()).
// Zero dependencies: plain Node. Command data comes from the app's own library (data/builtin).
//   node site/build.js                 → site/dist, for https://c-plate.poetreex.com
//   SITE_URL=https://example.com node site/build.js
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const { loadBuiltin } = require(path.join(ROOT, 'lib/library.js'));
const { REPO, DOWNLOAD, PLATFORMS, CATS, TOOLS, PLATFORM_INTRO, T } = require('./src/content');
const { guide } = require('./src/guide');
const { own } = require('./src/own');
const tpl = require('./src/templates');

const DEFAULT_SITE = 'https://c-plate.poetreex.com';
const MIN_PAGE = 5; // a platform/category with fewer commands is listed on the platform page instead
const TOOL_SLUGS = ['git', 'docker', 'kubernetes'];
const LANGS = ['en', 'zh'];
const PLATFORM_ORDER = ['windows', 'linux', 'macos'];
const DEMO_QUERIES = { en: ['port listen', 'flush dns', 'disk space', 'restart service'], zh: ['端口 监听', 'dns 缓存', '磁盘 空间', '重启 服务'] };

/** "网络 Network" → { zh: "网络", en: "Network", slug: "network" }; "Git" → both "Git". */
function splitCat(cat) {
  const m = /^(.*[^\x00-\x7f])\s+([A-Za-z].*)$/.exec(cat);
  const zh = m ? m[1].trim() : cat;
  const en = m ? m[2].trim() : cat;
  return { zh, en, slug: en.toLowerCase().replace(/[^a-z0-9]+/g, '-') };
}

function lastModified() {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'data/builtin', 'site'], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  } catch { /* not a git checkout */ }
  return new Date().toISOString().slice(0, 10);
}

function gifSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
}

const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);

/** Simple demo search: every word must appear in the command, either description or the tags. */
function demoSearch(items, q, lang) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = items.filter((it) => {
    const hay = `${it.cmd} ${it.desc} ${it.en} ${it.tags.join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  return hits.slice(0, 4).map((it) => ({ cmd: it.cmd, desc: tpl.descOf(it, lang), badges: tpl.badgeList(it) }));
}

function build({ outDir = path.join(__dirname, 'dist'), site = process.env.SITE_URL || DEFAULT_SITE } = {}) {
  site = site.replace(/\/+$/, '');
  const items = loadBuiltin(path.join(ROOT, 'data/builtin'));
  const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
  const lastmod = lastModified();

  // ---------------------------------------------------------------- page model
  for (const it of items) it.c = splitCat(it.cat);
  const catOrder = [...new Map(items.map((it) => [it.c.slug, it.c])).values()];
  const tools = TOOL_SLUGS.map((slug) => {
    const c = catOrder.find((x) => x.slug === slug);
    return { slug, c, items: items.filter((it) => it.c.slug === slug), path: `/${slug}/` };
  });
  const platforms = PLATFORM_ORDER.map((p) => {
    const cats = catOrder.filter((c) => !TOOL_SLUGS.includes(c.slug)).map((c) => ({
      c, items: items.filter((it) => it.c.slug === c.slug && it.platforms.includes(p)),
    })).filter((x) => x.items.length);
    const pages = cats.filter((x) => x.items.length >= MIN_PAGE && x.c.slug !== 'misc').map((x) => ({ ...x, path: `/${p}/${x.c.slug}/` }));
    const small = cats.filter((x) => !pages.includes(x) && !pages.some((pg) => pg.c.slug === x.c.slug));
    const count = items.filter((it) => it.platforms.includes(p) && !TOOL_SLUGS.includes(it.c.slug)).length;
    return { p, name: PLATFORMS[p].en, path: `/${p}/`, pages, small, count };
  });

  const catName = (c, lang) => (lang === 'en' ? c.en : c.zh);
  const cheatLinks = (lang) => [
    ...platforms.map((pl) => ({ name: T[lang].platformH1(pl.name), href: tpl.url(lang, pl.path) })),
    ...tools.map((tl) => ({ name: T[lang].toolH1(tl.c.en), href: tpl.url(lang, tl.path) })),
  ];
  const libraryCards = (lang) => [
    ...platforms.map((pl) => ({ name: T[lang].platformH1(pl.name), count: T[lang].commandsN(pl.count), desc: PLATFORM_INTRO[pl.p][lang], href: tpl.url(lang, pl.path) })),
    ...tools.map((tl) => ({ name: T[lang].toolH1(tl.c.en), count: T[lang].commandsN(tl.items.length), desc: TOOLS[tl.slug][lang], href: tpl.url(lang, tl.path) })),
  ];

  const demo = {};
  for (const lang of LANGS) {
    demo[lang] = DEMO_QUERIES[lang].map((q) => ({ q, results: demoSearch(items, q, lang) }));
    for (const d of demo[lang]) if (!d.results.length) throw new Error(`demo query "${d.q}" finds nothing`);
  }

  // ---------------------------------------------------------------- assets
  fs.rmSync(outDir, { recursive: true, force: true });
  const A = path.join(outDir, 'assets');
  fs.mkdirSync(path.join(A, 'img'), { recursive: true });
  const STATIC = path.join(__dirname, 'static');
  for (const f of fs.readdirSync(STATIC)) {
    const to = f === 'favicon.ico' ? path.join(outDir, f) : path.join(A, f);
    fs.copyFileSync(path.join(STATIC, f), to);
  }
  fs.copyFileSync(path.join(ROOT, 'assets/icon.png'), path.join(A, 'icon.png'));
  const gif = {};
  for (const lang of LANGS) {
    const src = path.join(ROOT, `docs/images/${lang}-demo.gif`);
    fs.copyFileSync(src, path.join(A, `img/${lang}-demo.gif`));
    gif[lang] = gifSize(src);
    fs.copyFileSync(path.join(ROOT, `docs/images/${lang}-table-dark.png`), path.join(A, `img/${lang}-table-dark.png`));
  }
  const assets = {
    css: `/assets/style.css?v=${hash(fs.readFileSync(path.join(A, 'style.css')))}`,
    js: `/assets/app.js?v=${hash(fs.readFileSync(path.join(A, 'app.js')))}`,
  };
  const ctx = { site, assets, version, cheatLinks, libraryCards, demo, gif };

  // ---------------------------------------------------------------- structured data
  const author = { '@type': 'Person', '@id': `${site}/#author`, name: 'DestinyJazz', url: 'https://github.com/DestinyJazz' };
  const appLd = (lang) => ({
    '@type': 'SoftwareApplication',
    '@id': `${site}/#app`,
    name: 'C-Plate',
    alternateName: 'C-Plate 命令速查',
    description: T[lang].homeDesc,
    applicationCategory: 'DeveloperApplication',
    applicationSubCategory: 'Command-line reference',
    operatingSystem: 'Windows 10, Windows 11',
    softwareVersion: version,
    downloadUrl: DOWNLOAD,
    installUrl: DOWNLOAD,
    url: `${site}${tpl.url(lang, '/')}`,
    image: `${site}/assets/icon.png`,
    screenshot: `${site}/assets/img/${lang}-demo.gif`,
    license: 'https://www.apache.org/licenses/LICENSE-2.0',
    isAccessibleForFree: true,
    featureList: T[lang].features.map(([, h, d]) => `${h}: ${d}`),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    author: { '@id': `${site}/#author` },
    codeRepository: REPO,
    inLanguage: ['en', 'zh-Hans'],
    sameAs: [REPO],
  });
  const articleLd = (lang, p, title, desc) => ({
    '@type': 'TechArticle',
    headline: title,
    description: desc,
    inLanguage: T[lang].htmlLang,
    dateModified: lastmod,
    url: site + tpl.url(lang, p),
    author: { '@id': `${site}/#author` },
    publisher: { '@id': `${site}/#author` },
    isPartOf: { '@id': `${site}/#website` },
    about: { '@id': `${site}/#app` },
  });
  const websiteLd = (lang) => ({ '@type': 'WebSite', '@id': `${site}/#website`, name: 'C-Plate', url: `${site}/`, inLanguage: ['en', 'zh-Hans'], publisher: { '@id': `${site}/#author` } });

  // ---------------------------------------------------------------- pages
  const written = [];
  const write = (lang, p, html) => {
    const file = path.join(outDir, tpl.url(lang, p), 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    written.push({ lang, path: p, file });
  };
  const exampleList = (list, lang) => list.slice(0, 3).map((it) => `<code>${tpl.esc(it.cmd)}</code>`).join(lang === 'en' ? ', ' : '、');
  // Short commands make readable examples; long ones would push the description past what search results show.
  const plainExamples = (list) => (list.filter((it) => it.cmd.length <= 30).slice(0, 2).map((it) => it.cmd).join(', ') || list[0].cmd.slice(0, 30));

  for (const lang of LANGS) {
    const t = T[lang];
    const home = t.home;

    // Home
    write(lang, '/', tpl.layout(ctx, lang, {
      path: '/', title: t.homeTitle, desc: t.homeDesc, bodyClass: 'home',
      body: tpl.homeBody(ctx, lang),
      jsonld: [websiteLd(lang), appLd(lang), author, {
        '@type': 'FAQPage',
        mainEntity: t.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      }],
    }));

    // Platform pages and their category pages
    for (const pl of platforms) {
      const pName = PLATFORMS[pl.p][lang];
      for (const pg of pl.pages) {
        const cName = catName(pg.c, lang);
        const title = `${t.catTitle(pName, cName, pg.items.length)}`;
        const desc = t.catDesc(pName, cName, pg.items.length, plainExamples(pg.items));
        const trail = [[home, '/'], [t.platformH1(pName), pl.path], [cName, pg.path]];
        const intro = [tpl.esc(CATS[pg.c.slug][lang].replace(/\{p\}/g, pName)),
          t.includes(exampleList(pg.items, lang), pg.items.length - 3, pg.items.length)];
        if (pl.p === 'windows') {
          const nc = pg.items.filter((it) => it.shell === 'cmd').length;
          const np = pg.items.filter((it) => it.shell === 'ps').length;
          if (nc && np) intro.push(tpl.esc(t.shellMix(nc, np)));
        }
        const related = [
          ...pl.pages.filter((o) => o !== pg).map((o) => ({ name: t.catH1(pName, catName(o.c, lang)), count: t.commandsN(o.items.length), href: tpl.url(lang, o.path) })),
          ...platforms.filter((o) => o !== pl).flatMap((o) => o.pages.filter((x) => x.c.slug === pg.c.slug)
            .map((x) => ({ name: t.catH1(PLATFORMS[o.p][lang], catName(x.c, lang)), count: t.commandsN(x.items.length), href: tpl.url(lang, x.path) }))),
        ];
        write(lang, pg.path, tpl.layout(ctx, lang, {
          path: pg.path, title: `${title} | C-Plate`, desc, ogType: 'article',
          body: tpl.sheetBody(lang, { trail, h1: t.catH1(pName, cName), intro, items: pg.items, related }),
          jsonld: [articleLd(lang, pg.path, title, desc), tpl.breadcrumbLd(site, lang, trail)],
        }));
      }
      const catsText = pl.pages.slice(0, 5).map((pg) => catName(pg.c, lang)).join(lang === 'en' ? ', ' : '、');
      const title = t.platformTitle(pName, pl.count);
      const desc = t.platformDesc(pName, pl.count, catsText);
      const trail = [[home, '/'], [t.platformH1(pName), pl.path]];
      write(lang, pl.path, tpl.layout(ctx, lang, {
        path: pl.path, title: `${title} | C-Plate`, desc,
        body: tpl.platformBody(lang, {
          trail, h1: t.platformH1(pName), intro: PLATFORM_INTRO[pl.p][lang],
          cards: pl.pages.map((pg) => ({ name: catName(pg.c, lang), count: t.commandsN(pg.items.length), desc: CATS[pg.c.slug][lang].replace(/\{p\}/g, pName), href: tpl.url(lang, pg.path) })),
          smallSections: pl.small.map((x) => ({ id: x.c.slug, title: t.catH1(pName, catName(x.c, lang)), intro: CATS[x.c.slug][lang].replace(/\{p\}/g, pName), items: x.items })),
          tools: tools.map((tl) => ({ name: t.toolH1(tl.c.en), count: t.commandsN(tl.items.length), href: tpl.url(lang, tl.path) })),
        }),
        jsonld: [articleLd(lang, pl.path, title, desc), tpl.breadcrumbLd(site, lang, trail)],
      }));
    }

    // Cross-platform tool pages
    for (const tl of tools) {
      const title = t.toolTitle(tl.c.en, tl.items.length);
      const desc = t.toolDesc(tl.c.en, tl.items.length, plainExamples(tl.items));
      const trail = [[home, '/'], [t.toolH1(tl.c.en), tl.path]];
      write(lang, tl.path, tpl.layout(ctx, lang, {
        path: tl.path, title: `${title} | C-Plate`, desc, ogType: 'article',
        body: tpl.sheetBody(lang, {
          trail, h1: t.toolH1(tl.c.en),
          intro: [tpl.esc(TOOLS[tl.slug][lang]), t.includes(exampleList(tl.items, lang), tl.items.length - 3, tl.items.length)],
          items: tl.items,
          related: tools.filter((o) => o !== tl).map((o) => ({ name: t.toolH1(o.c.en), count: t.commandsN(o.items.length), href: tpl.url(lang, o.path) })),
        }),
        jsonld: [articleLd(lang, tl.path, title, desc), tpl.breadcrumbLd(site, lang, trail)],
      }));
    }

    // Your own commands
    const oTrail = [[home, '/'], [t.ownPageH1, '/your-own-commands/']];
    write(lang, '/your-own-commands/', tpl.layout(ctx, lang, {
      path: '/your-own-commands/', title: t.ownPageTitle, desc: t.ownPageDesc, ogType: 'article',
      body: `<div class="wrap page narrow prose">${tpl.breadcrumb(lang, oTrail)}<header class="page-head"><h1>${tpl.esc(t.ownPageH1)}</h1><p class="lead">${tpl.esc(t.ownPageLead)}</p></header>` +
        `${own[lang]({ src: `/assets/img/${lang}-table-dark.png`, w: 1200, h: 875 })}${tpl.ctaBox(lang)}</div>`,
      jsonld: [articleLd(lang, '/your-own-commands/', t.ownPageTitle, t.ownPageDesc), tpl.breadcrumbLd(site, lang, oTrail)],
    }));

    // Guide
    const gTrail = [[home, '/'], [t.guideH1, '/guide/']];
    write(lang, '/guide/', tpl.layout(ctx, lang, {
      path: '/guide/', title: `${t.guideTitle}`, desc: t.guideDesc, ogType: 'article',
      body: `<div class="wrap page narrow prose">${tpl.breadcrumb(lang, gTrail)}<header class="page-head"><h1>${tpl.esc(t.guideH1)}</h1><p class="lead">${tpl.esc(t.guideDesc)}</p></header>${guide[lang]}${tpl.ctaBox(lang)}</div>`,
      jsonld: [articleLd(lang, '/guide/', t.guideTitle, t.guideDesc), tpl.breadcrumbLd(site, lang, gTrail)],
    }));
  }

  // 404 (one page for both languages; not indexed)
  fs.writeFileSync(path.join(outDir, '404.html'), tpl.layout(ctx, 'en', {
    path: '/404', noindex: true, title: `${T.en.notFoundTitle} | C-Plate`, desc: T.en.homeDesc,
    body: `<div class="wrap page narrow center nf"><p class="kicker">404</p><h1>${tpl.esc(T.en.notFoundTitle)} · ${tpl.esc(T.zh.notFoundTitle)}</h1>` +
      `<p class="cta-row center"><a class="btn btn-primary" href="/">C-Plate</a><a class="btn btn-ghost" href="/zh/">中文首页</a></p></div>`,
  }));

  // ---------------------------------------------------------------- crawler files
  const pagesEn = written.filter((w) => w.lang === 'en');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pagesEn.flatMap((w) => LANGS.map((lang) => `  <url>
    <loc>${site}${tpl.url(lang, w.path)}</loc>
    <lastmod>${lastmod}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${site}${tpl.url('en', w.path)}"/>
    <xhtml:link rel="alternate" hreflang="zh-Hans" href="${site}${tpl.url('zh', w.path)}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${site}${tpl.url('en', w.path)}"/>
  </url>`)).join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemap);

  const bots = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'Googlebot'];
  fs.writeFileSync(path.join(outDir, 'robots.txt'),
    `# C-Plate website: everything here is public and may be indexed and cited.\nUser-agent: *\nAllow: /\n\n${bots.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n')}\n\nSitemap: ${site}/sitemap.xml\n`);

  // llms.txt (https://llmstxt.org): what C-Plate is and where everything is
  const line = (title, p, d) => `- [${title}](${site}${p}): ${d}`;
  const llms = `# C-Plate

> C-Plate is a free, open-source (Apache-2.0), fully offline command cheat sheet for Windows 10 and 11. Press Ctrl+Alt+K, type what you want to do (in English or Chinese), and copy the command. It ships with ${items.length} commands for Windows (cmd and PowerShell), Linux and macOS, plus Git, Docker and Kubernetes, and users can add their own commands from a spreadsheet-like table or by importing CSV, TXT, Markdown or JSON files.

- Download (Windows installer and portable exe): ${DOWNLOAD}
- Source code: ${REPO}
- Current version: ${version}
- Author: DestinyJazz (https://github.com/DestinyJazz)
- Privacy: the app makes no network connections and collects no data.
- The full command list as Markdown: ${site}/llms-full.txt

## Pages

${line('Home', '/', 'what C-Plate does, features, comparison with tldr, navi and SS64, FAQ')}
${line('Your own commands', '/your-own-commands/', 'adding your own commands: paste from Excel in any language, import CSV/TXT/Markdown/JSON, edit, share with a team')}
${line('Guide', '/guide/', 'shortcuts, adding your own commands, import formats, data location, privacy, verifying downloads')}
${platforms.map((pl) => [line(`${pl.name} commands`, pl.path, PLATFORM_INTRO[pl.p].en),
    ...pl.pages.map((pg) => line(`${pl.name} ${pg.c.en.toLowerCase()} commands`, pg.path, `${pg.items.length} commands`))].join('\n')).join('\n')}
${tools.map((tl) => line(`${tl.c.en} commands`, tl.path, `${tl.items.length} commands`)).join('\n')}

## Chinese (中文)

${line('C-Plate 命令速查（中文首页）', '/zh/', '中文介绍、功能、常见问题')}
${line('你自己的命令速查表', '/zh/your-own-commands/', '从 Excel 粘贴、导入文件、修改、分享给团队')}
${line('使用说明', '/zh/guide/', '快捷键、加入自己的命令、隐私')}
`;
  fs.writeFileSync(path.join(outDir, 'llms.txt'), llms);

  const plat = (it) => (it.platforms.length === 3 ? 'all' : it.platforms.join(', ')) + (it.shell ? `, ${it.shell === 'ps' ? 'PowerShell' : 'cmd'}` : '');
  const full = [`# C-Plate command library (${items.length} commands)`, '',
    `Source: ${REPO}/tree/main/data/builtin · Website: ${site}/ · Each line: command — English description / 中文说明 (platform)`, ''];
  for (const pl of platforms) {
    full.push(`## ${pl.name}`, '');
    for (const x of [...pl.pages, ...pl.small]) {
      full.push(`### ${pl.name} ${x.c.en} (${x.c.zh})`, '');
      for (const it of x.items) full.push(`- \`${it.cmd}\` — ${it.en} / ${it.desc} (${plat(it)})${it.noteEn ? ` Note: ${it.noteEn}` : ''}`);
      full.push('');
    }
  }
  for (const tl of tools) {
    full.push(`## ${tl.c.en} (all platforms)`, '');
    for (const it of tl.items) full.push(`- \`${it.cmd}\` — ${it.en} / ${it.desc}`);
    full.push('');
  }
  fs.writeFileSync(path.join(outDir, 'llms-full.txt'), full.join('\n'));

  return { outDir, site, pages: written, items: items.length };
}

if (require.main === module) {
  const r = build();
  console.log(`Built ${r.pages.length} pages (${r.items} commands) into ${path.relative(ROOT, r.outDir)} for ${r.site}`);
}

module.exports = { build, splitCat };

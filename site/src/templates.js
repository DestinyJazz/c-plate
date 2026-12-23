'use strict';
// HTML templates. Every piece of text goes through esc(); pages contain no inline scripts or styles
// (the site's CSP allows only same-origin scripts and styles; JSON-LD and the demo data are data blocks).

const { REPO, DOWNLOAD, PLATFORMS, T } = require('./content');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// JSON inside <script type="application/ld+json">: "<" can't close the tag.
const jsonBlock = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

/** Path of a page in a language: English at /, Chinese under /zh/. */
const url = (lang, p) => (lang === 'en' ? p : `/zh${p}`);

/** Command text with <placeholders> highlighted. */
function hlCmd(cmd) {
  return String(cmd).split(/(<[^<>\s][^<>]*>)/).map((part, i) => (i % 2 ? `<span class="ph">${esc(part)}</span>` : esc(part))).join('');
}

const SHELL = { cmd: 'cmd', ps: 'PowerShell' };
/** Platform and shell labels as [class, text] pairs (also sent to the demo script as data). */
function badgeList(it) {
  const p = it.platforms;
  const out = [];
  if (p.length === 3) out.push(['b-all', 'All']);
  else {
    if (p.includes('windows')) out.push(['b-win', 'Win']);
    if (p.includes('linux')) out.push(['b-linux', 'Linux']);
    if (p.includes('macos')) out.push(['b-mac', 'mac']);
  }
  if (SHELL[it.shell]) out.push(['b-shell', SHELL[it.shell]]);
  return out;
}
const badgeHtml = (list) => list.map(([c, t]) => `<span class="b ${c}">${esc(t)}</span>`).join('');
const badges = (it) => badgeHtml(badgeList(it));

const descOf = (it, lang) => (lang === 'en' ? it.en || it.desc : it.desc || it.en);
const noteOf = (it, lang) => (lang === 'en' ? it.noteEn || it.note : it.note);

function slugify(s) {
  const base = String(s).toLowerCase().replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return base || 'cmd';
}

/** The command table used on every cheat-sheet page. Row ids make each command linkable. */
function commandTable(items, lang) {
  const t = T[lang];
  const used = new Set();
  const rows = items.map((it) => {
    let id = slugify(it.cmd);
    for (let n = 2; used.has(id); n++) id = `${slugify(it.cmd)}-${n}`;
    used.add(id);
    const note = noteOf(it, lang);
    const sub = lang === 'zh' && it.en ? `<span class="en">${esc(it.en)}</span>` : '';
    return `<tr id="${id}"><td class="c"><code>${hlCmd(it.cmd)}</code>` +
      `<button class="copy" type="button" data-cmd="${esc(it.cmd)}" data-done="${esc(t.copied)}">${esc(t.copy)}</button></td>` +
      `<td class="d"><span class="main">${esc(descOf(it, lang))}</span>${sub}` +
      `${note ? `<span class="note"><span class="sr">${esc(t.note)}: </span>${esc(note)}</span>` : ''}</td>` +
      `<td class="p">${badges(it)}</td></tr>`;
  }).join('\n');
  return `<div class="tbl"><table class="cmds"><thead><tr><th scope="col">${esc(t.th[0])}</th><th scope="col">${esc(t.th[1])}</th>` +
    `<th scope="col">${esc(t.th[2])}</th></tr></thead><tbody>\n${rows}\n</tbody></table></div>`;
}

function breadcrumb(lang, trail) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${trail.map(([name, p], i) =>
    (i === trail.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${url(lang, p)}">${esc(name)}</a></li>`)).join('')}</ol></nav>`;
}

function breadcrumbLd(site, lang, trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site + url(lang, p) })),
  };
}

const ICON = (n) => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24" width="${n}" height="${n}">` +
  '<path d="M5 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
  '<path d="M13 17h6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

function downloadButton(lang, cls = '') {
  return `<a class="btn btn-primary ${cls}" href="${DOWNLOAD}">${ICON(18)}<span>${esc(T[lang].ctaDownload)}` +
    `<small class="dl-count" data-label="${esc(T[lang].ctaCount)}" hidden></small></span></a>`;
}

/** Full page. ctx: { site, assets, cheatLinks, version } from build.js. */
function layout(ctx, lang, page) {
  const t = T[lang];
  const other = t.other;
  const enPath = page.path;
  const canonical = ctx.site + url(lang, enPath);
  const og = `${ctx.site}/assets/og-${lang}.png`;
  const ld = page.jsonld?.length ? `<script type="application/ld+json">${jsonBlock({ '@context': 'https://schema.org', '@graph': page.jsonld })}</script>` : '';
  const robots = page.noindex ? '<meta name="robots" content="noindex">' : '';
  const alt = page.noindex ? '' : `<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en" href="${ctx.site + url('en', enPath)}">
<link rel="alternate" hreflang="zh-Hans" href="${ctx.site + url('zh', enPath)}">
<link rel="alternate" hreflang="x-default" href="${ctx.site + url('en', enPath)}">`;
  const otherHref = page.noindex ? url(other, '/') : url(other, enPath);
  const cheat = ctx.cheatLinks(lang);
  return `<!doctype html>
<html lang="${t.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.desc)}">
${robots}${alt}
<meta property="og:type" content="${page.ogType || 'website'}">
<meta property="og:site_name" content="C-Plate">
<meta property="og:title" content="${esc(page.title)}">
<meta property="og:description" content="${esc(page.desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'zh_CN'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(page.title)}">
<meta name="twitter:description" content="${esc(page.desc)}">
<meta name="twitter:image" content="${og}">
<meta name="theme-color" content="#16171a">
<meta name="color-scheme" content="dark">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/assets/icon.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="${ctx.assets.css}">
<script src="${ctx.assets.js}" defer></script>
${ld}
</head>
<body class="${page.bodyClass || ''}">
<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="${url(lang, '/')}" aria-label="C-Plate"><img src="/assets/icon.png" width="28" height="28" alt=""><span>C-Plate</span></a>
    <nav class="nav" aria-label="Main">
      <a href="${url(lang, '/your-own-commands/')}">${esc(t.nav.own)}</a>
      <a href="${url(lang, '/')}#library">${esc(t.nav.commands)}</a>
      <a href="${url(lang, '/guide/')}">${esc(t.nav.guide)}</a>
      <a href="${REPO}">${esc(t.nav.github)}</a>
      <a class="lang" href="${otherHref}" hreflang="${T[other].hreflang}" lang="${T[other].htmlLang}">${esc(t.otherLabel)}</a>
      <a class="btn btn-primary btn-sm" href="${DOWNLOAD}">${esc(t.nav.download)}</a>
    </nav>
  </div>
</header>
<main id="main">
${page.body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <div class="foot-brand">
      <a class="brand" href="${url(lang, '/')}"><img src="/assets/icon.png" width="24" height="24" alt=""><span>C-Plate</span></a>
      <p>${esc(t.tagline)}</p>
      <p class="muted">© 2026 <a href="https://github.com/DestinyJazz">DestinyJazz</a> · ${esc(t.footerLicense)}</p>
    </div>
    <nav aria-label="${esc(T[lang].libTitle)}"><h2>${esc(t.libTitle)}</h2><ul>${cheat.map((c) => `<li><a href="${c.href}">${esc(c.name)}</a></li>`).join('')}</ul></nav>
    <nav aria-label="C-Plate"><h2>C-Plate</h2><ul>
      <li><a href="${url(lang, '/your-own-commands/')}">${esc(t.nav.own)}</a></li>
      <li><a href="${url(lang, '/guide/')}">${esc(t.nav.guide)}</a></li>
      <li><a href="${REPO}/releases">${esc(t.footerReleases)}</a></li>
      <li><a href="${REPO}">GitHub</a></li>
      <li><a href="${url(lang, '/guide/')}#privacy">${esc(t.footerPrivacy)}</a></li>
      <li><a href="${REPO}#code-signing-policy">${esc(t.footerSigning)}</a></li>
      <li><a href="${REPO}/security/policy">${esc(t.footerSecurity)}</a></li>
    </ul></nav>
  </div>
</footer>
</body>
</html>
`;
}

// ------------------------------------------------------------------ page bodies

function ctaBox(lang) {
  const t = T[lang];
  return `<aside class="cta-box"><div><h2>${esc(t.ctaBoxTitle)}</h2><p>${esc(t.ctaBoxLead)}</p></div>${downloadButton(lang)}</aside>`;
}

function cardGrid(cards) {
  return `<ul class="cards">${cards.map((c) => `<li><a class="card" href="${c.href}"><span class="card-top"><span class="card-name">${esc(c.name)}</span>` +
    `<span class="count">${esc(c.count)}</span></span>${c.desc ? `<span class="card-desc">${esc(c.desc)}</span>` : ''}</a></li>`).join('')}</ul>`;
}

function demo(lang, demoData) {
  const t = T[lang];
  const first = demoData[0];
  const items = first.results.map((r, i) => `<li${i === 0 ? ' class="sel"' : ''}><code>${hlCmd(r.cmd)}</code><span class="dd">${esc(r.desc)}</span><span class="db">${badgeHtml(r.badges)}</span></li>`).join('');
  return `<figure class="demo" aria-label="${esc(t.demoAria)}">
  <div class="demo-bar"><img src="/assets/icon.png" width="16" height="16" alt=""><span>C-Plate</span><span class="demo-keys"><kbd>Ctrl</kbd><kbd>Alt</kbd><kbd>K</kbd></span></div>
  <div class="demo-search"><span class="demo-ico" aria-hidden="true">⌕</span><span class="demo-q">${esc(first.q)}</span><span class="caret" aria-hidden="true"></span></div>
  <ul class="demo-list">${items}</ul>
  <div class="demo-toast" aria-hidden="true" data-label="${esc(t.demoCopied)}"></div>
</figure>
<script type="application/json" id="demo-data">${jsonBlock(demoData)}</script>`;
}

function homeBody(ctx, lang) {
  const t = T[lang];
  const img = `/assets/img/${lang}-demo.gif`;
  return `<section class="hero">
  <div class="wrap hero-in">
    <div class="hero-copy">
      <p class="kicker">${esc(t.heroKicker)}</p>
      <h1><span>${esc(t.heroTitle[0])}</span> <span class="hl">${esc(t.heroTitle[1])}</span></h1>
      <p class="lead">${esc(t.heroLead)}</p>
      <ul class="hero-points">${t.heroPoints.map((x, i) => `<li${i === 1 ? ' class="star"' : ''}>${esc(x)}</li>`).join('')}</ul>
      <div class="cta-row">${downloadButton(lang, 'btn-lg')}<a class="btn btn-ghost btn-lg" href="${REPO}">${esc(t.ctaGithub)}</a></div>
      <p class="meta">${esc(t.heroMeta(ctx.version))}</p>
    </div>
    ${demo(lang, ctx.demo[lang])}
  </div>
</section>

<section class="sec own" id="own">
  <div class="wrap own-in">
    <div class="own-copy">
      <p class="kicker">${esc(t.ownKicker)}</p>
      <h2>${esc(t.ownTitle)}</h2>
      <p class="sub">${esc(t.ownLead)}</p>
      <ul class="own-points">${t.ownPoints.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ul>
      <p><a class="more" href="${url(lang, '/your-own-commands/')}">${esc(t.ownMore)} →</a></p>
    </div>
    <figure class="own-shot"><img src="/assets/img/${lang}-table-dark.png" width="1200" height="875" alt="${esc(t.ownAlt)}" loading="lazy" decoding="async"></figure>
  </div>
</section>

<section class="sec" id="see">
  <div class="wrap narrow center">
    <h2>${esc(t.seeTitle)}</h2>
    <img class="shot" src="${img}" width="600" height="${Math.round((600 * ctx.gif[lang].h) / ctx.gif[lang].w)}" alt="${esc(t.seeAlt)}" loading="lazy" decoding="async">
  </div>
</section>

<section class="sec" id="features">
  <div class="wrap">
    <h2 class="center">${esc(t.featTitle)}</h2>
    <ul class="feats">${t.features.map(([ico, h, p]) => `<li class="feat"><span class="feat-ico" aria-hidden="true">${esc(ico)}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ul>
  </div>
</section>

<section class="sec" id="library">
  <div class="wrap">
    <h2>${esc(t.libTitle)}</h2>
    <p class="sub">${esc(t.libLead)}</p>
    ${cardGrid(ctx.libraryCards(lang))}
  </div>
</section>

<section class="sec" id="how">
  <div class="wrap">
    <h2 class="center">${esc(t.stepsTitle)}</h2>
    <ol class="steps">${t.steps.map(([h, p], i) => `<li><span class="step-n">0${i + 1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ol>
  </div>
</section>

<section class="sec" id="compare">
  <div class="wrap narrow">
    <h2>${esc(t.cmpTitle)}</h2>
    <p class="sub">${esc(t.cmpLead)}</p>
    <div class="tbl"><table class="cmp"><thead><tr>${t.cmpHead.map((h, i) => `<th scope="col"${i === 1 ? ' class="us"' : ''}>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${t.cmpRows.map((r) => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map((c, i) => `<td${i === 0 ? ' class="us"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="fine">${esc(t.cmpNote)}</p>
  </div>
</section>

<section class="sec" id="faq">
  <div class="wrap narrow">
    <h2>${esc(t.faqTitle)}</h2>
    <div class="faq">${t.faq.map(([q, a]) => `<div class="qa"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('')}</div>
  </div>
</section>

<section class="sec final">
  <div class="wrap narrow center">
    <h2>${esc(t.finalTitle)}</h2>
    <p class="sub">${esc(t.finalLead)}</p>
    <div class="cta-row center">${downloadButton(lang, 'btn-lg')}</div>
  </div>
</section>`;
}

/** A cheat-sheet page: category, tool or (sections of) a platform hub. */
function sheetBody(lang, { trail, h1, intro, items, related }) {
  const t = T[lang];
  return `<div class="wrap page">
  ${breadcrumb(lang, trail)}
  <header class="page-head">
    <h1>${esc(h1)}</h1>
    ${intro.map((p) => `<p class="lead">${p}</p>`).join('\n')}
  </header>
  ${commandTable(items, lang)}
  <p class="fine">${t.source(`${REPO}/tree/main/data/builtin`)}</p>
  ${ctaBox(lang)}
  ${related.length ? `<section class="related"><h2>${esc(t.relatedTitle)}</h2>${cardGrid(related)}</section>` : ''}
</div>`;
}

function platformBody(lang, { trail, h1, intro, cards, smallSections, tools }) {
  const t = T[lang];
  return `<div class="wrap page">
  ${breadcrumb(lang, trail)}
  <header class="page-head"><h1>${esc(h1)}</h1><p class="lead">${esc(intro)}</p></header>
  ${cardGrid(cards)}
  ${smallSections.map((s) => `<section class="sheet" id="${s.id}"><h2>${esc(s.title)}</h2>${s.intro ? `<p>${esc(s.intro)}</p>` : ''}${commandTable(s.items, lang)}</section>`).join('\n')}
  <section class="related"><h2>${esc(t.otherCats)}</h2>${cardGrid(tools)}</section>
  ${ctaBox(lang)}
</div>`;
}

module.exports = { esc, url, hlCmd, badges, badgeList, descOf, slugify, layout, homeBody, sheetBody, platformBody, breadcrumb, breadcrumbLd, ctaBox, downloadButton, commandTable };

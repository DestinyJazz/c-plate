'use strict';
// Vercel Function behind /downloads.json: how often the C-Plate installers were downloaded from GitHub.
// GitHub counts the downloads; this only adds them up. It reads nothing from the visitor's request.
// Vercel's CDN keeps the answer for an hour, so GitHub is asked rarely (its limit without a key is 60 per hour per IP).

const RELEASES = 'https://api.github.com/repos/DestinyJazz/c-plate/releases?per_page=100';
const MIN_SHOWN = 100; // below this the website shows nothing

/** Downloads of the .exe files in all published releases (not SHA256SUMS.txt). */
function countDownloads(releases) {
  if (!Array.isArray(releases)) throw new TypeError('unexpected answer from GitHub');
  let n = 0;
  for (const r of releases) {
    if (r.draft) continue;
    for (const a of r.assets || []) {
      if (/\.exe$/i.test(a.name) && Number.isSafeInteger(a.download_count)) n += a.download_count;
    }
  }
  return n;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const r = await fetch(RELEASES, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'download-count' },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const n = countDownloads(await r.json());
    res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400');
    res.statusCode = 200;
    res.end(JSON.stringify({ downloads: n >= MIN_SHOWN ? n : null }));
  } catch (e) {
    console.error(e.message);
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 502;
    res.end(JSON.stringify({ downloads: null }));
  }
};
module.exports.countDownloads = countDownloads;
module.exports.MIN_SHOWN = MIN_SHOWN;

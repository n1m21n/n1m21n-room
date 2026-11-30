// Builds the music service from the catalogue (site/catalog), the one source of truth.
//   node music/build.mjs            (run by `npm run build` and `npm run dev`)
// Writes, all generated (gitignored except where noted):
//   public/music/index.html                      library (crate + full track index)
//   public/music/<album>/index.html              album page, themed from its cover
//   public/music/<album>/<track>/index.html      track page with a plain <audio> player (works without JS)
//   public/music/catalogue/index.html            documentation of the machine-readable catalogue
//   public/music/catalogue.json                  the full catalogue for agents and apps
//   public/music/urls.json                       every page URL (seo.js puts them in sitemap.xml)
//   public/data/music.json                       the room's player data (same shape as before, from the catalogue)
//   public/feed.xml, public/feed.json            audio feeds
//   public/llms.txt                              music section regenerated between markers
//   public/dl/<album>/<file>.mp3                 per-track MP3 downloads, linked from build-cache/dl (manifest files only)
// Downloads are served by Cloudflare Pages from the site itself (25 MiB per file limit, checked by check.mjs); there are
// no album zips (owner, 2026-11-30: one-by-one track downloads only). MUSIC_DL_BASE overrides the base (dev uses /dl).
import fs from 'node:fs';
import path from 'node:path';

const HERE = import.meta.dirname, SITE_DIR = path.resolve(HERE, '..'), ROOT = path.resolve(SITE_DIR, '..');
const CAT = path.join(SITE_DIR, 'catalog'), PUB = path.join(SITE_DIR, 'public'), OUT = path.join(PUB, 'music');
export const SITE = 'https://naman.infinitedevices.org';
const DL = (process.env.MUSIC_DL_BASE || `${SITE}/dl`).replace(/\/$/, '');
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const iso = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `PT${h ? h + 'H' : ''}${m ? m + 'M' : ''}${s % 60}S`; };
const LANG = { hindi: ['hi', 'Hindi'], english: ['en', 'English'], zxx: ['zxx', 'no words'] };
const SVC = [['spotify', 'Spotify'], ['apple_music', 'Apple Music'], ['youtube_music', 'YouTube Music'], ['bandcamp', 'Bandcamp']];
const KIND = { album: 'album', single: 'single', ep: 'EP' };

// ---------- data
const artist = rd(path.join(CAT, 'artist.json'));
const themes = rd(path.join(CAT, 'themes.json'));
const order = rd(path.join(CAT, 'order.json'));
const albums = order.map(id => rd(path.join(CAT, 'albums', id + '.json')));
const dlFile = path.join(CAT, 'downloads.json');
const downloads = fs.existsSync(dlFile) ? rd(dlFile) : {};
const techFile = path.join(CAT, 'tech.json');
const tech = fs.existsSync(techFile) ? rd(techFile) : { tracks: {} };
const CFG = rd(path.join(HERE, 'config.json'));
const redirects = [];   // [from, to]: short /on/<service> links, written to public/_redirects

const albumUrl = a => `/music/${a.id}/`;
const trackUrl = (a, t) => `/music/${a.id}/${t.id}/`;
const genreFact = a => a.genre ? ['Genre', a.genre] : a.store_genre ? ['Store genre', a.store_genre] : null;
const genreOf = a => a.genre || (a.store_genre || '').split(' / ')[0] || null;
const langOf = (a, t) => {
  if (t.instrumental) return LANG.zxx;
  const l = (t.language || a.language || '').toLowerCase();
  return LANG[l] || (l ? [l, t.language || a.language] : null);
};
const totalDur = a => a.tracks.reduce((s, t) => s + t.dur, 0);
const dlTrack = (a, t) => downloads[a.id]?.tracks?.[t.n];
const kindLabel = a => a.channel === 'official' ? (KIND[a.kind] || a.kind) : `${KIND[a.kind] || a.kind} · website + Bandcamp`;
const artistLine = t => t.artist + (t.featured?.length ? ` feat. ${t.featured.join(', ')}` : '');
const quality = d => d ? (d.from_master ? 'MP3 320k' : `MP3 ${d.quality}k`) : null;
const credit = (a, t) => `${t ? `"${t.title}" ` : ''}${t ? 'from ' : ''}${a.title} by Naman (n1m21n), ${SITE}${t ? trackUrl(a, t) : albumUrl(a)}`;

const techOf = (a, t) => tech.tracks[`${a.id}/${t.n}`];
const SVC_SLUG = k => k.replace(/_/g, '-');
const n1 = v => (Math.round(v * 10) / 10).toFixed(1);

// ---------- listen elsewhere: short links /music/<album>/[<track>/]on/<service> redirect (302) to the platform
function listen(base, links, title) {
  const have = SVC.filter(([k]) => links?.[k]);
  if (!have.length) return '';
  for (const [k] of have) redirects.push([`${base}on/${SVC_SLUG(k)}`, links[k]]);
  return `<section class="listen" aria-label="listen elsewhere"><h2>Listen elsewhere</h2><p class="svcs">${have.map(([k, n]) =>
    `<a class="svc" href="${base}on/${SVC_SLUG(k)}" data-out="${k}" rel="noopener">${n}</a>`).join('')}</p></section>`;
}

// ---------- technical charts (inline SVG, drawn from catalog/tech.json; no script needed)
const SPEC_TICKS = [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k'], [20000, '20k']];
function spectrumSvg(main, others = [], label = 'spectrum') {
  const E = tech.spectrum_edges_hz; if (!E) return '';
  const W = 640, H = 220, L = 40, R = 10, T = 10, B = 26, lo = Math.log(20), hi = Math.log(20000);
  const x = f => L + (Math.log(f) - lo) / (hi - lo) * (W - L - R), y = db => T + Math.min(60, -db) / 60 * (H - T - B);
  const ctr = E.slice(0, -1).map((e, i) => Math.sqrt(e * E[i + 1]));
  const path = v => v.map((d, i) => `${i ? 'L' : 'M'}${x(ctr[i]).toFixed(1)},${y(d).toFixed(1)}`).join('');
  const grid = [0, -12, -24, -36, -48, -60].map(d => `<line x1="${L}" x2="${W - R}" y1="${y(d)}" y2="${y(d)}"/><text x="${L - 6}" y="${y(d) + 4}" text-anchor="end">${d}</text>`).join('')
    + SPEC_TICKS.map(([f, t]) => `<text x="${x(f).toFixed(1)}" y="${H - 8}" text-anchor="middle">${t}</text>`).join('');
  const dots = main.map((d, i) => `<circle cx="${x(ctr[i]).toFixed(1)}" cy="${y(d).toFixed(1)}" r="6"><title>${Math.round(E[i])}-${Math.round(E[i + 1])} Hz: ${n1(d)} dB</title></circle>`).join('');
  return `<svg class="chart spec" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><g class="grid">${grid}</g>
${others.map(v => `<path class="ghost" d="${path(v)}"/>`).join('')}<path class="line" d="${path(main)}"/><g class="hit">${dots}</g>
<text class="unit" x="${L}" y="${T - 1}">dB</text><text class="unit" x="${W - R}" y="${H - 8}" text-anchor="end"> Hz</text></svg>`;
}
function curveSvg(m, dur) {
  const c = m.curve, W = 640, H = 180, L = 40, R = 10, T = 10, B = 26, top = 0, bot = -36;
  const x = i => L + i / Math.max(1, c.length - 1) * (W - L - R), y = v => T + (top - Math.max(bot, Math.min(top, v))) / (top - bot) * (H - T - B);
  const grid = [0, -12, -24, -36].map(d => `<line x1="${L}" x2="${W - R}" y1="${y(d)}" y2="${y(d)}"/><text x="${L - 6}" y="${y(d) + 4}" text-anchor="end">${d}</text>`).join('')
    + [0, 0.25, 0.5, 0.75, 1].map(f => `<text x="${(L + f * (W - L - R)).toFixed(1)}" y="${H - 8}" text-anchor="middle">${fmt(f * dur)}</text>`).join('');
  const dots = c.map((v, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="6"><title>${fmt(i / Math.max(1, c.length - 1) * dur)}: ${n1(v)} LUFS</title></circle>`).join('');
  return `<svg class="chart curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="short-term loudness over time"><g class="grid">${grid}</g>
<line class="ref" x1="${L}" x2="${W - R}" y1="${y(m.lufs)}" y2="${y(m.lufs)}"/><text class="reflbl" x="${W - R}" y="${y(m.lufs) - 5}" text-anchor="end">integrated ${n1(m.lufs)} LUFS</text>
<path class="line" d="${c.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')}"/><g class="hit">${dots}</g><text class="unit" x="${L}" y="${T - 1}">LUFS</text></svg>`;
}
const bandsHtml = b => `<ul class="bands">${Object.entries(b).map(([k, v]) => `<li><span>${k}</span><i style="--w:${Math.min(100, v * 2).toFixed(1)}%"></i><b>${n1(v)}%</b></li>`).join('')}</ul>`;
const tile = (k, v, sub = '') => `<div class="tile"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const meanPow = rows => { const p = rows[0].map((_, i) => rows.reduce((s, r) => s + 10 ** (r[i] / 10), 0) / rows.length); const m = Math.max(...p); return p.map(v => Math.max(-90, 10 * Math.log10(v / m))); };
const techNote = ms => `<p class="note">Measured from the download files${ms.some(m => m.file_kbps < 320) ? '. Original-release MP3s at 128k carry little above about 16 kHz, which shows at the right of the spectrum' : ''}. Tempo and key are estimates; loudness follows EBU R128. <a href="/music/catalogue/#tech">How this is measured</a>.</p>`;

function techAlbum(a) {
  const rows = a.tracks.map(t => ({ t, m: techOf(a, t) })).filter(r => r.m);
  if (!rows.length) return '';
  const ms = rows.map(r => r.m), avg = k => ms.reduce((s, m) => s + m[k], 0) / ms.length;
  const bands = Object.fromEntries(Object.keys(ms[0].bands).map(k => [k, ms.reduce((s, m) => s + m.bands[k], 0) / ms.length]));
  const bpms = a.tracks.map(t => t.bpm?.value).filter(Boolean);
  const bar = (v, lo, hi) => `<i style="--w:${Math.max(2, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1)}%"></i>`;
  return `<details class="tech" id="tech"><summary>Technical details <small>tempo, key, loudness, spectrum</small></summary>
<div class="tiles">${tile('Loudness', `${n1(avg('lufs'))} <small>LUFS</small>`, 'album average')}${tile('Loudest', `${n1(Math.max(...ms.map(m => m.lufs)))} <small>LUFS</small>`)}${tile('True peak', `${n1(Math.max(...ms.map(m => m.tp)))} <small>dBTP</small>`, 'highest')}${tile('Range', `${n1(avg('lra'))} <small>LU</small>`, 'average')}${bpms.length ? tile('Tempo', `${Math.min(...bpms)}-${Math.max(...bpms)} <small>BPM</small>`, 'estimate') : ''}</div>
<h3>Average spectrum</h3><p class="cap">The album's average tone, each track as a faint line. Higher means more energy at that frequency.</p>
${spectrumSvg(meanPow(ms.map(m => m.spectrum)), ms.map(m => m.spectrum), `${a.title} average spectrum`)}
<h3>Energy by band</h3>${bandsHtml(bands)}
<h3>Per track</h3>
<div class="tscroll"><table class="techt"><thead><tr><th>#</th><th>Track</th><th>Tempo <small>est.</small></th><th>Key <small>est.</small></th><th>Loudness</th><th>True peak</th><th>Range</th><th>Stereo</th></tr></thead><tbody>
${rows.map(({ t, m }) => `<tr><td>${t.n}</td><td><a href="${trackUrl(a, t)}">${esc(t.title)}</a></td><td class="b">${t.bpm ? `${bar(t.bpm.value, 60, 200)}${t.bpm.value}` : ''}</td><td>${t.key ? esc(t.key.value) : ''}</td><td class="b">${bar(m.lufs, -24, -4)}${n1(m.lufs)} LUFS</td><td>${n1(m.tp)} dBTP</td><td>${n1(m.lra)} LU</td><td>${m.stereo.corr.toFixed(2)}</td></tr>`).join('')}
</tbody></table></div>
${techNote(ms)}</details>`;
}
function techTrack(a, t) {
  const m = techOf(a, t); if (!m) return '';
  const others = a.tracks.map(x => techOf(a, x)).filter(Boolean);
  return `<details class="tech" id="tech"><summary>Technical details <small>loudness, spectrum, tempo, key</small></summary>
<div class="tiles">${tile('Loudness', `${n1(m.lufs)} <small>LUFS</small>`, 'integrated')}${tile('True peak', `${n1(m.tp)} <small>dBTP</small>`)}${tile('Range', `${n1(m.lra)} <small>LU</small>`)}${tile('Peak to loudness', `${n1(m.plr)} <small>dB</small>`)}${tile('Stereo', m.stereo.corr.toFixed(2), 'L/R correlation')}${t.bpm ? tile('Tempo', `${t.bpm.value} <small>BPM</small>`, 'estimate') : ''}${t.key ? tile('Key', esc(t.key.value), 'estimate') : ''}</div>
<h3>Loudness over time</h3>${curveSvg(m, t.dur)}
<h3>Spectrum</h3><p class="cap">This track, with the album's other tracks as faint lines.</p>${spectrumSvg(m.spectrum, others.filter(o => o !== m).map(o => o.spectrum), `${t.title} spectrum`)}
<h3>Energy by band</h3>${bandsHtml(m.bands)}
${techNote([m])}</details>`;
}

// ---------- structured data
const ARTIST = { '@type': 'MusicGroup', '@id': `${SITE}/#music`, name: artist.name, alternateName: 'n1m21n', url: `${SITE}/music/` };
function recordingLd(a, t, full) {
  const d = dlTrack(a, t);
  const audio = [{ '@type': 'AudioObject', contentUrl: `${SITE}/${t.src}`, encodingFormat: 'audio/mp4', duration: iso(t.dur) }];
  if (d) audio.push({ '@type': 'AudioObject', contentUrl: `${DL}/${d.file}`, encodingFormat: 'audio/mpeg', contentSize: `${d.bytes}`, bitrate: `${d.quality} kbps` });
  const o = {
    '@type': 'MusicRecording', '@id': `${SITE}${trackUrl(a, t)}#recording`, name: t.title, url: `${SITE}${trackUrl(a, t)}`,
    duration: iso(t.dur), position: t.n,
    byArtist: [ARTIST, ...(t.featured || []).map(name => ({ '@type': 'Person', name }))],
  };
  if (t.isrc) o.isrcCode = t.isrc;
  if (full) {
    o.inAlbum = { '@type': 'MusicAlbum', '@id': `${SITE}${albumUrl(a)}#album`, name: a.title, url: `${SITE}${albumUrl(a)}` };
    o.datePublished = a.released;
    o.image = `${SITE}/${a.cover['1000']}`;
    o.audio = audio;
    const l = langOf(a, t); if (l) o.inLanguage = l[0];
    if (genreOf(a)) o.genre = genreOf(a);
    if (t.explicit !== undefined) o.isFamilyFriendly = !t.explicit;
    if (a.copyright_p) o.copyrightNotice = a.copyright_p;
    if (a.licence_url) o.license = a.licence_url;
    o.creditText = credit(a, t);
    o.sameAs = Object.values(t.links || {});
  }
  return o;
}
function albumLd(a) {
  const o = {
    '@context': 'https://schema.org', '@type': 'MusicAlbum', '@id': `${SITE}${albumUrl(a)}#album`, name: a.title,
    url: `${SITE}${albumUrl(a)}`, image: `${SITE}/${a.cover['1000']}`, datePublished: a.released, byArtist: ARTIST,
    numTracks: a.tracks.length, albumReleaseType: a.kind === 'single' ? 'SingleRelease' : a.kind === 'ep' ? 'EPRelease' : 'AlbumRelease',
    albumProductionType: 'StudioAlbum', sameAs: Object.values(a.links || {}), creditText: credit(a),
    track: { '@type': 'ItemList', numberOfItems: a.tracks.length, itemListElement: a.tracks.map(t => ({ '@type': 'ListItem', position: t.n, item: recordingLd(a, t, false) })) },
  };
  if (genreOf(a)) o.genre = genreOf(a);
  if (a.upc) o[`gtin${a.upc.length}`] = a.upc;
  if (a.label) o.recordLabel = { '@type': 'Organization', name: a.label };
  if (a.copyright_p) o.copyrightNotice = a.copyright_p;
  if (a.licence_url) o.license = a.licence_url;
  return o;
}
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

// ---------- page shell
// GA4, loaded after the page so it never slows playback; app.js sends music_play, music_complete, file_download,
// listen_elsewhere and tech_details events through gtag when it is present
const ga = id => `<script>addEventListener('load',function(){setTimeout(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${id}';document.head.appendChild(s)},1500)});window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');</script>\n`;
const themeStyle = th => th ? ` style="--g:${th.ground};--s:${th.surface};--i:${th.ink};--m:${th.muted};--a:${th.accent};--at:${th.accent_text};--oa:${th.on_accent};--l:${th.label};--lr:${th.label_ring}" data-scheme="${th.scheme}"` : '';
function page({ title, desc, url, image, body, jsonld, theme, cls = '', md = true }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="${url.split('/').length > 4 ? 'music.song' : url === '/music/' ? 'website' : 'music.album'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}/${image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${theme ? theme.ground : '#F1E9D2'}">
<link rel="icon" href="/favicon.svg">
<link rel="alternate" type="application/json" title="Catalogue" href="/music/catalogue.json">
<link rel="alternate" type="application/rss+xml" title="Audio feed" href="/feed.xml">
${md ? `<link rel="alternate" type="text/markdown" title="This page as Markdown" href="${url}index.md">\n` : ''}<link rel="alternate" type="text/plain" title="Plain-text guide for language models" href="/llms.txt">
<link rel="alternate" type="text/plain" title="Full catalogue for language models" href="/llms-full.txt">
${CFG.ga4_id ? ga(CFG.ga4_id) : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75,800&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/music/music.css">
${jsonld ? ld(jsonld) : ''}
</head>
<body class="${cls}"${themeStyle(theme)}>
<header class="top"><a class="mark" href="/music/">n1m21n <span>/ music</span></a>
<nav><a href="/music/">library</a><a href="/music/catalogue/">catalogue</a><a href="/">the room</a></nav></header>
<main id="main">
${body}
</main>
<footer class="foot"><p>Music by Naman (n1m21n), free to download under <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" rel="license">CC BY-NC-ND 4.0</a>. <a href="/music/catalogue/">Catalogue for apps and agents</a> · <a href="/feed.xml">audio feed</a> · <a href="/llms.txt">llms.txt</a></p></footer>
<div id="player" hidden></div>
<script type="module" src="/music/app.js"></script>
</body>
</html>
`;
}

const sleeve = (a, size = 400, lazy = true) => `<img class="cover" src="/${esc(a.cover[size])}" alt="${esc(a.title)} cover" width="${size}" height="${size}"${lazy ? ' loading="lazy"' : ''}>`;
const record = a => `<div class="record" aria-hidden="true"><div class="disc"><span class="lbl"><img src="/${esc(a.cover['400'])}" alt=""></span></div></div>`;
const dlIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4h2v9l3.5-3.5 1.4 1.4L12 16.8 6.1 10.9l1.4-1.4L11 13zM5 18h14v2H5z"/></svg>';
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5l13 7.5-13 7.5z"/></svg>';

function trackRow(a, t, showAlbum = false) {
  const d = dlTrack(a, t);
  return `<li class="trk${t.channel !== 'official' && a.channel === 'official' ? ' extra' : ''}" data-a="${a.id}" data-n="${t.n}">
<button class="pl" type="button" aria-label="play ${esc(t.title)}" data-play="${a.id}/${t.n}">${playIcon}<span class="num">${t.n}</span></button>
<a class="tt" href="${trackUrl(a, t)}">${esc(t.title)}${t.featured?.length ? ` <span class="ft">feat. ${esc(t.featured.join(', '))}</span>` : ''}${t.explicit ? ' <abbr class="ex" title="explicit">E</abbr>' : ''}</a>
${showAlbum ? `<a class="ta" href="${albumUrl(a)}">${esc(a.title)}</a>` : ''}
<span class="dur">${fmt(t.dur)}</span>
${d ? `<a class="dl" href="${DL}/${d.file}" download aria-label="download ${esc(t.title)} (${quality(d)})" title="${quality(d)}">${dlIcon}</a>` : '<span class="dl"></span>'}
</li>`;
}

// ---------- album page
function albumPage(a, i) {
  const th = themes[a.id], year = a.released.slice(0, 4);
  const official = a.tracks.filter(t => t.channel === 'official'), extras = a.tracks.filter(t => t.channel !== 'official');
  const split = a.channel === 'official' && extras.length;
  const facts = [
    ['Released', a.released], a.store_date && a.store_date !== a.released && ['In stores', a.store_date],
    ['Type', kindLabel(a)], genreFact(a), ['Tracks', `${a.tracks.length} · ${fmt(totalDur(a))}`],
    a.label && ['Label', a.label], a.upc && ['UPC', a.upc], a.copyright_p && ['Copyright', a.copyright_p],
    a.licence && ['Licence', a.licence_url ? `<a href="${esc(a.licence_url)}">${esc(a.licence)}</a>` : esc(a.licence)],
  ].filter(Boolean);
  const prev = albums[i + 1], next = albums[i - 1];
  const body = `<article class="album" data-album="${a.id}">
<section class="hero">
<div class="sleeve">${record(a)}${sleeve(a, 1000, false)}</div>
<div class="head">
<p class="kicker">${esc(kindLabel(a))} · ${year}</p>
<h1>${esc(a.title)}</h1>
<p class="by">${esc(a.artist)}</p>
<div class="acts"><button class="btn primary" type="button" data-play="${a.id}/1">${playIcon} Play</button>
<button class="btn" type="button" data-shuffle="${a.id}">Shuffle</button></div>
</div>
</section>
<section class="tracks"><h2 class="sr">Tracks</h2>
${split ? `<ol class="list">${official.map(t => trackRow(a, t)).join('')}</ol><p class="divider">Website and Bandcamp only</p><ol class="list" start="${extras[0].n}">${extras.map(t => trackRow(a, t)).join('')}</ol>`
    : `<ol class="list">${a.tracks.map(t => trackRow(a, t)).join('')}</ol>`}
</section>
<section class="facts"><h2>About this release</h2>
${a.about ? `<p class="about">${esc(a.about)}</p>` : ''}
<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${k === 'Licence' ? v : esc(v)}</dd>`).join('')}</dl>
<p class="credit">Credit: ${esc(credit(a))}</p>
</section>
${listen(albumUrl(a), a.links, a.title)}
${techAlbum(a)}
<nav class="pn">${prev ? `<a href="${albumUrl(prev)}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="${albumUrl(next)}">${esc(next.title)} →</a>` : '<span></span>'}</nav>
</article>`;
  const desc = `${a.title} by Naman (n1m21n): ${kindLabel(a)}, ${a.released}, ${a.tracks.length} tracks${genreOf(a) ? `, ${genreOf(a)}` : ''}. Listen, download and see credits.`;
  return page({ title: `${a.title} · Naman (n1m21n)`, desc, url: albumUrl(a), image: `media/covers/${a.id}-og.jpg`, body, jsonld: albumLd(a), theme: th });
}

// ---------- track page
function trackPage(a, t) {
  const th = themes[a.id], d = dlTrack(a, t), l = langOf(a, t);
  const est = (v, unit = '') => v ? `${esc(v.value)}${unit} <small>(estimate)</small>` : null;
  const facts = [
    ['Artist', artistLine(t)], ['Album', `<a href="${albumUrl(a)}">${esc(a.title)}</a>, track ${t.n} of ${a.tracks.length}`],
    ['Released', a.released], ['Length', fmt(t.dur)], t.channel !== 'official' && ['Release', 'website and Bandcamp only'],
    genreFact(a), l && ['Language', l[1]], t.isrc && ['ISRC', t.isrc],
    t.bpm && ['Tempo', est(t.bpm, ' BPM')], t.key && ['Key', est(t.key)], t.mood && ['Mood', t.mood],
    t.composer && ['Composer', t.composer], t.lyricist && ['Lyricist', t.lyricist], t.producer && ['Producer', t.producer],
    t.mixing && ['Mixing', t.mixing], t.mastering && ['Mastering', t.mastering], t.ai_use && ['AI use', t.ai_use],
    t.explicit && ['Content', 'explicit'], a.copyright_p && ['Copyright', a.copyright_p],
  ].filter(Boolean);
  const raw = new Set(['Album', 'Tempo', 'Key']);
  const prev = a.tracks[t.n - 2], next = a.tracks[t.n];
  const body = `<article class="track" data-album="${a.id}" data-n="${t.n}">
<section class="hero">
<div class="sleeve small">${record(a)}${sleeve(a, 400, false)}</div>
<div class="head">
<p class="kicker"><a href="${albumUrl(a)}">${esc(a.title)}</a> · track ${t.n}</p>
<h1>${esc(t.title)}</h1>
<p class="by">${esc(artistLine(t))}</p>
<audio class="native" controls preload="none" src="/${esc(t.src)}"></audio>
<div class="acts"><button class="btn primary" type="button" data-play="${a.id}/${t.n}">${playIcon} Play</button>
${d ? `<a class="btn" href="${DL}/${d.file}" download>${dlIcon} Download <small>${quality(d)}, ${(d.bytes / 1e6).toFixed(1)} MB</small></a>` : ''}</div>
</div>
</section>
<div class="cols"><section class="facts"><h2>Details</h2>
<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${raw.has(k) ? v : esc(v)}</dd>`).join('')}</dl>
${t.story ? `<h2>Story</h2><p>${esc(t.story)}</p>` : ''}
${t.lyrics ? `<h2>Lyrics</h2><pre class="lyrics">${esc(t.lyrics)}</pre>` : ''}
${d ? `<p class="note">Download: ${quality(d)}${d.from_master ? ', encoded from the lossless master' : ', the original release file'}.</p>` : ''}
<p class="credit">Credit: ${esc(credit(a, t))}</p>
</section>
<section class="more"><h2>From <a href="${albumUrl(a)}">${esc(a.title)}</a></h2>
<ol class="list">${a.tracks.map(x => trackRow(a, x).replace('<li class="trk', x.n === t.n ? '<li aria-current="page" class="trk here' : '<li class="trk')).join('')}</ol></section></div>
${listen(trackUrl(a, t), t.links, t.title)}
${techTrack(a, t)}
<nav class="pn">${prev ? `<a href="${trackUrl(a, prev)}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="${trackUrl(a, next)}">${esc(next.title)} →</a>` : '<span></span>'}</nav>
</article>`;
  const desc = `${t.title} by ${artistLine(t)}, track ${t.n} on ${a.title} (${a.released.slice(0, 4)}), ${fmt(t.dur)}.${t.isrc ? ` ISRC ${t.isrc}.` : ''} Listen and download.`;
  const json = { '@context': 'https://schema.org', ...recordingLd(a, t, true) };
  return page({ title: `${t.title} · ${a.title} · Naman (n1m21n)`, desc, url: trackUrl(a, t), image: `media/covers/${a.id}-og.jpg`, body, jsonld: json, theme: th });
}

// ---------- library
function libraryPage() {
  const years = [...new Set(albums.map(a => a.released.slice(0, 4)))];
  const nTracks = albums.reduce((s, a) => s + a.tracks.length, 0);
  const body = `<section class="lib">
<h1>Music</h1>
<p class="lede">${albums.length} releases and ${nTracks} tracks by Naman (n1m21n), from ${albums.at(-1).released.slice(0, 4)} to ${albums[0].released.slice(0, 4)}. Every track plays here and can be downloaded.</p>
<div class="tools" hidden>
<input id="q" type="search" placeholder="search songs, albums, ISRC" aria-label="search">
<label class="sort">sort <select id="sort" aria-label="sort"><option value="new">newest</option><option value="old">oldest</option><option value="az">A–Z</option><option value="long">longest</option></select></label>
<div class="chips" role="group" aria-label="filter">
<button type="button" data-f="all" aria-pressed="true">all</button><button type="button" data-f="official">official</button><button type="button" data-f="extra">website + Bandcamp</button>
<button type="button" data-f="hindi">Hindi</button><button type="button" data-f="instrumental">instrumental</button>
${years.map(y => `<button type="button" data-f="y${y}">${y}</button>`).join('')}</div>
</div>
<div class="crate" id="crate" aria-label="record crate"></div>
<h2>Releases</h2>
<ul class="grid" id="grid">${albums.map(a => `<li data-a="${a.id}"><a href="${albumUrl(a)}">${sleeve(a)}<b>${esc(a.title)}</b><span>${a.released.slice(0, 4)} · ${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''}${a.channel !== 'official' ? ' · website + Bandcamp' : ''}</span></a></li>`).join('')}</ul>
<h2>All tracks</h2>
<ol class="list index" id="index">${albums.flatMap(a => a.tracks.map(t => trackRow(a, t, true))).join('')}</ol>
</section>`;
  const json = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Music by Naman (n1m21n)', url: `${SITE}/music/`,
    about: ARTIST, hasPart: albums.map(a => ({ '@type': 'MusicAlbum', '@id': `${SITE}${albumUrl(a)}#album`, name: a.title, url: `${SITE}${albumUrl(a)}` })) };
  return page({ title: 'Music · Naman (n1m21n)', desc: `${albums.length} releases and ${nTracks} tracks by Naman (n1m21n). Listen, download, credits and ISRCs.`,
    url: '/music/', image: `media/covers/${albums[0].id}-og.jpg`, body, jsonld: json, cls: 'library', md: false });
}

// ---------- machine catalogue
function catalogue() {
  const clean = o => Object.fromEntries(Object.entries(o).filter(([k, v]) => !k.startsWith('_') && v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));
  return {
    schema: `${SITE}/music/catalogue/`, version: 1, generated: new Date().toISOString().slice(0, 10),
    artist: { name: artist.name, alternate_name: 'n1m21n', url: `${SITE}/music/`, links: clean({ ...artist, name: undefined }) },
    how_to_credit: 'Naman (n1m21n), with a link to the track or album page (see credit on each item).',
    licence: { name: 'CC BY-NC-ND 4.0', url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/', downloads: 'free' },
    albums: albums.map(a => clean({
      id: a.id, title: a.title, artist: a.artist, kind: a.kind, channel: a.channel, released: a.released, store_date: a.store_date,
      bandcamp_date: a.bandcamp_date, upc: a.upc, label: a.label, copyright_p: a.copyright_p, copyright_c: a.copyright_c,
      genre: a.genre, store_genre: a.store_genre, tags: a.tags, language: a.language, store_language: a.store_language,
      licence: a.licence, licence_url: a.licence_url, about: a.about, page: `${SITE}${albumUrl(a)}`, cover: `${SITE}/${a.cover['1000']}`,
      links: a.links, theme: themes[a.id] && { ground: themes[a.id].ground, ink: themes[a.id].ink, accent: themes[a.id].accent },
      credit: credit(a),
      tracks: a.tracks.map(t => clean({
        n: t.n, id: t.id, title: t.title, artist: t.artist, featured: t.featured, channel: t.channel, duration: t.dur, isrc: t.isrc,
        explicit: t.explicit, instrumental: t.instrumental, language: t.language, mood: t.mood, bpm: t.bpm, key: t.key,
        composer: t.composer, lyricist: t.lyricist, producer: t.producer, mixing: t.mixing, mastering: t.mastering,
        lyrics: t.lyrics, story: t.story, ai_use: t.ai_use, page: `${SITE}${trackUrl(a, t)}`,
        stream: { url: `${SITE}/${t.src}`, format: 'audio/mp4', codec: 'AAC', kbps: 128 },
        download: dlTrack(a, t) && { url: `${DL}/${dlTrack(a, t).file}`, format: 'audio/mpeg', kbps: +dlTrack(a, t).quality,
          from_master: dlTrack(a, t).from_master, bytes: dlTrack(a, t).bytes, sha256: dlTrack(a, t).sha256 },
        links: t.links, peaks: t.peaks, credit: credit(a, t),
        tech: techOf(a, t) && (({ sha256, curve, ...m }) => m)(techOf(a, t)),
        sources: t._src,
      })),
    })),
  };
}

function cataloguePage() {
  const fields = [
    ['albums[].id / tracks[].id', 'stable slugs used in page URLs'], ['channel', '"official" = released to stores via TuneCore; "site+bandcamp" = only on this site and Bandcamp, by choice'],
    ['released', 'original release date (ISO 8601)'], ['store_date', 'date the stores list, when it differs'], ['upc', 'album barcode (schema.org gtin12/gtin13)'],
    ['isrc', 'recording code, official tracks only'], ['duration', 'seconds'], ['bpm, key', 'measured from the audio: always {value, estimate: true}'],
    ['stream.url', 'AAC 128k, plays in any browser, CORS open'], ['download.url', 'MP3 with ID3 tags and cover art; from_master false means the original lossy file'],
    ['peaks', '96 loudness values 0–99 for a waveform'], ['sources', 'where each value came from: tunecore, apple, bandcamp, site, measured, owner'],
    ['credit', 'the line to use when you play, recommend or quote the work'],
    ['links', 'the release on Spotify, Apple Music, YouTube Music and Bandcamp; each also works as a short link, /music/<album>/[<track>/]on/<service>'],
    ['tech', 'measured from the download file: lufs (integrated loudness), lra (loudness range, LU), tp (true peak, dBTP), plr, bands (% energy), spectrum (dB, 40 log bands; edges in the page below), stereo.corr'],
  ];
  const body = `<section class="doc">
<h1>Catalogue for apps and agents</h1>
<p class="lede">Everything on these pages is also available as data. No key, no rate limit, CORS open.</p>
<h2>Files</h2>
<ul><li><a href="/music/catalogue.json">/music/catalogue.json</a>: every release and track with all known metadata, stream and download URLs</li>
<li><a href="/feed.xml">/feed.xml</a> (RSS with audio enclosures) and <a href="/feed.json">/feed.json</a> (JSON Feed 1.1)</li>
<li><a href="/llms.txt">/llms.txt</a>: a plain-text summary; <a href="/llms-full.txt">/llms-full.txt</a>: the whole catalogue as Markdown</li>
<li>Each album and track page carries schema.org MusicAlbum / MusicRecording JSON-LD.</li></ul>
<h2>Fields</h2>
<dl>${fields.map(([k, v]) => `<dt><code>${esc(k)}</code></dt><dd>${esc(v)}</dd>`).join('')}</dl>
<h2>Search, play, download</h2>
<p>Fetch catalogue.json once and filter it locally, for example every Hindi track: <code>albums[].tracks[]</code> where <code>language</code> is <code>hi</code> or the album's <code>store_language</code> is Hindi. Play <code>stream.url</code>; download <code>download.url</code> and check <code>sha256</code>.</p>
<h2 id="tech">Technical measurements</h2>
<p>${esc(tech.method || '')} Tempo and key come from librosa (beat tracker; Krumhansl-Schmuckler key profiles) and are estimates. Band limits (Hz): ${(tech.bands || []).map(([n, lo, hi]) => `${n} ${lo}-${hi}`).join(', ')}.</p>
<h2>Licence</h2>
<p>Downloads are free under <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" rel="license">CC BY-NC-ND 4.0</a>: share with credit, no commercial use, no modified versions. Each file carries the licence in its tags.</p>
<h2>Every page as Markdown</h2>
<p>Add <code>index.md</code> to any album or track URL, for example <a href="${albumUrl(albums[0])}index.md">${albumUrl(albums[0])}index.md</a>. <a href="/llms-full.txt">/llms-full.txt</a> holds the whole catalogue in one file.</p>
<h2>Blank values</h2>
<p>A field that is missing is unknown, not empty. Values are never guessed; measured ones are marked as estimates.</p>
<h2>Credit</h2>
<p>Use each item's <code>credit</code> line. The artist is Naman, also known as n1m21n.</p>
</section>`;
  return page({ title: 'Catalogue · Naman (n1m21n)', desc: 'Machine-readable catalogue of Naman (n1m21n): releases, tracks, ISRCs, UPCs, stream and download URLs.',
    url: '/music/catalogue/', image: `media/covers/${albums[0].id}-og.jpg`, body, cls: 'library', md: false });
}

// ---------- room player data (same shape the room already reads)
function roomMusic() {
  return { artist: { ...artist }, albums: albums.map(a => ({
    id: a.id, title: a.title, kind: a.channel === 'official' ? a.kind : 'bandcamp', released: a.released, genre: genreOf(a), cover: a.cover, links: a.links,
    tracks: a.tracks.map(t => ({ n: t.n, id: t.id, title: t.title, src: t.src, dur: t.dur, links: t.links, peaks: t.peaks, bytes: t.bytes })),
  })) };
}

// ---------- feeds
function feeds() {
  const items = albums.flatMap(a => a.tracks.map(t => ({ a, t }))).sort((x, y) => y.a.released.localeCompare(x.a.released) || x.t.n - y.t.n);
  const rfc = d => new Date(d + 'T12:00:00Z').toUTCString();
  const x = s => esc(s);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Naman (n1m21n): music</title>
<link>${SITE}/music/</link>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
<description>Every track by Naman (n1m21n) as an audio feed.</description>
<language>en</language>
<itunes:author>Naman (n1m21n)</itunes:author>
<itunes:image href="${SITE}/media/covers/${albums[0].id}-og.jpg"/>
${items.map(({ a, t }) => `<item>
<title>${x(`${t.title} (${a.title})`)}</title>
<link>${SITE}${trackUrl(a, t)}</link>
<guid isPermaLink="false">${SITE}/${x(t.src)}</guid>
<pubDate>${rfc(a.released)}</pubDate>
<description>${x(`Track ${t.n} of ${a.title} by ${artistLine(t)}, ${a.released}.${t.isrc ? ` ISRC ${t.isrc}.` : ''}`)}</description>
<enclosure url="${SITE}/${x(t.src)}" length="${t.bytes}" type="audio/mp4"/>
<itunes:duration>${Math.round(t.dur)}</itunes:duration>
<itunes:image href="${SITE}/${x(a.cover['1000'])}"/>
</item>`).join('\n')}
</channel>
</rss>
`;
  const json = { version: 'https://jsonfeed.org/version/1.1', title: 'Naman (n1m21n): music', home_page_url: `${SITE}/music/`, feed_url: `${SITE}/feed.json`,
    description: 'Every track by Naman (n1m21n) as an audio feed.', authors: [{ name: 'Naman (n1m21n)', url: `${SITE}/music/` }],
    items: items.map(({ a, t }) => ({ id: `${SITE}/${t.src}`, url: `${SITE}${trackUrl(a, t)}`, title: `${t.title} (${a.title})`,
      content_text: `Track ${t.n} of ${a.title} by ${artistLine(t)}, ${a.released}.${t.isrc ? ` ISRC ${t.isrc}.` : ''}`,
      date_published: `${a.released}T12:00:00Z`, image: `${SITE}/${a.cover['1000']}`, tags: [genreOf(a)].filter(Boolean),
      attachments: [{ url: `${SITE}/${t.src}`, mime_type: 'audio/mp4', size_in_bytes: t.bytes, duration_in_seconds: Math.round(t.dur) },
        ...(dlTrack(a, t) ? [{ url: `${DL}/${dlTrack(a, t).file}`, mime_type: 'audio/mpeg', size_in_bytes: dlTrack(a, t).bytes, duration_in_seconds: Math.round(t.dur) }] : [])] })) };
  return { xml, json };
}

// ---------- Markdown versions (index.md beside every album / track page) and llms-full.txt
const mdLinks = (base, links) => SVC.filter(([k]) => links?.[k]).map(([k, n]) => `[${n}](${SITE}${base}on/${SVC_SLUG(k)})`).join(' · ');
const mdTech = m => m ? `Loudness ${n1(m.lufs)} LUFS integrated, true peak ${n1(m.tp)} dBTP, loudness range ${n1(m.lra)} LU, stereo correlation ${m.stereo.corr.toFixed(2)}. Energy: ${Object.entries(m.bands).map(([k, v]) => `${k} ${n1(v)}%`).join(', ')}.` : '';
function albumMd(a) {
  const facts = [['Artist', a.artist], ['Released', a.released], a.store_date && a.store_date !== a.released && ['In stores', a.store_date], ['Type', kindLabel(a)],
    genreFact(a), ['Tracks', `${a.tracks.length}, ${fmt(totalDur(a))}`], a.label && ['Label', a.label], a.upc && ['UPC', a.upc], a.copyright_p && ['Copyright', a.copyright_p],
    a.licence && ['Licence', `${a.licence} (${a.licence_url})`]].filter(Boolean);
  return `# ${a.title}

${a.about ? a.about + '\n\n' : ''}${facts.map(([k, v]) => `- ${k}: ${v}`).join('\n')}
- Page: ${SITE}${albumUrl(a)}
${mdLinks(albumUrl(a), a.links) ? `- Listen elsewhere: ${mdLinks(albumUrl(a), a.links)}\n` : ''}
## Tracks

${a.tracks.map(t => { const d = dlTrack(a, t), m = techOf(a, t);
    return `${t.n}. [${t.title}](${SITE}${trackUrl(a, t)}) ${fmt(t.dur)}${t.featured?.length ? `, feat. ${t.featured.join(', ')}` : ''}${t.isrc ? `, ISRC ${t.isrc}` : ''}${t.channel !== 'official' && a.channel === 'official' ? ', website and Bandcamp only' : ''}${t.bpm ? `, about ${t.bpm.value} BPM (estimate)` : ''}${t.key ? `, ${t.key.value} (estimate)` : ''}${m ? `, ${n1(m.lufs)} LUFS` : ''}${d ? `, download ${DL}/${d.file}` : ''}`; }).join('\n')}

Credit: ${credit(a)}
`;
}
function trackMd(a, t) {
  const d = dlTrack(a, t), l = langOf(a, t), m = techOf(a, t);
  const facts = [['Artist', artistLine(t)], ['Album', `[${a.title}](${SITE}${albumUrl(a)}), track ${t.n} of ${a.tracks.length}`], ['Released', a.released], ['Length', fmt(t.dur)],
    t.channel !== 'official' && ['Release', 'website and Bandcamp only'], genreFact(a), l && ['Language', l[1]], t.isrc && ['ISRC', t.isrc],
    t.bpm && ['Tempo', `${t.bpm.value} BPM (estimate)`], t.key && ['Key', `${t.key.value} (estimate)`], t.mood && ['Mood', t.mood],
    t.composer && ['Composer', t.composer], t.lyricist && ['Lyricist', t.lyricist], t.producer && ['Producer', t.producer], t.mixing && ['Mixing', t.mixing],
    t.mastering && ['Mastering', t.mastering], t.ai_use && ['AI use', t.ai_use], t.explicit && ['Content', 'explicit'], a.copyright_p && ['Copyright', a.copyright_p],
    a.licence && ['Licence', `${a.licence} (${a.licence_url})`], ['Stream', `${SITE}/${t.src} (AAC)`], d && ['Download', `${DL}/${d.file} (${quality(d)})`]].filter(Boolean);
  return `# ${t.title}

${facts.map(([k, v]) => `- ${k}: ${v}`).join('\n')}
- Page: ${SITE}${trackUrl(a, t)}
${mdLinks(trackUrl(a, t), t.links) ? `- Listen elsewhere: ${mdLinks(trackUrl(a, t), t.links)}\n` : ''}${m ? `\n## Technical\n\n${mdTech(m)} Measured from the download file.\n` : ''}${t.story ? `\n## Story\n\n${t.story}\n` : ''}${t.lyrics ? `\n## Lyrics\n\n${t.lyrics}\n` : ''}
Credit: ${credit(a, t)}
`;
}
function llmsFull() {
  const head = fs.readFileSync(path.join(PUB, 'llms.txt'), 'utf8').replace(/<!-- music:start[\s\S]*?<!-- music:end -->/, '').trimEnd();
  return `${head}

# Full music catalogue

Generated from the catalogue (${SITE}/music/catalogue.json). Every album, then every track in full. Tempo and key are estimates; loudness is measured from the download file. Downloads are free under CC BY-NC-ND 4.0.

${albums.map(a => albumMd(a).replace(/^# /, '## ') + '\n' + a.tracks.map(t => trackMd(a, t).replace(/^# (.*)/, `### $1 (${a.title} #${t.n})`).replace(/^## /gm, '#### ')).join('\n')).join('\n')}`;
}

// ---------- llms.txt music section (between markers; the rest of the file is hand-kept)
function llmsMusic() {
  const lines = ['<!-- music:start (generated by site/music/build.mjs from the catalogue; edit the catalogue, not this) -->', '## Music',
    `${albums.length} releases, ${albums.reduce((s, a) => s + a.tracks.length, 0)} tracks. Every track has its own page, a stream and a tagged MP3 download.`,
    `- Library: ${SITE}/music/`, `- Catalogue (JSON, documented at ${SITE}/music/catalogue/): ${SITE}/music/catalogue.json`,
    `- Full catalogue as Markdown, one file: ${SITE}/llms-full.txt (each page also as Markdown: add index.md to its URL)`,
    `- Licence: downloads are free under CC BY-NC-ND 4.0 (share with credit, no commercial use, no modified versions)`,
    `- Credit: Naman (n1m21n), with a link to the track or album page.`, ''];
  for (const a of albums) {
    const facts = [a.released, kindLabel(a), `${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''}`, genreOf(a), a.upc && `UPC ${a.upc}`].filter(Boolean).join(', ');
    lines.push(`### [${a.title}](${SITE}${albumUrl(a)})`, facts + '.', a.tracks.map(t => `[${t.title}](${SITE}${trackUrl(a, t)})${t.featured?.length ? ` feat. ${t.featured.join(', ')}` : ''}`).join(' · '), '');
  }
  lines.push('<!-- music:end -->');
  return lines.join('\n');
}

// ---------- write
function write(rel, s) { const f = path.join(PUB, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof s === 'string' ? s : JSON.stringify(s)); }
for (const d of fs.readdirSync(OUT, { withFileTypes: true })) if (d.isDirectory()) fs.rmSync(path.join(OUT, d.name), { recursive: true });
const urls = ['/music/', '/music/catalogue/'];
write('music/index.html', libraryPage());
write('music/catalogue/index.html', cataloguePage());
albums.forEach((a, i) => {
  write(`music/${a.id}/index.html`, albumPage(a, i)); write(`music/${a.id}/index.md`, albumMd(a)); urls.push(albumUrl(a));
  for (const t of a.tracks) { write(`music/${a.id}/${t.id}/index.html`, trackPage(a, t)); write(`music/${a.id}/${t.id}/index.md`, trackMd(a, t)); urls.push(trackUrl(a, t)); }
});
write('music/catalogue.json', catalogue());
for (const f of ['music.css', 'app.js']) if (fs.existsSync(path.join(HERE, f))) fs.copyFileSync(path.join(HERE, f), path.join(OUT, f));
write('music/urls.json', urls);
// compact data for the in-page player and crate (app.js)
write('music/player.json', { dl: DL, albums: albums.map(a => {
  const th = themes[a.id];
  return { id: a.id, title: a.title, year: a.released.slice(0, 4), released: a.released, official: a.channel === 'official', cover: a.cover['400'],
    theme: th && { g: th.ground, s: th.surface, i: th.ink, m: th.muted, a: th.accent, at: th.accent_text, oa: th.on_accent },
    tracks: a.tracks.map(t => ({ n: t.n, id: t.id, title: t.title, by: artistLine(t), dur: t.dur, src: t.src, peaks: t.peaks,
      isrc: t.isrc, lang: t.instrumental ? 'instrumental' : (t.language || a.language || a.store_language || '').toLowerCase(), extra: t.channel !== 'official',
      dl: dlTrack(a, t)?.file })) };
}) });
write('data/music.json', roomMusic());
const f = feeds(); write('feed.xml', f.xml); write('feed.json', JSON.stringify(f.json, null, 1));
const llmsFile = path.join(PUB, 'llms.txt');
let llms = fs.readFileSync(llmsFile, 'utf8');
llms = llms.includes('<!-- music:start') ? llms.replace(/<!-- music:start[\s\S]*?<!-- music:end -->/, llmsMusic()) : llms.trimEnd() + '\n\n' + llmsMusic() + '\n';
fs.writeFileSync(llmsFile, llms);
write('llms-full.txt', llmsFull());
// short platform links; Cloudflare Pages reads public/_redirects (limit 2000 static rules)
const seen = new Set(redirects.map(r => r[0]));
if (seen.size !== redirects.length || redirects.length > 2000) throw new Error(`redirects: ${redirects.length} rules, ${seen.size} unique`);
write('_redirects', `# generated by site/music/build.mjs: short links to each release on other platforms\n${redirects.map(([f, t]) => `${f} ${t} 302`).join('\n')}\n`);
// per-track downloads into public/dl (hard links, so no second copy on disk); stale files are removed
const DLSRC = path.join(ROOT, 'build-cache', 'dl'), DLOUT = path.join(PUB, 'dl');
const want = new Set(albums.flatMap(a => a.tracks.map(t => dlTrack(a, t)?.file).filter(Boolean)));
if (want.size && fs.existsSync(DLSRC)) {
  for (const f of fs.existsSync(DLOUT) ? fs.readdirSync(DLOUT, { recursive: true }) : []) {
    const p = path.join(DLOUT, f); if (fs.statSync(p).isFile() && !want.has(f.split(path.sep).join('/'))) fs.rmSync(p);
  }
  for (const f of want) {
    const src = path.join(DLSRC, f), dst = path.join(DLOUT, f);
    if (!fs.existsSync(src)) throw new Error(`download missing: build-cache/dl/${f}`);
    if (fs.existsSync(dst) && fs.statSync(dst).size === fs.statSync(src).size && fs.statSync(dst).mtimeMs >= fs.statSync(src).mtimeMs) continue;
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.rmSync(dst, { force: true });
    try { fs.linkSync(src, dst); } catch { fs.copyFileSync(src, dst); }
  }
}
console.log(`music: ${urls.length} pages, ${redirects.length} platform links, tech for ${Object.keys(tech.tracks).length} tracks, ${want.size} downloads (${DL})`);

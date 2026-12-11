// Builds the music service from the catalogue (site/catalog), the one source of truth.
//   node music/build.mjs            (run by `npm run build` and `npm run dev`)
// Writes, all generated (gitignored except where noted):
//   public/music/index.html                      library (crate + full track index)
//   public/music/<album>/index.html              album page, themed from its cover
//   public/music/<album>/<track>/index.html      track page with a plain <audio> player (works without JS)
//   public/music/catalogue/index.html            documentation of the machine-readable catalogue
//   public/bio/, public/art/index.html          artist bio and artworks pages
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
import crypto from 'node:crypto';
import { IDENTITY, PERSON, INFINITE } from '../seo.js';

const HERE = import.meta.dirname, SITE_DIR = path.resolve(HERE, '..'), ROOT = path.resolve(SITE_DIR, '..');
// pages ask for music.css and app.js by a hash of their contents, so a deploy reaches browsers that cached the old ones
const VER = crypto.createHash('sha1').update(['music.css', 'app.js'].map(f => fs.readFileSync(path.join(HERE, f), 'utf8')).join('')).digest('hex').slice(0, 10);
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
const kindLabel = a => a.channel === 'official' ? (KIND[a.kind] || a.kind) : `${KIND[a.kind] || a.kind} · special edition`;
const artistLine = t => t.artist + (t.featured?.length ? ` feat. ${t.featured.join(', ')}` : '');
const quality = d => d ? (d.from_master ? 'MP3 320k' : `MP3 ${d.quality}k`) : null;
const credit = (a, t) => `${t ? `"${t.title}" ` : ''}${t ? 'from ' : ''}${a.title} by Naman (n1m21n), ${SITE}${t ? trackUrl(a, t) : albumUrl(a)}`;

const SVC_SLUG = k => k.replace(/_/g, '-');

// ---------- listen elsewhere: short links /music/<album>/[<track>/]on/<service> redirect (302) to the platform
function listen(base, links, title) {
  const have = SVC.filter(([k]) => links?.[k]);
  if (!have.length) return '';
  for (const [k] of have) redirects.push([`${base}on/${SVC_SLUG(k)}`, links[k]]);
  return `<section class="listen" aria-label="listen elsewhere"><h2>Listen elsewhere</h2><p class="svcs">${have.map(([k, n]) =>
    `<a class="svc" href="${base}on/${SVC_SLUG(k)}" data-out="${k}" rel="noopener">${n}</a>`).join('')}</p></section>`;
}

// ---------- structured data
const ARTIST = { '@type': 'MusicGroup', '@id': `${SITE}/#music`, name: artist.name, alternateName: 'n1m21n', url: `${SITE}/music/`,
  sameAs: [...rd(path.join(PUB, 'data', 'links.json')).socials.map(s => s.url), ...IDENTITY] };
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
    if (a.tags?.length) o.keywords = a.tags.join(', ');
    if (t.lyrics || t.composer || t.lyricist) {
      const comp = { '@type': 'MusicComposition', name: t.title };
      if (t.composer) comp.composer = { '@type': 'Person', name: t.composer };
      if (t.lyricist) comp.lyricist = { '@type': 'Person', name: t.lyricist };
      if (t.lyrics) comp.lyrics = { '@type': 'CreativeWork', text: t.lyrics };
      o.recordingOf = comp;
    }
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
    albumProductionType: 'StudioAlbum', sameAs: [...Object.values(a.links || {}), ...[a.musicbrainz, a.wikidata, a.discogs, a.internet_archive].filter(Boolean)], creditText: credit(a),
    track: { '@type': 'ItemList', numberOfItems: a.tracks.length, itemListElement: a.tracks.map(t => ({ '@type': 'ListItem', position: t.n, item: recordingLd(a, t, false) })) },
  };
  if (genreOf(a)) o.genre = genreOf(a);
  if (a.tags?.length) o.keywords = a.tags.join(', ');
  const al = LANG[(a.language || a.store_language || '').toLowerCase()];
  if (al) o.inLanguage = al[0];
  if (a.about) o.description = a.about;
  if (a.press) o.subjectOf = a.press.map(p => ({ '@type': 'Article', headline: p.title, url: p.url, datePublished: p.date,
    author: { '@type': 'Person', name: p.author }, publisher: { '@type': 'Organization', name: p.publication } }));
  if (a.videos) o.video = a.videos.map(v => ({ '@type': 'VideoObject', name: v.title, url: v.url, uploadDate: v.date, description: `${v.title}, from ${a.title} by Naman (n1m21n)`,
    thumbnailUrl: `https://i.ytimg.com/vi/${v.url.split('v=')[1]}/hqdefault.jpg`, embedUrl: `https://www.youtube.com/embed/${v.url.split('v=')[1]}` }));
  if (a.upc) o[`gtin${a.upc.length}`] = a.upc;
  if (a.label) o.recordLabel = { '@type': 'Organization', name: a.label };
  if (a.copyright_p) o.copyrightNotice = a.copyright_p;
  if (a.licence_url) o.license = a.licence_url;
  return o;
}
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

// breadcrumbs: home > music > album > track, as many as the page is deep
const crumbs = (trail, url) => ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [['n1m21n', '/'], ...(url === '/art/' ? [['Art', url]] : [['Music', '/music/'], ...trail])].map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${u}` })) });

// ---------- page shell
// GA4, loaded after the page so it never slows playback; app.js sends music_play, music_complete, file_download,
// and listen_elsewhere events through gtag when it is present
const ga = id => `<script>addEventListener('load',function(){setTimeout(function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id=${id}';document.head.appendChild(s)},1500)});window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');</script>\n`;
const themeStyle = th => th ? ` style="--g:${th.ground};--s:${th.surface};--i:${th.ink};--m:${th.muted};--a:${th.accent};--at:${th.accent_text};--oa:${th.on_accent};--l:${th.label};--lr:${th.label_ring}" data-scheme="${th.scheme}"` : '';
function page({ title, desc, url, image, body, jsonld, theme, trail = [], cls = '', md = true, oembed = false, ogExtra = '' }) {
  const ogType = url === '/bio/' ? 'profile' : url === '/music/' || url === '/art/' || url === '/music/catalogue/' ? 'website' : url.split('/').length > 4 ? 'music.song' : 'music.album';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:site_name" content="n1m21n">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}/${image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
${ogExtra}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@n1m21n"><meta name="twitter:creator" content="@n1m21n">
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SITE}/${image}">
<meta name="theme-color" content="${theme ? theme.ground : '#F1E9D2'}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="alternate" type="application/json" title="Catalogue" href="/music/catalogue.json">
<link rel="alternate" type="application/rss+xml" title="Audio feed" href="/feed.xml">
<link rel="alternate" type="application/feed+json" title="Audio feed (JSON)" href="/feed.json">
${oembed ? `<link rel="alternate" type="application/json+oembed" title="${esc(title)}" href="${SITE}${url}oembed.json">\n` : ''}${md ? `<link rel="alternate" type="text/markdown" title="This page as Markdown" href="${url}index.md">\n` : ''}<link rel="alternate" type="text/plain" title="Plain-text guide for language models" href="/llms.txt">
<link rel="alternate" type="text/plain" title="Full catalogue for language models" href="/llms-full.txt">
${CFG.ga4_id ? ga(CFG.ga4_id) : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75,800&family=DM+Mono:wght@400;500&display=swap">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75,800&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<noscript><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75,800&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet"></noscript>
${url === '/music/' ? '<link rel="preload" href="/music/player.json" as="fetch" crossorigin>\n' : ''}<link rel="stylesheet" href="/music/music.css?v=${VER}">
${jsonld ? ld(jsonld) : ''}
${crumbs(trail, url)}
</head>
<body class="${cls}"${themeStyle(theme)}>
<header class="top"><a class="mark" href="/music/">n1m21n <span>/ music</span></a>
<nav><a href="/music/">music</a><a href="/art/">art</a><a href="/bio/">bio</a><a href="/">the room</a></nav></header>
<main id="main">
${body}
</main>
<footer class="foot"><p>Music by Naman (n1m21n), free to download under <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" rel="license">CC BY-NC-ND 4.0</a>. <a href="/music/catalogue/">Catalogue for apps and agents</a> · <a href="/feed.xml">audio feed</a> · <a href="/llms.txt">llms.txt</a></p></footer>
<div id="player" hidden></div>
<script type="module" src="/music/app.js?v=${VER}"></script>
</body>
</html>
`;
}

const sleeve = (a, size = 400, lazy = true, priority = false) => `<img class="cover" src="/${esc(a.cover[size])}" alt="${esc(a.title)} cover" width="${size}" height="${size}" decoding="async"${lazy ? ' loading="lazy"' : ''}${priority ? ' fetchpriority="high"' : ''}>`;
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

// search snippet: cut at a word, never longer than about 160 characters
const clip = s => s.length <= 160 ? s : s.slice(0, 157).replace(/\s+\S*$/, '') + '…';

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
<button class="btn" type="button" data-shuffle="${a.id}">Shuffle</button>${a.links?.spotify ? `\n<a class="btn" href="${esc(a.links.spotify)}" target="_blank" rel="noopener" data-ext="spotify">Spotify</a>` : ''}</div>
</div>
</section>
<section class="tracks"><h2 class="sr">Tracks</h2>
${split ? `<ol class="list">${official.map(t => trackRow(a, t)).join('')}</ol><p class="divider">Bonus tracks</p><ol class="list" start="${extras[0].n}">${extras.map(t => trackRow(a, t)).join('')}</ol>`
    : `<ol class="list">${a.tracks.map(t => trackRow(a, t)).join('')}</ol>`}
</section>
<section class="facts"><h2>About this release</h2>
${a.about ? a.about.split('\n\n').map(p => `<p class="about">${esc(p)}</p>`).join('') : ''}
<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${k === 'Licence' ? v : esc(v)}</dd>`).join('')}</dl>
${(a.videos || []).map(v => `<p class="credit">Video: <a href="${esc(v.url)}" rel="noopener">${esc(v.title)}</a>, YouTube, ${v.date}</p>`).join('')}
${(a.press || []).map(p => `<p class="credit">Review: <a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a>, ${esc(p.publication)}, ${p.date}</p>`).join('')}
<p class="credit">Credit: ${esc(credit(a))}</p>
</section>
${listen(albumUrl(a), a.links, a.title)}
<nav class="pn">${prev ? `<a href="${albumUrl(prev)}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="${albumUrl(next)}">${esc(next.title)} →</a>` : '<span></span>'}</nav>
</article>`;
  const onSvc = SVC.filter(([k]) => a.links?.[k]).map(([, n]) => n);
  const stream = onSvc.length ? ` Stream on ${onSvc.length > 1 ? onSvc.slice(0, -1).join(', ') + ' and ' + onSvc.at(-1) : onSvc[0]}.` : '';
  const desc = clip(`${a.title}, ${kindLabel(a).replace(' · special edition', ' (special edition)').toLowerCase()} by Naman (n1m21n), ${a.released.slice(0, 4)}.${stream}${a.about ? ' ' + a.about.split('\n')[0] : ''}`);
  const ogExtra = `<meta property="music:musician" content="${SITE}/music/">\n<meta property="music:release_date" content="${esc(a.released)}">\n` + a.tracks.map(t => `<meta property="music:song" content="${SITE}${trackUrl(a, t)}">`).join('\n') + '\n';
  return page({ title: `${a.title} (${a.released.slice(0, 4)}) · ${kindLabel(a).split(' · ')[0].toLowerCase()} by Naman (n1m21n)`, desc, url: albumUrl(a), image: `media/covers/${a.id}-og.jpg`, body, jsonld: albumLd(a), theme: th, trail: [[a.title, albumUrl(a)]], oembed: true, ogExtra });
}

// ---------- track page
function trackPage(a, t) {
  const th = themes[a.id], d = dlTrack(a, t), l = langOf(a, t);
  const est = (v, unit = '') => v ? `${esc(v.value)}${unit} <small>(estimate)</small>` : null;
  const facts = [
    ['Artist', artistLine(t)], ['Album', `<a href="${albumUrl(a)}">${esc(a.title)}</a>, track ${t.n} of ${a.tracks.length}`],
    ['Released', a.released], ['Length', fmt(t.dur)], t.channel !== 'official' && ['Release', a.channel === 'official' ? 'bonus track' : 'special edition'],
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
${d ? `<a class="btn" href="${DL}/${d.file}" download>${dlIcon} Download <small>${quality(d)}, ${(d.bytes / 1e6).toFixed(1)} MB</small></a>` : ''}${t.links?.spotify ? `\n<a class="btn" href="${esc(t.links.spotify)}" target="_blank" rel="noopener" data-ext="spotify">Spotify</a>` : ''}</div>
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
<nav class="pn">${prev ? `<a href="${trackUrl(a, prev)}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="${trackUrl(a, next)}">${esc(next.title)} →</a>` : '<span></span>'}</nav>
</article>`;
  const desc = `${t.title} by ${artistLine(t)}, track ${t.n} on ${a.title} (${a.released.slice(0, 4)}), ${fmt(t.dur)}.${t.isrc ? ` ISRC ${t.isrc}.` : ''} Listen and download.`;
  const json = { '@context': 'https://schema.org', ...recordingLd(a, t, true) };
  const ogExtra = `<meta property="music:musician" content="${SITE}/music/">\n<meta property="music:album" content="${SITE}${albumUrl(a)}">\n<meta property="music:album:track" content="${t.n}">\n<meta property="music:duration" content="${Math.round(t.dur)}">\n<meta property="og:audio" content="${SITE}/${esc(t.src)}">\n<meta property="og:audio:type" content="audio/mp4">\n`;
  return page({ title: `${t.title} · ${a.title} · Naman (n1m21n)`, desc, url: trackUrl(a, t), image: `media/covers/${a.id}-og.jpg`, body, jsonld: json, theme: th, trail: [[a.title, albumUrl(a)], [t.title, trackUrl(a, t)]], oembed: true, ogExtra });
}

// ---------- library
function libraryPage() {
  const nTracks = albums.reduce((s, a) => s + a.tracks.length, 0);
  const body = `<section class="lib">
<h1>Music</h1>
<div class="crate" id="crate" aria-label="record crate"></div>
<h2>Releases</h2>
<ul class="grid" id="grid">${albums.map((a, i) => `<li data-a="${a.id}"><a href="${albumUrl(a)}">${sleeve(a, 400, i >= 4, i < 4)}<b>${esc(a.title)}</b><span>${a.released.slice(0, 4)} · ${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''}${a.channel !== 'official' ? ' · special edition' : ''}</span></a></li>`).join('')}</ul>
<h2>All tracks</h2>
<ol class="list index" id="index">${albums.flatMap(a => a.tracks.map(t => trackRow(a, t, true))).join('')}</ol>
</section>`;
  const json = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Music by Naman (n1m21n)', url: `${SITE}/music/`,
    about: ARTIST, hasPart: albums.map(a => ({ '@type': 'MusicAlbum', '@id': `${SITE}${albumUrl(a)}#album`, name: a.title, url: `${SITE}${albumUrl(a)}` })) };
  return page({ title: 'Music · Naman (n1m21n)', desc: `${albums.length} releases and ${nTracks} tracks by Naman (n1m21n). Listen, download, credits and ISRCs.`,
    url: '/music/', image: `media/covers/${albums[0].id}-og.jpg`, body, jsonld: json, cls: 'library', md: false });
}

// ---------- artist bio (/bio/): the owner's own text, catalog/bio.txt
const BIO = fs.readFileSync(path.join(CAT, 'bio.txt'), 'utf8').trim().split('\n\n');
const socials = rd(path.join(PUB, 'data', 'links.json')).socials;
const timeline = rd(path.join(PUB, 'data', 'links.json')).timeline.slice().sort((a, b) => a.from - b.from);
const timelineYear = p => `${p.from}${p.to ? `–${String(p.to).slice(2)}` : ''}`;
const elsewhere = [...socials.map(s => [s.label, s.url]), ['Wikidata', IDENTITY[0]], ['MusicBrainz', IDENTITY[1]]];
const reviews = albums.flatMap(a => (a.press || []).map(p => ({ ...p, album: a })));
function bioPage() {
  const link = s => esc(s).replace(/https:\/\/[^\s<]+[^\s<.,]/g, u => `<a href="${u}">${u}</a>`);
  const body = `<section class="doc">
<h1>Naman (n1m21n)</h1>
${BIO.map(p => `<p>${link(p)}</p>`).join('\n')}
<h2>Timeline</h2>
<ul>${timeline.map(p => `<li>${timelineYear(p)} — ${p.url ? `<a href="${esc(p.url)}" rel="noopener">${esc(p.label)}</a>` : esc(p.label)}${p.first_release ? ` (first release: ${esc(p.first_release)})` : ''}</li>`).join('')}</ul>
<h2>Releases</h2>
<ul>${albums.map(a => `<li><a href="${albumUrl(a)}">${esc(a.title)}</a>, ${a.released.slice(0, 4)}, ${kindLabel(a)}</li>`).join('')}</ul>
${reviews.length ? `<h2>Press</h2>\n<ul>${reviews.map(p => `<li><a href="${esc(p.url)}" rel="noopener">${esc(p.title)}</a>, ${esc(p.publication)}, ${p.date}</li>`).join('')}</ul>` : ''}
<h2>Elsewhere</h2>
<ul>${elsewhere.map(([n, u]) => `<li><a href="${esc(u)}" rel="me noopener">${esc(n)}</a></li>`).join('')}</ul>
</section>`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'ProfilePage', url: `${SITE}/bio/`, name: 'Naman (n1m21n)',
    mainEntity: { ...PERSON, url: `${SITE}/bio/`, description: BIO.slice(0, -1).join(' '), sameAs: elsewhere.map(e => e[1]) } };
  return page({ title: 'Naman (n1m21n): bio, music, art and Infinite', desc: 'Naman Soni (n1m21n): electronic music producer and visual artist from Delhi NCR, maker of Infinite. Bio, releases, press and official links.', url: '/bio/', image: `media/covers/${albums[0].id}-og.jpg`, body, jsonld, trail: [['Bio', '/bio/']] });
}
const bioMd = () => `# Naman (n1m21n)

${BIO.join('\n\n')}

## Timeline
${timeline.map(p => `- ${timelineYear(p)} — ${p.url ? `[${p.label}](${p.url})` : p.label}${p.first_release ? ` (first release: ${p.first_release})` : ''}`).join('\n')}

## Releases
${albums.map(a => `- [${a.title}](${SITE}${albumUrl(a)}), ${a.released}`).join('\n')}
${reviews.length ? `\n## Press\n${reviews.map(p => `- [${p.title}](${p.url}), ${p.publication}, ${p.date}`).join('\n')}\n` : ''}
## Elsewhere
${elsewhere.map(([n, u]) => `- [${n}](${u})`).join('\n')}
`;

// ---------- artworks (/art/): the room's gallery (public/data/art.json) as plain HTML; captions are the owner's own
const ART = rd(path.join(PUB, 'data', 'art.json')).halls;
function artPage() {
  const works = ART.flatMap(h => h.works);
  const name = w => w.caption?.split('\n')[0].trim() || `Artwork, ${w.date}`;
  // a filled wall of pictures, no visible text: each one opens its Instagram post (or gallery room fallback); captions live in alt and the JSON-LD
  const thumb = src => src.startsWith('/media/art/') ? `/media/art-thumb/${src.slice('/media/art/'.length)}` : src;
  const tile = (w, i) => `<a href="${esc(w.url || `/?hall=${w.hall}`)}"${w.url ? ' target="_blank" rel="noopener noreferrer"' : ''} style="--r:${(w.w / w.h).toFixed(3)}"><img src="${thumb(w.img)}" alt="${esc(`${w.caption ? w.caption.replace(/\s+/g, ' ') : `Artwork, ${w.date}`} (artwork by Naman, n1m21n, ${w.date})`)}" ${i < 8 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="${w.w}" height="${w.h}"></a>`;
  const body = `<section class="art">
<h1 class="sr">Art by Naman (n1m21n)</h1>
<div class="wall">${[...ART].reverse().flatMap(h => [...h.works].reverse()).map(tile).join('\n')}</div>
</section>`;
  const by = { '@id': `${SITE}/#naman` };
  const media = w => ({ name: name(w), creator: by, creditText: 'Naman (n1m21n)', url: `${SITE}/art/`, ...(w.video
    ? { '@type': 'VideoObject', contentUrl: SITE + w.video, thumbnailUrl: SITE + w.img, uploadDate: w.date, description: w.caption || name(w) }
    : { '@type': 'ImageObject', contentUrl: SITE + w.img, datePublished: w.date, ...(w.caption ? { caption: w.caption } : {}) }) });
  const jsonld = { '@context': 'https://schema.org', '@graph': [PERSON, { '@type': 'CollectionPage', url: `${SITE}/art/`, name: 'Art by Naman (n1m21n)', author: by, hasPart: works.map(media) }] };
  return page({ title: 'Art and visuals · Naman (n1m21n)', desc: `${works.length} artworks and moving images by Naman (n1m21n), visual artist and electronic musician from Delhi NCR, 2020 onwards.`,
    url: '/art/', image: `media/covers/${albums[0].id}-og.jpg`, body, jsonld, trail: [], md: false });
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
      links: a.links, musicbrainz: a.musicbrainz, internet_archive: a.internet_archive, press: a.press, theme: themes[a.id] && { ground: themes[a.id].ground, ink: themes[a.id].ink, accent: themes[a.id].accent },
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
        sources: t._src,
      })),
    })),
  };
}

function cataloguePage() {
  const fields = [
    ['albums[].id / tracks[].id', 'stable slugs used in page URLs'], ['channel', '"official" = released to stores via TuneCore; "site+bandcamp" = special editions and bonus tracks, only on this site and Bandcamp'],
    ['released', 'original release date (ISO 8601)'], ['store_date', 'date the stores list, when it differs'], ['upc', 'album barcode (schema.org gtin12/gtin13)'],
    ['isrc', 'recording code, official tracks only'], ['duration', 'seconds'], ['bpm, key', 'measured from the audio: always {value, estimate: true}'],
    ['stream.url', 'AAC 128k, plays in any browser, CORS open'], ['download.url', 'MP3 with ID3 tags and cover art; from_master false means the original lossy file'],
    ['peaks', '96 loudness values 0–99 for a waveform'], ['sources', 'where each value came from: tunecore, apple, bandcamp, site, measured, owner'],
    ['credit', 'the line to use when you play, recommend or quote the work'],
    ['links', 'the release on Spotify, Apple Music, YouTube Music and Bandcamp; each also works as a short link, /music/<album>/[<track>/]on/<service>'],
    ['musicbrainz', 'the release on MusicBrainz, where it has one'],
    ['internet_archive', 'the release on the Internet Archive, where it has one'],
    ['press', 'reviews of the release by other publications'],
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
<h2>Licence</h2>
<p>Downloads are free under <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/" rel="license">CC BY-NC-ND 4.0</a>: share with credit, no commercial use, no modified versions. Each file carries the licence in its tags.</p>
<h2>Every page as Markdown</h2>
<p>Add <code>index.md</code> to any album or track URL, for example <a href="${albumUrl(albums[0])}index.md">${albumUrl(albums[0])}index.md</a>. <a href="/llms-full.txt">/llms-full.txt</a> holds the whole catalogue in one file.</p>
<h2>Blank values</h2>
<p>A field that is missing is unknown, not empty. Values are never guessed; measured ones are marked as estimates.</p>
<h2>Credit</h2>
<p>Use each item's <code>credit</code> line. The artist is Naman, also known as n1m21n.</p>
</section>`;
  const desc = 'Machine-readable catalogue of Naman (n1m21n): releases, tracks, ISRCs, UPCs, stream and download URLs.';
  const json = { '@context': 'https://schema.org', '@type': 'Dataset', name: 'Music catalogue of Naman (n1m21n)', description: desc,
    url: `${SITE}/music/catalogue/`, creator: ARTIST, license: 'https://creativecommons.org/licenses/by-nc-nd/4.0/', isAccessibleForFree: true,
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE}/music/catalogue.json` }] };
  return page({ title: 'Catalogue · Naman (n1m21n)', desc, jsonld: json, trail: [['Catalogue', '/music/catalogue/']],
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
function albumMd(a) {
  const facts = [['Artist', a.artist], ['Released', a.released], a.store_date && a.store_date !== a.released && ['In stores', a.store_date], ['Type', kindLabel(a)],
    genreFact(a), ['Tracks', `${a.tracks.length}, ${fmt(totalDur(a))}`], a.label && ['Label', a.label], a.upc && ['UPC', a.upc], a.copyright_p && ['Copyright', a.copyright_p],
    a.licence && ['Licence', `${a.licence} (${a.licence_url})`]].filter(Boolean);
  return `# ${a.title}

${a.about ? a.about + '\n\n' : ''}${facts.map(([k, v]) => `- ${k}: ${v}`).join('\n')}
- Page: ${SITE}${albumUrl(a)}
${a.musicbrainz ? `- MusicBrainz: ${a.musicbrainz}\n` : ''}${a.internet_archive ? `- Internet Archive: ${a.internet_archive}\n` : ''}${(a.press || []).map(p => `- Review: [${p.title}](${p.url}), ${p.publication}, ${p.date}\n`).join('')}${mdLinks(albumUrl(a), a.links) ? `- Listen elsewhere: ${mdLinks(albumUrl(a), a.links)}\n` : ''}
## Tracks

${a.tracks.map(t => { const d = dlTrack(a, t);
    return `${t.n}. [${t.title}](${SITE}${trackUrl(a, t)}) ${fmt(t.dur)}${t.featured?.length ? `, feat. ${t.featured.join(', ')}` : ''}${t.isrc ? `, ISRC ${t.isrc}` : ''}${t.channel !== 'official' && a.channel === 'official' ? ', bonus track' : ''}${t.bpm ? `, about ${t.bpm.value} BPM (estimate)` : ''}${t.key ? `, ${t.key.value} (estimate)` : ''}${d ? `, download ${DL}/${d.file}` : ''}`; }).join('\n')}

Credit: ${credit(a)}
`;
}
function trackMd(a, t) {
  const d = dlTrack(a, t), l = langOf(a, t);
  const facts = [['Artist', artistLine(t)], ['Album', `[${a.title}](${SITE}${albumUrl(a)}), track ${t.n} of ${a.tracks.length}`], ['Released', a.released], ['Length', fmt(t.dur)],
    t.channel !== 'official' && ['Release', a.channel === 'official' ? 'bonus track' : 'special edition'], genreFact(a), l && ['Language', l[1]], t.isrc && ['ISRC', t.isrc],
    t.bpm && ['Tempo', `${t.bpm.value} BPM (estimate)`], t.key && ['Key', `${t.key.value} (estimate)`], t.mood && ['Mood', t.mood],
    t.composer && ['Composer', t.composer], t.lyricist && ['Lyricist', t.lyricist], t.producer && ['Producer', t.producer], t.mixing && ['Mixing', t.mixing],
    t.mastering && ['Mastering', t.mastering], t.ai_use && ['AI use', t.ai_use], t.explicit && ['Content', 'explicit'], a.copyright_p && ['Copyright', a.copyright_p],
    a.licence && ['Licence', `${a.licence} (${a.licence_url})`], ['Stream', `${SITE}/${t.src} (AAC)`], d && ['Download', `${DL}/${d.file} (${quality(d)})`]].filter(Boolean);
  return `# ${t.title}

${facts.map(([k, v]) => `- ${k}: ${v}`).join('\n')}
- Page: ${SITE}${trackUrl(a, t)}
${mdLinks(trackUrl(a, t), t.links) ? `- Listen elsewhere: ${mdLinks(trackUrl(a, t), t.links)}\n` : ''}${t.story ? `\n## Story\n\n${t.story}\n` : ''}${t.lyrics ? `\n## Lyrics\n\n${t.lyrics}\n` : ''}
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

// ---------- oEmbed + minimal iframe player
function embedPage(a, t) {
  const th = themes[a.id];
  const tr = t || a.tracks[0];
  const u = t ? trackUrl(a, t) : albumUrl(a);
  const heading = t ? t.title : a.title;
  const sub = t ? `${artistLine(t)} · ${a.title}` : `${a.artist} · ${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(heading)} · Naman (n1m21n)</title><meta name="robots" content="noindex">
<style>*{box-sizing:border-box;margin:0}body{font:14px/1.35 system-ui,-apple-system,sans-serif;background:var(--g,#111);color:var(--i,#f5f5f5);padding:12px;display:flex;gap:12px;align-items:center;height:100vh}
img{width:96px;height:96px;border-radius:6px;object-fit:cover;flex:0 0 auto}.meta{min-width:0;flex:1}h1{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
p{font-size:12px;opacity:.75;margin:2px 0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}audio{width:100%;height:34px}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}</style></head>
<body${themeStyle(th)}><a href="${SITE}${u}" target="_blank" rel="noopener"><img src="/${esc(a.cover['400'])}" alt="${esc(a.title)} cover"></a>
<div class="meta"><h1><a href="${SITE}${u}" target="_blank" rel="noopener">${esc(heading)}</a></h1><p>${esc(sub)}</p>
<audio controls preload="none" src="/${esc(tr.src)}"></audio></div></body></html>`;
}
function oembedData(a, t) {
  const u = t ? trackUrl(a, t) : albumUrl(a);
  const title = t ? `${t.title} · ${a.title} · Naman (n1m21n)` : `${a.title} · Naman (n1m21n)`;
  return {
    version: '1.0', type: 'rich', provider_name: 'n1m21n', provider_url: `${SITE}/music/`,
    author_name: 'Naman (n1m21n)', author_url: `${SITE}/music/`, title,
    thumbnail_url: `${SITE}/media/covers/${a.id}-og.jpg`, thumbnail_width: 1200, thumbnail_height: 630,
    width: 520, height: 140,
    html: `<iframe src="${SITE}${u}embed/" width="100%" height="140" frameborder="0" allow="autoplay" loading="lazy" title="${esc(title)}"></iframe>`,
  };
}

// ---------- write
function write(rel, s) { const f = path.join(PUB, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof s === 'string' ? s : JSON.stringify(s)); }
fs.mkdirSync(OUT, { recursive: true });                       // not there in a fresh clone: it is all made here
for (const d of fs.readdirSync(OUT, { withFileTypes: true })) if (d.isDirectory()) fs.rmSync(path.join(OUT, d.name), { recursive: true });
const urls = ['/music/', '/music/catalogue/', '/bio/', '/art/'];
write('bio/index.html', bioPage()); write('bio/index.md', bioMd());
write('art/index.html', artPage());
write('music/index.html', libraryPage());
write('music/catalogue/index.html', cataloguePage());
albums.forEach((a, i) => {
  write(`music/${a.id}/index.html`, albumPage(a, i)); write(`music/${a.id}/index.md`, albumMd(a));
  write(`music/${a.id}/oembed.json`, oembedData(a)); write(`music/${a.id}/embed/index.html`, embedPage(a));
  urls.push(albumUrl(a));
  for (const t of a.tracks) {
    write(`music/${a.id}/${t.id}/index.html`, trackPage(a, t)); write(`music/${a.id}/${t.id}/index.md`, trackMd(a, t));
    write(`music/${a.id}/${t.id}/oembed.json`, oembedData(a, t)); write(`music/${a.id}/${t.id}/embed/index.html`, embedPage(a, t));
    urls.push(trackUrl(a, t));
  }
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
console.log(`music: ${urls.length} pages, ${redirects.length} platform links, ${want.size} downloads (${DL})`);

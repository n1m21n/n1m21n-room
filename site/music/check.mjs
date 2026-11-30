// Checks every generated music page without running any JavaScript. Exit 1 on failure.
//   node music/check.mjs [dist]     (default: public; pass dist to check a production build)
// Each album / track page: has <h1>, canonical, og:image that exists, description; every track listed
// with a working link; JSON-LD parses and carries the required schema.org fields; ISRC / UPC formats;
// track page has a native <audio> whose file exists; estimates are labelled; no banned words.
// Also: catalogue.json matches the catalogue, sitemap (dist only) lists every page.
import fs from 'node:fs';
import path from 'node:path';

const SITE_DIR = path.resolve(import.meta.dirname, '..'), base = path.join(SITE_DIR, process.argv[2] || 'public');
const PUB = path.join(SITE_DIR, 'public');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const urls = JSON.parse(fs.readFileSync(path.join(base, 'music/urls.json'), 'utf8'));
const exists = u => fs.existsSync(path.join(base, decodeURI(u.replace(/^https:\/\/naman\.infinitedevices\.org/, ''))));
const RULES = JSON.parse(fs.readFileSync(path.join(SITE_DIR, 'tests/brand-rules.json'), 'utf8'));
const CFG = JSON.parse(fs.readFileSync(path.join(SITE_DIR, 'music/config.json'), 'utf8'));
const REDIR = new Map(fs.readFileSync(path.join(base, '_redirects'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(' ')));
const HOSTS = /^https:\/\/(open\.spotify\.com|music\.apple\.com|music\.youtube\.com|[\w-]+\.bandcamp\.com)\//;
const TECH = JSON.parse(fs.readFileSync(path.join(SITE_DIR, 'catalog/tech.json'), 'utf8')).tracks;
const BANNED_TEXT = new RegExp(`(^|\\W)(${RULES.bannedText.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(\\W|$)`);
const pages = new Map();
const BANNED = /\b(cult|renowned|legendary|iconic|essential records|visionary|groundbreaking)\b/i;
const ISRC = /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/, ISO = /^PT(\d+H)?(\d+M)?\d+S$/;
let n = 0, recs = 0;
for (const u of urls) {
  const f = path.join(base, u, 'index.html');
  if (!fs.existsSync(f)) { fails.push(`${u}: missing`); continue; }
  const h = fs.readFileSync(f, 'utf8'); n++;
  const text = h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
  ok(/<h1>[^<]+<\/h1>/.test(h), `${u}: no h1`);
  ok(h.includes(`<link rel="canonical" href="https://naman.infinitedevices.org${u}">`), `${u}: canonical`);
  ok(/<meta name="description" content="[^"]{40,}"/.test(h), `${u}: description`);
  const og = h.match(/property="og:image" content="([^"]+)"/)?.[1];
  ok(og && exists(og), `${u}: og:image ${og}`);
  ok(!BANNED.test(text), `${u}: banned word ${text.match(BANNED)?.[0]}`);
  pages.set(u, h);
  ok(!BANNED_TEXT.test(text), `${u}: placeholder text ${text.match(BANNED_TEXT)?.[2]}`);
  for (const m of h.matchAll(/href="(\/music\/[^"]*)"/g)) {
    const [p] = m[1].split('#');
    if (/\/on\/[\w-]+$/.test(p)) { ok(REDIR.has(p), `${u}: platform link not in _redirects ${p}`); ok(/data-out="\w+"/.test(h), `${u}: platform link without data-out`); continue; }
    ok(urls.includes(p) || exists(p), `${u}: dead link ${m[1]}`);
  }
  // inline styles carry only custom properties (theme / bar widths), never literal colours or fonts
  for (const m of h.matchAll(/ style="([^"]*)"/g)) ok(m[1].split(';').filter(Boolean).every(d => d.trim().startsWith('--')), `${u}: inline style ${m[1].slice(0, 60)}`);
  // analytics tag only when configured, and then on every page
  ok(CFG.ga4_id ? h.includes(`gtag/js?id=${CFG.ga4_id}`) : !h.includes('googletagmanager'), `${u}: GA tag ${CFG.ga4_id ? 'missing' : 'present but not configured'}`);
  // Markdown twin (not for the library / catalogue pages)
  if (u.split('/').filter(Boolean).length >= 2 && u !== '/music/catalogue/') {
    const md = path.join(base, u, 'index.md');
    ok(fs.existsSync(md), `${u}: no index.md`);
    if (fs.existsSync(md)) { const t = fs.readFileSync(md, 'utf8'); ok(t.startsWith('# '), `${u}: md heading`); ok(!BANNED_TEXT.test(t), `${u}: md placeholder ${t.match(BANNED_TEXT)?.[2]}`); ok(h.includes(`href="${u}index.md"`), `${u}: md not linked`); }
  }
  // technical charts: every page with measured tracks has the toggle; charts are labelled images; estimates say so
  if (/<details class="tech"/.test(h)) {
    for (const m of h.matchAll(/<svg class="chart[^"]*"([^>]*)>/g)) ok(/role="img"/.test(m[1]) && /aria-label="[^"]+"/.test(m[1]), `${u}: unlabelled chart`);
    ok(!/<b>-?\d+(\.\d)? <small>BPM<\/small><\/b>(?!<small>estimate)/.test(h), `${u}: tempo tile not marked estimate`);
    ok(/Tempo and key are estimates/.test(h), `${u}: tech note missing`);
  }
  for (const m of h.matchAll(/src="(\/media\/[^"]+)"/g)) ok(exists(m[1]), `${u}: missing file ${m[1]}`);
  // downloads: served from the site itself (Cloudflare Pages: 25 MiB per file); file present, MP3 only, no album zips
  for (const m of h.matchAll(/href="((?:https:\/\/naman\.infinitedevices\.org)?\/dl\/[^"]+)"[^>]*download/g)) {
    const f = path.join(base, decodeURI(m[1].replace(/^https:\/\/naman\.infinitedevices\.org/, '')));
    ok(fs.existsSync(f), `${u}: download missing ${m[1]}`);
    ok(m[1].endsWith('.mp3'), `${u}: download not an MP3 ${m[1]}`);
    if (fs.existsSync(f)) ok(fs.statSync(f).size <= 25 * 2 ** 20, `${u}: download over 25 MiB ${m[1]}`);
  }
  ok(!/\.zip"/.test(h), `${u}: zip link`);
  const lds = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  const depth = u.split('/').filter(Boolean).length;
  if (depth === 2 && u !== '/music/catalogue/') {
    const id = u.split('/')[2];
    if (Object.keys(TECH).some(k => k.startsWith(id + '/'))) ok(h.includes('<details class="tech" id="tech">'), `${u}: no technical details`);
    const a = lds.find(x => x['@type'] === 'MusicAlbum');
    ok(a, `${u}: no MusicAlbum`);
    if (a) {
      for (const k of ['name', 'url', 'image', 'datePublished', 'byArtist', 'numTracks', 'track']) ok(a[k] !== undefined, `${u}: MusicAlbum.${k}`);
      ok(a.track.itemListElement.length === a.numTracks, `${u}: track count`);
      const gt = Object.keys(a).find(k => /^gtin\d+$/.test(k));
      if (gt) ok(/^\d+$/.test(a[gt]) && a[gt].length === +gt.slice(4), `${u}: ${gt} ${a[gt]}`);
      ok((h.match(/class="trk/g) || []).length === a.numTracks, `${u}: track rows`);
      for (const li of a.track.itemListElement) { recs++; ok(ISO.test(li.item.duration), `${u}: duration ${li.item.duration}`); if (li.item.isrcCode) ok(ISRC.test(li.item.isrcCode), `${u}: isrc ${li.item.isrcCode}`); }
    }
  }
  if (depth === 3) {
    const r = lds.find(x => x['@type'] === 'MusicRecording');
    ok(r, `${u}: no MusicRecording`);
    if (r) {
      for (const k of ['name', 'url', 'duration', 'byArtist', 'inAlbum', 'datePublished', 'audio']) ok(r[k] !== undefined, `${u}: MusicRecording.${k}`);
      if (r.isrcCode) { ok(ISRC.test(r.isrcCode), `${u}: isrc ${r.isrcCode}`); ok(text.includes(r.isrcCode), `${u}: ISRC not shown in text`); }
      ok(exists(r.audio[0].contentUrl), `${u}: stream file missing`);
    }
    const src = h.match(/<audio class="native" controls preload="none" src="([^"]+)"/)?.[1];
    ok(src && exists(src), `${u}: native audio`);
    if (/BPM/.test(text)) ok(/BPM\s*\(estimate\)/.test(text), `${u}: BPM not marked estimate`);
    if (/<dt>Key<\/dt>/.test(h)) ok(/<dt>Key<\/dt><dd>[^<]+<small>\(estimate\)<\/small>/.test(h), `${u}: key not marked estimate`);
  }
}
// in-page anchors (#tech etc.) exist on the target page
for (const [u, h] of pages) for (const m of h.matchAll(/href="(\/music\/[^"#]*)#([\w-]+)"/g)) ok(pages.get(m[1])?.includes(`id="${m[2]}"`), `${u}: anchor ${m[1]}#${m[2]}`);
// _redirects: every rule goes to a known platform over https, and every rule is linked from a page
const linked = new Set([...pages.values()].flatMap(h => [...h.matchAll(/href="(\/music\/[^"]*\/on\/[\w-]+)"/g)].map(m => m[1])));
for (const [from, to] of REDIR) { ok(HOSTS.test(to), `_redirects: ${from} -> ${to}`); ok(linked.has(from), `_redirects: ${from} not linked`); }
ok(REDIR.size <= 2000, `_redirects: ${REDIR.size} rules (Cloudflare limit 2000)`);
// llms-full.txt, robots.txt
const full = fs.readFileSync(path.join(base, 'llms-full.txt'), 'utf8');
for (const u of urls.filter(u => u.split('/').length > 4)) ok(full.includes(`https://naman.infinitedevices.org${u})`), `llms-full.txt: missing ${u}`);
ok(!BANNED.test(full) && !BANNED_TEXT.test(full), 'llms-full.txt: banned or placeholder text');
const robots = fs.readFileSync(path.join(base, 'robots.txt'), 'utf8');
ok(/Sitemap: https:\/\/naman\.infinitedevices\.org\/sitemap\.xml/.test(robots) && robots.includes('llms-full.txt') && !/Disallow: \/\s*$/m.test(robots), 'robots.txt');

// ---- token lint for music.css: colour literals only in :root and only brand palette or listed music tokens;
//      fonts only through --head / --mono; font sizes not below the brand minimum
const css = fs.readFileSync(path.join(SITE_DIR, 'music/music.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rootBlock = css.match(/:root\s*{[^}]*}/)?.[0] || '';
const allowed = new Set([...Object.values(RULES.palette), ...Object.keys(RULES.musicTokens).filter(k => !k.startsWith('_'))].map(c => c.toLowerCase()));
const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi;
for (const c of rootBlock.match(COLOUR) || []) ok(allowed.has(c.toLowerCase().replace(/\s/g, '')), `music.css :root: colour ${c} not in palette or musicTokens`);
for (const c of css.replace(rootBlock, '').match(COLOUR) || []) fails.push(`music.css: colour literal ${c} outside :root (use a var)`);
for (const m of css.matchAll(/font(?:-family)?\s*:\s*([^;}]+)/g)) {
  const fams = m[1].match(/'([^']+)'/g) || [];
  for (const f of fams) ok(RULES.allowedFamilies.includes(f.slice(1, -1)), `music.css: font ${f}`);
}
for (const m of css.matchAll(/font(?:-size)?\s*:[^;}]*?(\d+(?:\.\d+)?)px/g)) ok(+m[1] >= RULES.minFontPx, `music.css: font size ${m[1]}px below ${RULES.minFontPx}px`);
// theme contrast (WCAG): album themes and the default tokens
const lum = h => { const v = h.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const con = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const full6 = h => h.length === 4 ? '#' + [...h.slice(1)].map(c => c + c).join('') : h;
const themesAll = { default: { ground: '#F1E9D2', ink: '#0A0618', muted: '#4a4258', accent_text: '#a3135f', accent: '#E0368F', on_accent: '#0A0618' },
  ...JSON.parse(fs.readFileSync(path.join(SITE_DIR, 'catalog/themes.json'), 'utf8')) };
for (const [id, t] of Object.entries(themesAll)) {
  const c = (a, b) => con(full6(t[a]), full6(t[b]));
  ok(c('ink', 'ground') >= 7, `theme ${id}: ink ${c('ink', 'ground').toFixed(1)}:1`);
  ok(c('muted', 'ground') >= 4.5, `theme ${id}: muted ${c('muted', 'ground').toFixed(1)}:1`);
  ok(c('accent_text', 'ground') >= 4.5, `theme ${id}: accent text ${c('accent_text', 'ground').toFixed(1)}:1`);
  ok(c('accent', 'ground') >= 3, `theme ${id}: accent ${c('accent', 'ground').toFixed(1)}:1 (charts, borders)`);
  ok(c('on_accent', 'accent') >= 4.5, `theme ${id}: on-accent ${c('on_accent', 'accent').toFixed(1)}:1`);
}

// catalogue.json against the source files
const cat = JSON.parse(fs.readFileSync(path.join(base, 'music/catalogue.json'), 'utf8'));
const order = JSON.parse(fs.readFileSync(path.join(SITE_DIR, 'catalog/order.json'), 'utf8'));
ok(cat.albums.map(a => a.id).join() === order.join(), 'catalogue.json: album order');
for (const a of cat.albums) {
  const src = JSON.parse(fs.readFileSync(path.join(SITE_DIR, 'catalog/albums', a.id + '.json'), 'utf8'));
  ok(a.tracks.length === src.tracks.length, `catalogue ${a.id}: track count`);
  a.tracks.forEach((t, i) => { ok(t.title === src.tracks[i].title && t.isrc === src.tracks[i].isrc, `catalogue ${a.id} #${t.n}: title/isrc`);
    if (t.bpm) ok(t.bpm.estimate === true, `catalogue ${a.id} #${t.n}: bpm not an estimate`); ok(t.download?.url, `catalogue ${a.id} #${t.n}: no download`); });
}
// sitemap (production build only)
const sm = path.join(base, 'sitemap.xml');
if (process.argv[2] === 'dist') { const s = fs.readFileSync(sm, 'utf8'); for (const u of urls) ok(s.includes(`<loc>https://naman.infinitedevices.org${u}</loc>`), `sitemap: ${u}`); }
// llms.txt and the home page must not keep the old wording
for (const f of ['llms.txt']) ok(!BANNED.test(fs.readFileSync(path.join(base, f), 'utf8')), `${f}: banned word`);
console.log(`${n} pages, ${recs} recordings in album JSON-LD, ${fails.length} failures`);
for (const f of fails.slice(0, 40)) console.log(' -', f);
process.exit(fails.length ? 1 : 0);

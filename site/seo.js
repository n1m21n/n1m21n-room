// SEO + AI agents: the room is a canvas, so crawlers and agents get the same content as plain text.
// Built from public/data so it never drifts: JSON-LD + a screen-reader "about" block in index.html,
// and robots.txt, sitemap.xml, llms.txt in dist.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const SITE = 'https://naman.infinitedevices.org';
// the same artist elsewhere (Wikidata, MusicBrainz): shared with music/build.mjs
export const IDENTITY = ['https://www.wikidata.org/wiki/Q142066671', 'https://musicbrainz.org/artist/bd116d5a-3a55-49e5-9bce-86ac7e3452f0'];
const BIO = 'Naman (n1m21n) is an electronic music producer, visual artist and creative technologist based in Delhi NCR, and the creator of the Infinite audiovisual workstation. His full catalogue, with a page, stream and download for every track, is at ' + SITE + '/music/.';
const read = f => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'public/data', f), 'utf8'));
const tracks = a => `${a.tracks.length} track${a.tracks.length > 1 ? 's' : ''}`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function data() {
  const music = read('music.json'), links = read('links.json'), films = read('films.json').films, art = read('art.json');
  const albums = music.albums.filter(a => a.kind === 'album');
  const artworks = art.halls.reduce((n, h) => n + h.works.length, 0);
  return { music, links, films, albums, artworks };
}

function jsonld({ links, albums }) {
  const sameAs = [...links.socials.map(s => s.url), ...IDENTITY];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE}/#site`,
        url: `${SITE}/`,
        name: 'n1m21n',
        inLanguage: 'en',
        description: 'Interactive 3D spatial room, music discography, and generative art archive of Naman (n1m21n).',
        author: { '@id': `${SITE}/#naman` }
      },
      {
        '@type': 'Person',
        '@id': `${SITE}/#naman`,
        name: 'Naman',
        alternateName: 'n1m21n',
        url: `${SITE}/`,
        image: `${SITE}/media/covers/naraka-1000.webp`,
        description: BIO,
        jobTitle: ['Electronic Musician', 'Visual Artist', 'Creative Technologist', 'Audio Software Engineer'],
        knowsAbout: [
          'Electronic Music Production',
          'Intelligent Dance Music (IDM)',
          'Braindance',
          'Modular Synthesis',
          'Audio DSP',
          'Sound Design',
          'Field Language',
          'Creative Coding',
          'Three.js',
          'WebGL',
          'GLSL Shaders',
          'Digital Audio Workstations'
        ],
        hasOccupation: [
          { '@type': 'Occupation', name: 'Electronic Musician & Producer' },
          { '@type': 'Occupation', name: 'Visual Artist' },
          { '@type': 'Occupation', name: 'Creative Technologist' }
        ],
        homeLocation: { '@type': 'Place', name: 'Delhi NCR, India' },
        alumniOf: [
          { '@type': 'CollegeOrUniversity', name: 'Hansraj College, University of Delhi' },
          { '@type': 'CollegeOrUniversity', name: 'IIM Ranchi' }
        ],
        founder: { '@type': 'Organization', name: 'Infinite Devices', url: 'https://infinitedevices.org' },
        sameAs
      },
      {
        '@type': 'MusicGroup',
        '@id': `${SITE}/#music`,
        name: 'Naman',
        alternateName: 'n1m21n',
        genre: [...new Set(albums.map(a => a.genre).filter(Boolean))],
        url: `${SITE}/music/`,
        member: { '@id': `${SITE}/#naman` },
        sameAs: [...links.socials.filter(s => ['spotify', 'apple_music', 'youtube_music', 'youtube', 'bandcamp'].includes(s.id)).map(s => s.url), ...IDENTITY],
        album: albums.map(a => ({
          '@type': 'MusicAlbum',
          name: a.title,
          byArtist: { '@id': `${SITE}/#naman` },
          datePublished: a.released,
          numTracks: a.tracks.length,
          ...(a.genre ? { genre: a.genre } : {}),
          image: `${SITE}/${a.cover['1000']}`,
          url: `${SITE}/music/${a.id}/`,
          sameAs: Object.values(a.links),
          track: a.tracks.map(t => ({
            '@type': 'MusicRecording',
            name: t.title,
            duration: `PT${Math.round(t.dur)}S`,
            url: `${SITE}/music/${a.id}/${t.id}/`
          }))
        }))
      },
    ],
  };
}

function about({ links, albums, films, artworks }) {
  const li = (href, text) => `<li><a href="${esc(href)}">${esc(text)}</a></li>`;
  return `<main class="sr" id="about">
<h2>Naman (n1m21n): electronic music producer and visual artist</h2>
<p>${esc(BIO)}</p>
<p>This site is an interactive 3D room: walk around, play his records on the turntable, read his books, watch films on the tv and visit a gallery of ${artworks} artworks. He plays piano, guitar, alto sax, flute and a drum machine, each a new piece composed live in the browser and voiced by Infinite's synth nodes, and a nature room projects a forest, ocean, rain, aurora, desert or meadow on every wall with its own soundscape.</p>
<h3>Discography (${albums.length} albums)</h3>
<ul>${albums.map(a => li(`/music/${a.id}/`, `${a.title} (${a.released.slice(0, 4)}, ${tracks(a)})`)).join('')}</ul>
<p><a href="/music/">Every release and track</a></p>
<p><a href="/bio/">Bio of Naman (n1m21n)</a></p>
<h3>Streaming Platforms</h3>
<ul>${links.socials.filter(s => ['spotify', 'apple_music', 'youtube_music', 'bandcamp'].includes(s.id)).map(s => li(s.url, s.label)).join('')}</ul>
<h3>Software & Tools</h3>
<ul>${links.software.map(s => li(s.url, `${s.label}: ${s.tagline}`)).join('')}</ul>
<h3>Elsewhere</h3>
<ul>${links.socials.map(s => li(s.url, s.label)).join('')}</ul>
<p>${films.length} favourite films play on the tv in the room. A plain-text guide for AI agents is available at <a href="/llms.txt">/llms.txt</a>.</p>
</main>`;
}

function llms({ links, albums, films, artworks, music }) {
  const line = (t, u, d) => `- [${t}](${u})${d ? `: ${d}` : ''}`;
  return `# Naman (n1m21n)

> ${BIO}

## Music
Every release and track: ${SITE}/music/ (catalogue: ${SITE}/music/catalogue.json)
${music.albums.map(a => line(`${a.title} (${a.released})`, `${SITE}/music/${a.id}/`, tracks(a))).join('\n')}

## Software & Hardware Engineering
${links.software.map(s => line(s.label, s.url, `${s.tagline}; source ${s.source}`)).join('\n')}
- Every synthesizer, Field kernel, and sound processor in the Infinite DAW was built by Naman to achieve the precise textures, microtonal tuning, and raw sub-bass heard across his discography.

## Streaming & Social Links
${links.socials.map(s => line(s.label, s.url)).join('\n')}

## Timeline
${links.timeline.map(t => `- ${t.from}${t.to ? `–${t.to}` : ''}: ${t.label}`).join('\n')}

## Machine-Readable Data
${line('music.json', `${SITE}/data/music.json`, 'albums, tracks, release dates, streaming links')}
${line('art.json', `${SITE}/data/art.json`, 'the gallery, hall by hall')}
${line('films.json', `${SITE}/data/films.json`, `${films.length} films on the tv`)}
${line('books.json', `${SITE}/data/books.json`, 'the bookshelf')}
${line('links.json', `${SITE}/data/links.json`, 'socials, software, timeline')}
`;
}

// every music page, written by music/build.mjs
const musicUrls = () => { const f = path.resolve(import.meta.dirname, 'public/music/urls.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; };

const robots = `# Everyone is welcome, search engines and AI agents included.
User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Applebot
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: CCBot
Allow: /

User-agent: Amazonbot
Allow: /

User-agent: Meta-ExternalAgent
Allow: /

User-agent: cohere-ai
Allow: /

User-agent: DuckAssistBot
Allow: /

User-agent: MistralAI-User
Allow: /

User-agent: YouBot
Allow: /

Sitemap: ${SITE}/sitemap.xml
# Plain-text guide for language models: ${SITE}/llms.txt
# Full music catalogue for language models: ${SITE}/llms-full.txt
`;

// last-modified date of a page = the newest change to the files its content comes from
const git = (...args) => execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
const changed = new Map();
const changedOn = f => {
  if (!changed.has(f)) changed.set(f, git('status', '--porcelain', '--', f) ? new Date().toISOString().slice(0, 10) : git('log', '-1', '--format=%cs', '--', f));
  return changed.get(f);
};
const sources = u => {
  if (u === '/') return ['index.html', 'public/data'];
  if (u === '/about/') return ['public/about/index.html'];
  if (u === '/bio/') return ['catalog/bio.txt'];
  const [, id] = u.split('/').filter(Boolean);
  if (u === '/music/') return ['catalog/albums', 'catalog/order.json'];
  if (id === 'catalogue') return ['music/build.mjs'];
  return [`catalog/albums/${id}.json`];
};
const lastmod = u => sources(u).map(changedOn).filter(Boolean).sort().at(-1);

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE}/</loc>
    <lastmod>${lastmod('/')}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${SITE}/about/</loc>
    <lastmod>${lastmod('/about/')}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
${musicUrls().map(u => `  <url>
    <loc>${SITE}${u}</loc>
    <lastmod>${lastmod(u)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${u === '/music/' ? '0.9' : u.split('/').length > 4 ? '0.5' : '0.7'}</priority>
  </url>`).join('\n')}
</urlset>
`;

export const ROBOTS = robots;
export function seo() {
  return {
    name: 'seo',
    transformIndexHtml(html) {
      const d = data();
      return html
        .replace('<!--seo:jsonld-->', `<script type="application/ld+json">${JSON.stringify(jsonld(d)).replace(/</g, '\\u003c')}</script>`)
        .replace('<!--seo:about-->', about(d));
    },
    generateBundle() {
      const d = data();
      // llms.txt: public/llms.txt is the hand-kept guide and wins; the generated one is only a fallback when it is missing
      const own = fs.existsSync(path.resolve(import.meta.dirname, 'public/llms.txt'));
      for (const [fileName, source] of [['robots.txt', robots], ['sitemap.xml', sitemap()], ...(own ? [] : [['llms.txt', llms(d)]])])
        this.emitFile({ type: 'asset', fileName, source });
    },
  };
}

// Tell IndexNow search engines (Bing and others) which pages exist. Run after a deploy: npm run indexnow
import fs from 'node:fs';
import { SITE } from './seo.js';

const KEY = '6eca042519a8895be776880afa177ef5';   // public by design: public/<key>.txt proves we own the host
const urlList = [...fs.readFileSync(new URL('dist/sitemap.xml', import.meta.url), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
if (!urlList.length) throw new Error('no URLs in dist/sitemap.xml: build first');
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${urlList.length} URLs, HTTP ${res.status}`);
if (!res.ok) { console.error(await res.text()); process.exit(1); }

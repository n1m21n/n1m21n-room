// dev only: POST /__still?name=x (body = PNG data URL) writes build-cache/review/stills/x.png, for pose review sheets
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { seo } from './seo.js';
import { srcStamp } from './tools/settle.mjs';

const OUT = path.resolve(import.meta.dirname, '../build-cache/review/stills');
export default defineConfig({
  define: { __SETTLED_STAMP__: JSON.stringify(srcStamp()) },   // the sources the settled town was worked out from (tools/settle.mjs)
  // three.js in its own chunk: it changes far less often than the room, so a visitor's cached copy survives our deploys
  build: { target: 'es2022', minify: process.env.MAPS ? false : 'esbuild', chunkSizeWarningLimit: 700, rollupOptions: { input: { main: path.resolve(import.meta.dirname, 'index.html'), world: path.resolve(import.meta.dirname, 'world.html') }, output: { entryFileNames: 'assets/[name]-[hash]-r2.js', manualChunks: id => (id.includes('node_modules/three/') ? 'three' : undefined) } } },
  plugins: [seo(), {
    name: 'stills',
    configureServer(server) {
      // dev only: the short platform links in public/_redirects (Cloudflare Pages does this in production)
      server.middlewares.use('/music', (req, res, next) => {
        if (!/\/on\/[\w-]+\/?$/.test(req.url.split('?')[0])) return next();
        const f = path.resolve(import.meta.dirname, 'public/_redirects');
        const rule = fs.existsSync(f) && fs.readFileSync(f, 'utf8').split('\n').map(l => l.split(' ')).find(r => r[0] === '/music' + req.url.split('?')[0]);
        if (!rule) return next();
        res.statusCode = 302; res.setHeader('Location', rule[1]); res.end();
      });
      server.middlewares.use('/music', (req, res, next) => {
        const u = decodeURIComponent(req.url.split('?')[0]);
        const f = path.resolve(import.meta.dirname, 'public/music', '.' + u);
        if (!u.endsWith('.md') || !f.startsWith(path.resolve(import.meta.dirname, 'public/music')) || !fs.existsSync(f)) return next();
        res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
        fs.createReadStream(f).pipe(res);
      });
      // static music pages: serve public/music/<...>/index.html for directory URLs
      server.middlewares.use('/music', (req, res, next) => {
        const u = decodeURIComponent(req.url.split('?')[0]);
        const f = path.resolve(import.meta.dirname, 'public/music', '.' + u, 'index.html');
        if (!u.endsWith('/') || !fs.existsSync(f)) return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        fs.createReadStream(f).pipe(res);
      });
      server.middlewares.use('/__still', (req, res) => {
        let body = '';
        req.on('data', c => { body += c; });
        req.on('end', () => {
          const name = new URL(req.url, 'http://x').searchParams.get('name').replace(/[^\w-]/g, '');
          fs.mkdirSync(OUT, { recursive: true });
          fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(body.split(',')[1], 'base64'));
          res.end('ok');
        });
      });
    },
  }],
});

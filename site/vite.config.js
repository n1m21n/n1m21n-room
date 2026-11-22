// dev only: POST /__still?name=x (body = PNG data URL) writes build-cache/review/stills/x.png, for pose review sheets
import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { seo } from './seo.js';

const OUT = path.resolve(import.meta.dirname, '../build-cache/review/stills');
export default defineConfig({
  // three.js in its own chunk: it changes far less often than the room, so a visitor's cached copy survives our deploys
  build: { target: 'es2022', chunkSizeWarningLimit: 700, rollupOptions: { output: { manualChunks: id => (id.includes('node_modules/three/') ? 'three' : undefined) } } },
  plugins: [seo(), {
    name: 'stills',
    configureServer(server) {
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

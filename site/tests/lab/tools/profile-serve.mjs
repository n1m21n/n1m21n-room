// Dev server for profiling a frame in a browser that has the JS Self-Profiling API (needs the Document-Policy header).
import { createServer } from 'vite';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../../..');
const s = await createServer({ root, server: { port: 5193, strictPort: true, host: '127.0.0.1', hmr: false, watch: null, headers: { 'Document-Policy': 'js-profiling' } } });
await s.listen(); console.log('profiling server on http://127.0.0.1:5193');

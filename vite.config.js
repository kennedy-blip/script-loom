import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { serve } from './api/sync.js';
import { offlineStudio } from './scripts/offline.js';
import { scan } from './scripts/guard.js';

const host = { host: '0.0.0.0', allowedHosts: ['.e2b.app'] };
function parity(server) {
  const packets = new Map();
  server.middlewares.use('/api/sync',(req,res)=>serve(req,res,packets));
  server.middlewares.use('/api/parity', (_, res) => {
    execFile(process.env.PYTHON || 'python3', ['-m', 'python_script.parity'], { timeout: 5000 }, (error, stdout) => {
      res.setHeader('Content-Type', 'application/json');
      res.statusCode = error ? 503 : 200;
      res.end(error ? '{}' : stdout);
    });
  });
}
export default defineConfig({
  plugins: [svelte(), offlineStudio(), {
    name: 'source-audit',
    configurePreviewServer: parity,
    configureServer(server) {
      parity(server);
      server.middlewares.use('/source-audit.json', (_, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(scan()));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'source-audit.json', source: JSON.stringify(scan()) });
    }
  }],
  resolve: { alias: { $lib: fileURLToPath(new URL('./src/lib', import.meta.url)) } },
  optimizeDeps: { include: ['@bjorn3/browser_wasi_shim','@lucide/svelte/icons/copy','@lucide/svelte/icons/scan-line','jsqr','qrcode-generator'] },
  server: host,
  preview: host,
  build: { target: 'es2022' },
  worker: { format: 'es' }
});

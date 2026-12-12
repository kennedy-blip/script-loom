import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { serve } from './api/sync.js';
import { offlineStudio } from './scripts/offline.js';
import { scan } from './scripts/guard.js';

const host = { host: '0.0.0.0', allowedHosts: ['.e2b.app'] };
// Mirror the hosted routes in dev and production previews. User data is
// passed only over stdin; never put a portable project on the command line.
function endpoints(server) {
  const packets = new Map();
  server.middlewares.use('/api/sync',(req,res)=>serve(req,res,packets));
  const python=(module,input,res)=>{
    const options={timeout:5000,maxBuffer:16_000_100};
    const child=execFile(process.env.PYTHON||'python3',['-m',module],options,(err,output)=>{
      res.writeHead(!err?200:err.code===2?400:503,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(!err?output:err.code===2?'{}':'{"error":"Python unavailable"}');
    });
    child.stdin.on('error',()=>{}); // Child startup failure is handled above.
    child.stdin.end(input);
  };
  server.middlewares.use('/api/parity',(req,res)=>{
    if (req.method!=='GET') return res.writeHead(405).end();
    python('python_script.parity','',res);
  });
  server.middlewares.use('/api/share',async(req,res)=>{
    if (req.method!=='POST') return res.writeHead(405).end();
    const chunks=[];
    let length=0;
    try {
      for await (const chunk of req) {
        length+=chunk.length;
        if (length>4_000_000) return res.writeHead(413).end();
        chunks.push(chunk);
      }
    } catch {return res.writeHead(400).end();}
    python('python_script.share',Buffer.concat(chunks),res);
  });
}
export default defineConfig({
  plugins: [svelte(), offlineStudio(), {
    name: 'source-audit',
    configurePreviewServer: endpoints,
    configureServer(server) {
      endpoints(server);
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

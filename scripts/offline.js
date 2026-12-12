import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { apkStream, apkMime, bootstrapName } from '../src/lib/apk/archive.js';
import components from '../src/assets/bootstrap.json' with {type:'json'};

export function offlineStudio() {
  const notices=['@fontsource/courier-prime/LICENSE','@fontsource-variable/inter/LICENSE','@lucide/svelte/LICENSE',
    '@capacitor/core/LICENSE','@capacitor/android/LICENSE','svelte/LICENSE.md','jsqr/LICENSE']
    .map(path=>`${path}\n\n${readFileSync('node_modules/'+path,'utf8')}`).join('\n\n');
  const apk=Buffer.concat([...apkStream(components)]);
  if(createHash('sha256').update(apk).digest('hex')!==components.sha256) throw new Error('Bootstrap digest mismatch.');
  const endpoint=(server)=>server.middlewares.use('/'+bootstrapName,(_,res)=>{
    res.writeHead(200,{'Content-Type':apkMime,'Content-Length':apk.length,'Content-Disposition':`attachment; filename="${bootstrapName}"`});
    res.end(apk);
  });
  return {
    name:'offline-studio',
    configureServer:server=>{endpoint(server);},
    configurePreviewServer:server=>{endpoint(server);},
    generateBundle(){
      this.emitFile({type:'asset',fileName:bootstrapName,source:apk});
      this.emitFile({type:'asset',fileName:'licenses/packages.txt',source:notices});
    },
    writeBundle({dir}) {
      const entries=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
        .map(f=>join(f.parentPath,f.name).slice(dir.length).replaceAll('\\','/'))
        .filter(p=>p!=='/sw.js' && p!=='/scriptloom.apk' && !p.endsWith('.map')).sort();
      const digest=createHash('sha256');
      for(const path of entries) digest.update(path).update(readFileSync(join(dir,path)));
      const sw=readFileSync('src/service-worker.js','utf8');
      writeFileSync(join(dir,'sw.js'), `const version='${digest.digest('hex').slice(0,20)}';\nconst assets=${JSON.stringify(entries)};\n${sw}`);
    }
  };
}

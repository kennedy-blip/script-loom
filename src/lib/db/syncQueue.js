import { mergeScripts } from './crdt.js';
import { setting, setSetting, load, save } from './vault.js';

// A link is an unguessable, end-to-end encryption key. Only its SHA-256
// address and ciphertext leave the browser. Unlinked projects stay local.
const encode=bytes=>{
  const parts=[];
  for(let i=0;i<bytes.length;i+=24576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
  return parts.join('').replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
};
const decode=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const keyOf=code=>crypto.subtle.importKey('raw',decode(code),'AES-GCM',false,['encrypt','decrypt']);
const address=async code=>encode(new Uint8Array(await crypto.subtle.digest('SHA-256',decode(code))));
export async function seal(doc, code) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=new TextEncoder().encode(JSON.stringify(doc));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyOf(code),bytes);
  return encode(iv)+encode(new Uint8Array(cipher));
}
export async function unseal(text, code) {
  const iv=decode(text.slice(0,16));
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv},await keyOf(code),decode(text.slice(16)));
  const doc=JSON.parse(new TextDecoder().decode(bytes));
  if (!/^[a-f0-9-]{36}$/.test(doc.id)||typeof doc.raw!=='string'||!Array.isArray(doc.scenes)) throw new Error('Invalid project');
  return doc;
}
export const backoff=attempts=>Math.min(300000,1000*2**Math.min(attempts,9));

async function remote(code, version, data) {
  const response=await fetch('/api/sync',{
    method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(15000),
    body:JSON.stringify({key:await address(code),version,data})
  });
  if (response.status===409) throw new Error('Newer edits on another device');
  if (response.status===413) throw new Error('Project too large to sync. Export a copy.');
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Sync service unavailable. Changes stay on this device.');
  return response.json();
}
export class SyncQueue {
  #links={};
  #jobs=new Map();
  #running=false;
  #project;
  #timer;
  #status;
  constructor(project,status) { this.#project=project;this.#status=status; }
  async start() {
    const state=await setting('deviceSync');
    this.#links=state?.links || {};
    for(const entry of state?.jobs || []) this.#jobs.set(entry.id,entry);
    this.#project.onSave((id,deleted)=>deleted?this.disconnect(id):this.enqueue(id));
    this.#status([...this.#jobs.values()],this.#links);
    this.#timer=setInterval(this.flush,1500);
    window.addEventListener('online',this.flush);
    this.flush();
  }
  stop() { clearInterval(this.#timer);window.removeEventListener('online',this.flush); }
  #persist() {
    const jobs=[...this.#jobs.values()];
    this.#status(jobs,{...this.#links});
    return setSetting('deviceSync',{ jobs,links:this.#links });
  }
  enqueue(id) {
    if (!this.#links[id]) return;
    this.#jobs.set(id,{id,attempts:0,next:Date.now()+650});
    this.#persist().catch(()=>{});
  }
  disconnect(id) {
    delete this.#links[id];this.#jobs.delete(id);
    return this.#persist();
  }
  async connect() {
    const code=encode(crypto.getRandomValues(new Uint8Array(32)));
    const data=this.#project.snapshot();
    const result=await remote(code,0,await seal(data,code));
    this.#links[data.id]={code,version:result.version,temporary:result.temporary,check:0};
    await this.#persist();
    return code;
  }
  async join(code) {
    if (!/^[\w-]{43}$/.test(code)) throw new Error('Check the device code.');
    const result=await remote(code,0);
    if (!result.data) throw new Error('No project found for this code.');
    const doc=await unseal(result.data,code);
    const local=await load(doc.id);
    this.#links[doc.id]={code,version:result.version,temporary:result.temporary,check:0};
    this.#project.activate(local?mergeScripts(local,doc):doc);
    await this.#persist();
  }
  flush=async()=>{
    if (this.#running||!navigator.onLine||document.hidden) return;
    this.#running=true;
    try {
      for(const [id,link] of Object.entries(this.#links)) {
        const job=this.#jobs.get(id);
        if ((job?.next??link.check)>Date.now()) continue;
        link.check=Date.now()+15000;
        try {
          const head=await remote(link.code,link.version);
          if (this.#links[id]!==link || this.#jobs.get(id)!==job) continue;
          const local=await load(id);
          if (!local) { await this.disconnect(id);continue; }
          const merged=head.data?mergeScripts(local,await unseal(head.data,link.code)):local;
          if (this.#jobs.get(id)!==job || this.#links[id]!==link) continue;
          if (head.data) {
            const {scenes,characters,revisions,...record}=merged;
            await save(record,{scenes,characters,revisions,removed:{scenes:merged.deleted.map(s=>s.id),
              characters:local.characters.filter(c=>!characters.some(m=>m.id===c.id)).map(c=>c.id)}});
            if(this.#jobs.get(id)!==job) continue;
            if(id===this.#project.id) this.#project.receive(merged);
          }
          link.version=head.version;
          if (job) {
            const result=await remote(link.code,head.version,await seal(merged,link.code));
            link.version=result.version;
            if (job===this.#jobs.get(id)) this.#jobs.delete(id);
          }
          if (job||head.data) await this.#persist();
        } catch {
          if (job && job===this.#jobs.get(id)) {
            const attempts=job.attempts+1;
            this.#jobs.set(id,{id,attempts,next:Date.now()+backoff(attempts)});
            await this.#persist().catch(()=>{});
          }
        }
      }
    } finally { this.#running=false; }
  };
}

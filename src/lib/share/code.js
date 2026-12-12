import { base64url, bytesFromURL, sha256 } from '../codec.js';
import { colors } from '../editor/revisions.js';
import { beats } from '../engines/beatStructure.js';

export const prefix='SCRIPT-LOOM://v1:';
export const codeLimit=3_999_900;
const expandedLimit=16_000_000;
const textEncoder=new TextEncoder();
const fields=['title','author','source','contact','copyright'];
const metadata=doc=>Object.fromEntries(fields.map(k=>[k,typeof doc[k]==='string'?doc[k]:'']));
const allowedColor=c=>Object.hasOwn(colors,c)?c:'White';
const text=t=>typeof t==='string'?t:'';
const ratio=(n,min,max,fallback)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
const role=({name,voice,spatialVoice,pitch,rate,pan})=>({
  name:text(name),voice:text(voice),spatialVoice:text(spatialVoice),
  pitch:ratio(pitch,.55,1.75,1),rate:ratio(rate,.55,1.8,1),pan:ratio(pan,-1,1,0)
});
function packet(doc) {
  // Scene offsets, current pagination and line counts are derived. Keep
  // frozen pages in snapshots, but never device IDs, clocks or sync keys.
  return {...metadata(doc),includeTitle:!!doc.includeTitle,raw:doc.raw,color:doc.color,
    scenes:doc.scenes.map(({beat,synopsis})=>({beat,synopsis})),
    characters:doc.characters.map(role),
    revisions:doc.revisions.map(({color,timestamp,author,raw,pages})=>({color,timestamp,author,raw,pages}))};
}
export async function shareCode(doc) {
  const bytes=textEncoder.encode(JSON.stringify(packet(doc)));
  const tooBig=new Error('This history is too large for a share code. Export the screenplay as Fountain instead.');
  if (bytes.length>expandedLimit) throw tooBig;
  const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  const code=prefix+base64url(new Uint8Array(await new Response(stream).arrayBuffer()));
  if (code.length>codeLimit) throw tooBig;
  return code;
}
async function inflate(data) {
  const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let size=0;
  const chunks=[];
  for (;;) {
    const {value,done}=await reader.read();
    if (done) break;
    size+=value.length;
    if (size>expandedLimit) { await reader.cancel();throw new Error('Too large'); }
    chunks.push(value);
  }
  return JSON.parse(await new Blob(chunks).text());
}
export async function readCode(value) {
  const code=value.trim().replace(/\s+/g,'');
  if (code.length>codeLimit || !code.startsWith(prefix)) throw new Error('Paste a complete SCRIPT-LOOM://v1: code.');
  try {
    const encoded=code.slice(prefix.length);
    if (!/^[-_A-Za-z0-9]+$/.test(encoded)) throw new Error();
    const doc=await inflate(bytesFromURL(encoded));
    if (typeof doc.raw!=='string' || !Array.isArray(doc.scenes) || !Array.isArray(doc.characters) || !Array.isArray(doc.revisions)) throw new Error();
    const id=crypto.randomUUID();
    const fresh=()=>({id:crypto.randomUUID(),scriptId:id});
    const scenes=doc.scenes.map(({beat,synopsis},order)=>({ ...fresh(),order,
      beat:beats.some(b=>b.name===beat)?beat:'',synopsis:text(synopsis) }));
    const characters=doc.characters.map(c=>({...fresh(),...role(c)}));
    const revisions=doc.revisions.map(r=>{
      if (typeof r.raw!=='string' || !Array.isArray(r.pages) || !Number.isFinite(new Date(r.timestamp).getTime())) throw new Error();
      return {...fresh(),color:allowedColor(r.color),author:text(r.author),timestamp:+new Date(r.timestamp),raw:r.raw,pages:r.pages};
    });
    return { ...metadata(doc), id, raw:doc.raw, color:allowedColor(doc.color),includeTitle:!!doc.includeTitle,
      scenes,characters,revisions };
  } catch { throw new Error('Invalid or incomplete ScriptLoom code. Check the original and try again.'); }
}

// Phone cameras struggle to resolve the QR format's 2,953-byte maximum.
// Use a series of short, independently scannable frames for long projects.
const chunkSize=1000;
const fingerprint=async code=>(await sha256(textEncoder.encode(code))).slice(0,16);
export async function qrFrames(code) {
  if (code.length<=chunkSize) return [code];
  const id=await fingerprint(code);
  const total=Math.ceil(code.length/chunkSize);
  return Array.from({length:total},(_,i)=>`SL1:${id}:${i+1}:${total}:${code.slice(i*chunkSize,(i+1)*chunkSize)}`);
}
export class ScanBatch {
  parts=new Map();
  total=0;
  id='';
  async accept(frame) {
    if (frame.startsWith(prefix)) return frame;
    const match=/^SL1:([0-9a-f]{16}):(\d{1,4}):(\d{1,4}):([a-zA-Z0-9_:/-]{1,1000})$/.exec(frame);
    if (!match) return;
    const [,id,index,count,piece]=match;
    if (Number(count)>Math.ceil(codeLimit/chunkSize) || +index<1 || +index>+count) return;
    if (this.id && (this.id!==id || this.total!==+count)) throw new Error('These codes belong to different drafts. Restart the scan.');
    this.total=+count;this.id=id;
    this.parts.set(+index,piece);
    if (this.parts.size!==this.total) return;
    const code=Array.from({length:this.total},(_,i)=>this.parts.get(i+1)).join('');
    if (await fingerprint(code)!==id) throw new Error('Incomplete sequence. Restart the scan.');
    return code;
  }
}

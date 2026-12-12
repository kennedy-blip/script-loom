import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { shareCode, readCode, qrFrames, ScanBatch } from '../src/lib/share/code.js';
import { bootstrap } from '../src/lib/apk/archive.js';
import { sha256 } from '../src/lib/codec.js';
import { nativeBuild,releaseURL } from '../src/lib/apk/release.js';
import { analyze } from '../src/lib/editor/analyze.js';
import parts from '../src/assets/bootstrap.json' with {type:'json'};

const raw='INT. CAFÉ - NIGHT\n\nÉLISE\nLet’s go! [[a note]]';
const doc={id:crypto.randomUUID(),raw,title:'Un café ☕',includeTitle:true,author:'Writer',contact:'House\n2',color:'Pink',
  scenes:[{beat:'Midpoint',synopsis:'The turn.'}],characters:[{name:'ÉLISE',pan:-.37,pitch:1.2,rate:.8,voice:'fr-1',spatialVoice:'slt'}],
  revisions:[{raw,author:'A',color:'Pink',pages:analyze(raw).pages,timestamp:Date.now()}],private:'never shared'};

test('Portable code includes authored metadata, tags, frozen pages and cast, not local IDs or keys',async()=>{
  const code=await shareCode(doc);
  assert.match(code,/^SCRIPT-LOOM:\/\/v1:[\w-]+$/);
  const packet=JSON.parse(execFileSync(process.env.PYTHON||'python3',['-m','python_script.share'],{input:JSON.stringify({code})}));
  for (const broken of [code.slice(0,-5),code+'X123',code+'!',null]) {
    const result=spawnSync(process.env.PYTHON||'python3',['-m','python_script.share'],{input:JSON.stringify({code:broken})});
    assert.equal(result.status,2);assert.equal(result.stdout.length,0);
  }
  assert.equal(packet.raw,raw);assert.equal(packet.private,undefined);assert.equal(packet.id,undefined);
  const copy=await readCode(code);
  assert.notEqual(copy.id,doc.id);assert.equal(copy.scenes[0].scriptId,copy.id);
  assert.equal(copy.scenes[0].beat,'Midpoint');assert.equal(copy.characters[0].pan,-.37);
  assert.equal(copy.characters[0].voice,'fr-1');assert.equal(copy.characters[0].spatialVoice,'slt');
  assert.deepEqual(copy.revisions[0].pages,doc.revisions[0].pages);
  assert.equal(copy.title,doc.title);assert.equal(copy.color,'Pink');assert.equal(copy.raw,doc.raw);
  await assert.rejects(readCode('Bad data'));await assert.rejects(readCode(code.slice(0,-15)));
});

test('A QR sequence works out of order, ignores duplicates and rejects mixed projects',async()=>{
  const code='SCRIPT-LOOM://v1:'+'Z'.repeat(2031);
  const [a,b,c]=await qrFrames(code);
  const batch=new ScanBatch();
  assert.equal(await batch.accept(b),undefined);
  assert.equal(await batch.accept(b),undefined);
  assert.equal(await batch.accept(a),undefined);
  await assert.rejects(batch.accept((await qrFrames(code+'x'))[2]));
  assert.equal(await batch.accept(c),code);
});

test('Bootstrap generator reproduces the APK v2 signing block and exact signed bytes',async()=>{
  const blob=bootstrap(parts), bytes=Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.readUInt32LE(),0x04034b50);
  const central=bytes.readUInt32LE(bytes.length-6);
  assert.equal(bytes.subarray(central-16,central).toString(),'APK Sig Block 42');
  assert.equal(bytes.readUInt32LE(central),0x02014b50);
  assert.equal(await sha256(bytes),parts.sha256);
});

test('Only trust the exact versioned release asset with a SHA-256 digest',async t=>{
  const asset={name:'scriptloom.apk',state:'uploaded',browser_download_url:releaseURL,size:123,digest:'sha256:'+'a'.repeat(64)};
  t.mock.method(globalThis,'fetch',async()=>Response.json({assets:[asset],prerelease:true}));
  assert.deepEqual(await nativeBuild(),{size:123,sha256:'a'.repeat(64),prerelease:true});
  asset.browser_download_url='https://example.org/not-the-app';assert.equal(await nativeBuild(),null);
});

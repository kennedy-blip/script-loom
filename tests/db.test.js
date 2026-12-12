import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock,compare,mergeScripts } from '../src/lib/db/crdt.js';
import { seal,unseal,backoff } from '../src/lib/db/syncQueue.js';

test('HLC is monotonic after clock drift and concurrent blocks converge',()=>{
  let now=100;
  const ca=clock('a',()=>now), cb=clock('b',()=>now);
  const early=ca();now=20;const late=ca();assert.ok(compare(late,early)>0);
  const heard=cb(late);assert.ok(compare(heard,late)>0);
  const base={id:'script',prefix:'',deleted:[],revisions:[],scenes:[{id:'1',order:0,chunk:'a\n',clock:early},{id:'2',order:1,chunk:'b',clock:early}]};
  const a=structuredClone(base),b=structuredClone(base);
  a.clock=ca();b.clock=cb();a.scenes[0].chunk='A\n';a.scenes[0].clock=ca();b.scenes[1].chunk='B';b.scenes[1].clock=cb();
  const merged=mergeScripts(a,b);
  assert.equal(merged.raw,'A\nB');assert.deepEqual(merged,mergeScripts(b,a));assert.deepEqual(merged,mergeScripts(merged,b));
  const removed={...a,scenes:[a.scenes[0]],deleted:[{id:'2',clock:ca(b.scenes[1].clock),deleted:true}]};
  assert.equal(mergeScripts(b,removed).scenes.length,1);
});

test('Device packets fail closed on tampering, retries cap at five minutes',async()=>{
  const k=btoa('z'.repeat(32));
  const data={id:crypto.randomUUID(),scenes:[],raw:'Private screenplay'};
  const packet=await seal(data,k);
  assert.ok(!packet.includes(data.raw));assert.deepEqual(await unseal(packet,k),data);
  await assert.rejects(unseal(packet,btoa('y'.repeat(32))));
  assert.equal(backoff(2),4000);assert.equal(backoff(50),300000);
});

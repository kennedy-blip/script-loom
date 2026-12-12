import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock,compare,mergeScripts } from '../src/lib/db/crdt.js';
import { seal,unseal,backoff,syncOrigin } from '../src/lib/db/syncQueue.js';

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

test('Two devices appending to the same script keep separate headings and merge voice settings',()=>{
  const base={id:'same',prefix:'',revisions:[],deleted:[]};
  const a={...base,clock:[10,0,'A'],scenes:[{id:'A',order:0,chunk:'INT. A - DAY'}],characters:[{id:'X',pan:.5,clock:[9,0,'A']}]};
  const b={...base,clock:[11,0,'B'],scenes:[{id:'B',order:0,chunk:'INT. B - DAY'}],characters:[{id:'X',pan:-.28}]};
  assert.deepEqual(mergeScripts(a,b),mergeScripts(b,a));
  assert.equal(mergeScripts(a,b).raw,'INT. A - DAY\n\nINT. B - DAY');
  assert.equal(mergeScripts(a,b).characters[0].pan,.5);
  assert.equal(syncOrigin('https://studio.example.org/'),'https://studio.example.org');
  assert.throws(()=>syncOrigin('http://studio.example.org'));
  assert.throws(()=>syncOrigin('https://studio.example.org/foo?data=123'));
});

test('Merged scenes keep independent new roles and frozen revisions; removals stay removed',()=>{
  const common={id:'linked',prefix:'',deleted:[]};
  const a={...common,clock:[25,1,'a'],scenes:[{id:'A',chunk:'EXT. ROAD\n\nANN\nYes.',order:0,characters:['ANN']}],
    revisions:[{id:'blue',timestamp:27}],characters:[{id:'X',name:'ANN',voice:'local-1'},{id:'Y',name:'DROPPED'}]};
  const b={...common,clock:[30,2,'b'],scenes:[{id:'B',chunk:'INT. HALL',order:0,characters:[]}],
    revisions:[{id:'pink',timestamp:32}],characters:[]};
  const merged=mergeScripts(a,b);
  assert.equal(merged.characters.length,1);assert.equal(merged.characters[0].voice,'local-1');
  assert.deepEqual(merged.revisionHistory,['pink','blue']);
  assert.deepEqual(merged,mergeScripts(b,a));assert.deepEqual(merged,mergeScripts(merged,b));
});

test('Mailbox limits cross-origin access to Capacitor, rejects stale uploads and never returns an unchanged packet',async()=>{
  const {serve}=await import('../api/sync.js');
  const packets=new Map();
  const send=async(method,body,origin='https://localhost')=>{
    const headers={}; let status, response;
    await serve({method,headers:{origin,'content-type':'application/json'},body},{
      setHeader(k,v){headers[k]=v;},writeHead(s,h){status=s;Object.assign(headers,h);},end(data){response=JSON.parse(data);}
    },packets);
    return {headers,status,response};
  };
  const preflight=await send('OPTIONS');
  assert.equal(preflight.status,200);
  assert.equal(preflight.headers['Access-Control-Allow-Origin'],'https://localhost');
  const unknown=await send('OPTIONS',null,'https://elsewhere.example');
  assert.equal(unknown.status,405);assert.ok(!unknown.headers['Access-Control-Allow-Origin']);
  const key='a'.repeat(43);
  assert.equal((await send('POST',{key:'bad',version:0})).status,400);
  assert.equal((await send('POST',{key,version:0,data:'not a valid packet!'})).status,400);
  const first={key,version:0,data:'ciphertext'};
  assert.deepEqual((await send('POST',first)).response,{version:1,temporary:true});
  assert.equal((await send('POST',first)).status,409);
  assert.deepEqual((await send('POST',{key,version:0})).response,{version:1,data:first.data,temporary:true});
  const unchanged=await send('POST',{key,version:1});
  assert.equal(unchanged.headers['Cache-Control'],'no-store');
  assert.equal(unchanged.response.data,undefined);
});

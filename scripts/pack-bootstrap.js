import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { apkStream } from '../src/lib/apk/archive.js';

// Called by android/bootstrap/prepare.sh, not by regular web builds.
const [dir,step]=process.argv.slice(2);
const file=name=>readFileSync(join(dir,name));
const files=['AndroidManifest.xml','classes.dex','res/drawable/slate.xml','resources.arsc']
  .map(name=>({name,body:file(name).toString('base64')}));
const unsigned=Buffer.concat([...apkStream({files})]);
if(step==='unsigned') writeFileSync(join(dir,'unsigned.apk'),unsigned);
else {
  const signed=file('signed.apk');
  const start=b=>b.readUInt32LE(b.length-6);
  const signingBlock=signed.subarray(start(unsigned),start(signed)).toString('base64');
  const parts={files,signingBlock,sha256:createHash('sha256').update(signed).digest('hex')};
  if (!Buffer.concat([...apkStream(parts)]).equals(signed)) throw new Error('Unexpected changes by apksigner');
  writeFileSync('src/assets/bootstrap.json',JSON.stringify(parts,null,2)+'\n');
  console.log(`${parts.sha256}  scriptloom-bootstrap.apk (${signed.length} bytes)`);
}

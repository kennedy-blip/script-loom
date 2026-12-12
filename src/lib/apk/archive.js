// Deterministic, stored ZIP entries for the bootstrap only. The signed
// components are immutable. No signing key is shipped to the web client.
const decode = base64 => Uint8Array.from(atob(base64), c=>c.charCodeAt(0));
const crcTable = Uint32Array.from({length:256},(_,v)=>{
  for(let n=0;n<8;n++) v=(v>>>1) ^ (v&1 ? 0xedb88320 : 0);
  return v;
});
function crc32(bytes) {
  let crc=0xffffffff;
  for(const b of bytes) crc=crcTable[(crc ^ b)&255] ^ (crc>>>8);
  return (crc ^ 0xffffffff) >>> 0;
}
function header(size) {
  const bytes=new Uint8Array(size), view=new DataView(bytes.buffer);
  let pos=0;
  return { bytes,
    short(v) { view.setUint16(pos,v,true); pos+=2; return this; },
    long(v) { view.setUint32(pos,v,true); pos+=4; return this; }
  };
}

// Reconstruct the local headers and central directory in the browser. Android
// requires uncompressed resources.arsc at a four-byte-aligned file offset.
export function* apkStream({ files, signingBlock='' }) {
  const directory=[];
  let offset=0;
  for (const {name,body} of files) {
    const path = new TextEncoder().encode(name), data = decode(body);
    const padding = (4-(offset+30+path.length)%4)%4;
    const crc = crc32(data);
    const common = h=>h.short(20).short(0).short(0).short(0).short(33)
      .long(crc).long(data.length).long(data.length).short(path.length);
    const local = common(header(30).long(0x04034b50)).short(padding);
    const central = common(header(46).long(0x02014b50).short(20))
      .short(0).short(0).short(0).short(0).long(0).long(offset);
    yield local.bytes; yield path; yield new Uint8Array(padding); yield data;
    directory.push(central.bytes,path);
    offset+=30+path.length+padding+data.length;
  }
  const block=decode(signingBlock);
  yield block;
  yield* directory;
  const size=directory.reduce((n,b)=>n+b.length,0);
  yield header(22).long(0x06054b50).long(0).short(files.length).short(files.length)
    .long(size).long(offset+block.length).short(0).bytes;
}
export const apkMime='application/vnd.android.package-archive';
export const bootstrapName='scriptloom-bootstrap.apk';
export function bootstrap(parts) { return new Blob([...apkStream(parts)],{type:apkMime}); }

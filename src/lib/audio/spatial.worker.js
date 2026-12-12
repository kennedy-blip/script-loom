// Web Speech cannot be routed to an AudioNode. For spatial and offline
// playback use a local WAV synthesizer in an isolated, memory-only WASI FS.
import { WASI, File, OpenFile, ConsoleStdout, PreopenDirectory } from '@bjorn3/browser_wasi_shim';
import flite from '@echogarden/flite-wasi/flite.wasm?url';
const voices = ['rms','slt','awb','kal16'];
let module;
self.onmessage=async({data:{text,voice,rate,pitch,id}})=>{
  try {
    module ??= fetch(flite).then(r=>r.arrayBuffer()).then(bytes=>WebAssembly.compile(bytes));
    const audio=new File([]);
    const ignore=()=>{};
    const fds=[new OpenFile(new File([])), ConsoleStdout.lineBuffered(ignore), ConsoleStdout.lineBuffered(ignore),
      new PreopenDirectory('.',[['line.wav',audio]])];
    // Counterbalance playbackRate's duration shift in the speech generator.
    const args=['flite','-voice',voices.includes(voice)?voice:voices[0],'-setf',`duration_stretch=${pitch/rate}`,
      '-t',text.replace(/[‘’]/g,"'").replace(/[“”]/g,'"').slice(0,4000),'-o','line.wav'];
    const wasi=new WASI(args,[],fds);
    const engine=await WebAssembly.instantiate(await module,{wasi_snapshot_preview1:wasi.wasiImport});
    if (wasi.start(engine)!==0 || audio.data.length<44) throw new Error('No audio');
    const bytes=audio.data.slice().buffer;
    self.postMessage({id,bytes},[bytes]);
  } catch {
    self.postMessage({id,error:'Stereo voice unavailable. Check the offline voice download.'});
  }
};

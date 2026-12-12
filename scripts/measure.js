// A clean, isolated browser context on a running production preview. Console
// numbers are observations, not universal hardware or microphone guarantees.
import { chromium } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { alignSpeech, words } from '../src/lib/engines/voiceScrollEngine.js';
const worker=readdirSync('dist/assets').find(name=>name.startsWith('parser.worker-'));
if (!worker) throw new Error('Run npm run build first.');
const origin=process.env.LOOM_TEST_ORIGIN||'http://localhost:4173';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{
  executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader','--disable-gpu-compositing','--no-sandbox']
}:{});
function stats(values) {
  const sorted=[...values].sort((a,b)=>a-b);
  const at=fraction=>+sorted[Math.floor((sorted.length-1)*fraction)].toFixed(2);
  return {samples:values.length,p50:at(.5),p95:at(.95),max:at(1)};
}
try {
  const page=await browser.newPage({viewport:{width:1366,height:820}});
  await page.addInitScript(()=>{
    // Exercise precisely the same recognition callback as a real browser.
    window.SpeechRecognition=class { start(){window.testVoice=this;this.onstart();} abort(){} };
    window.AudioContext=class extends window.AudioContext { createMediaStreamSource(){return this.createOscillator();} };
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getAudioTracks:()=>[{}],getTracks:()=>[]})}});
  });
  await page.goto(origin);
  await page.locator('.intro').waitFor({state:'hidden'});
  await page.locator('.caret').waitFor();
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  const frameRate=()=>page.evaluate(()=>new Promise(resolve=>{
    let count=0,start;
    requestAnimationFrame(function frame(t){
      start??=t;
      if (count++===120) return resolve(+(120000/(t-start)).toFixed(2));
      requestAnimationFrame(frame);
    });
  }));
  console.log('Browser:',browser.version(),'projector:',await page.locator('.environment canvas').getAttribute('data-renderer'),'RAF/s:',await frameRate());
  const pass=await page.evaluate(async name=>{
    const script=(document.querySelector('.capture').value+'\n\n').repeat(50);
    const worker=new Worker(`/assets/${name}`,{type:'module'});
    const samples=[];
    let count=0;
    for (let i=0;i<10;i++) {
      const message=await new Promise((resolve,reject)=>{
        worker.onmessage=event=>resolve(event.data);worker.onerror=ev=>reject(new Error(ev.message));
        worker.postMessage({raw:script,version:i});
      });
      samples.push(message.elapsed);count=message.result.pages.length;
    }
    worker.terminate();
    return {count,samples};
  },worker);
  console.log(`Worker analysis (${pass.count} pages, excluding transport), ms:`,stats(pass.samples));
  await page.evaluate(()=>{
    window.timings={commit:[],dom:[],frame:[]};
    const field=document.querySelector('.capture');
    field.addEventListener('input',()=>{
      const start=performance.now();
      const observer=new MutationObserver(()=>{
        observer.disconnect();
        document.querySelector('.line.active')?.getBoundingClientRect();
        timings.dom.push(performance.now()-start);
      });
      observer.observe(document.querySelector('.pages'),{subtree:true,characterData:true,childList:true,attributes:true});
      requestAnimationFrame(()=>timings.frame.push(performance.now()-start));
    },true);
    const write=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      const start=performance.now();
      if(this.name==='screenplays') this.transaction.addEventListener('complete',()=>timings.commit.push(performance.now()-start));
      return write.apply(this,args);
    };
  });
  const text='TESTING THE STUDIO KEYSTROKE RESPONSE';
  await page.keyboard.type(text,{delay:55});
  await page.waitForFunction(n=>Object.values(timings).every(t=>t.length>=n),text.length);
  const timing=await page.evaluate(()=>timings);
  for(const [k,values] of Object.entries(timing)) console.log(`${k} (ms):`,stats(values));
  const typed=await page.locator('.capture').inputValue();
  const script=words(typed), positions=script.map((_,i)=>i*16), samples=[];
  for(let i=10;i<350;i++) {
    const start=performance.now();
    alignSpeech(script,positions,script.slice(i-7,i+1),i-1,320);
    samples.push(performance.now()-start);
  }
  console.log('JS alignSpeech (Node, ms):',stats(samples));
  const start=performance.now();await page.getByTitle('Prompt · Teleprompter').click();
  await page.waitForSelector('.roll.ready');console.log('Prompt ready (wall ms):',Math.round(performance.now()-start));
  console.log('Prompt RAF/s:',await frameRate());
  await page.getByTitle('Studio settings').click();await page.getByText('Eco-Glass',{exact:true}).click();await page.keyboard.press('Escape');
  console.log('Eco prompt RAF/s:',await frameRate());
  await page.getByTitle('Back to start').click();await page.getByTitle('Speech sync').click();
  await page.getByText('Enable voice sync').click();await page.waitForFunction(()=>window.testVoice?.onresult);
  const lock=await page.evaluate(async()=>{
    const words=Array.from(document.querySelectorAll('[data-word]')).slice(4,12);
    const target=words.at(-1);
    const start=performance.now();
    testVoice.onresult({results:[[{transcript:words.map(e=>e.textContent).join(' ')}]]});
    const callback=performance.now()-start;
    let first,delta;
    do {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if (target.classList.contains('current')) first??=performance.now()-start;
      const word=target.getBoundingClientRect(), guide=document.querySelector('.guide').getBoundingClientRect();
      delta=Math.abs(word.y+word.height/2-guide.y-guide.height/2);
      if (performance.now()-start>8000) throw new Error('Target word did not reach the guide.');
    } while (!first || delta>2);
    return {callback: +callback.toFixed(2),highlight: +first.toFixed(2),within2px:Math.round(performance.now()-start),word:target.textContent};
  });
  console.log('Synthetic transcript to word highlight and eye-line (ms):',lock);
} finally { await browser.close(); }

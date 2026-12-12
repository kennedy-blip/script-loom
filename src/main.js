import { mount } from 'svelte';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/courier-prime/latin-400-italic.css';
import '@fontsource/courier-prime/latin-700-italic.css';
import './app.css';
import { nativeAndroid } from './lib/native.js';
import { ui } from './lib/studio.svelte.js';
import Studio from './routes/+page.svelte';

mount(Studio, { target: document.getElementById('app') });

if (nativeAndroid) ui.offline='Studio and voices bundled on this device.';
else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', async()=>{
    ui.offline='Saving the studio and offline voices…';
    const missing=()=>ui.offline='Offline cache unavailable. Keep a copy of your script.';
    try {
      const worker=await navigator.serviceWorker.register('/sw.js');
      const install=worker.installing;
      install?.addEventListener('statechange',()=>{ if(install.state==='redundant'&&!worker.active) missing(); });
      await navigator.serviceWorker.ready;
      ui.offline='Ready offline · studio and stereo voices saved.';
    } catch { missing(); }
  },{once:true});
}

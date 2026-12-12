import { words } from '../engines/voiceScrollEngine.js';

export const audioConstraints = { echoCancellation:false, noiseSuppression:false, autoGainControl:false };
export function supportsRecognition() { return window.SpeechRecognition || window.webkitSpeechRecognition; }

// No recording, storage or application server upload. Browser implementations
// of SpeechRecognition may use a cloud recognizer, so obtain separate consent.
export function listen({ onWords, onLevel, onMode, lang='en-US' }) {
  let stream, context, recognition, retry, animation;
  let closed=false, envelope=0, attempts=0;
  function acoustic() {
    if (closed) return;
    if (recognition) { recognition.onend=null; recognition.abort(); recognition=null; }
    onMode(context?'acoustic':'manual');
  }
  function recognize() {
    const Engine=supportsRecognition();
    if (closed || !Engine || !navigator.onLine) return acoustic();
    try {
      recognition=new Engine();
      recognition.lang=lang;
      recognition.interimResults=true;
      recognition.continuous=true;
      recognition.onstart=()=>{ if (!closed) onMode('speech'); };
      recognition.onresult=e=>{
        if (closed) return;
        attempts=0;
        // Interim results replace the previous hypothesis, never append it.
        const recent=[];
        for(let i=e.results.length-1;i>=0 && recent.length<8;i--) {
          recent.unshift(...words(e.results[i][0].transcript));
        }
        if (recent.length) onWords(recent.slice(-8));
      };
      recognition.onerror=e=>{
        if (!['no-speech','aborted'].includes(e.error)) acoustic();
      };
      recognition.onend=()=>{
        if (closed) return;
        if (++attempts>3) return acoustic();
        retry=setTimeout(recognize,350);
      };
      recognition.start();
    } catch { acoustic(); }
  }
  function measure() {
    const analyzer=context.createAnalyser();
    analyzer.fftSize=1024;
    context.createMediaStreamSource(stream).connect(analyzer);
    const data=new Float32Array(analyzer.fftSize);
    function sample() {
      if (closed) return;
      analyzer.getFloatTimeDomainData(data);
      let input=0;
      for (const s of data) input+=s*s;
      const rms=Math.sqrt(input/data.length);
      const loudness=Math.min(1,Math.max(0,(rms-.012)*42));
      envelope+=(loudness-envelope)*(loudness>envelope?.44:.075);
      onLevel(envelope);
      animation=requestAnimationFrame(sample);
    }
    sample();
  }
  function stop() {
    closed=true;
    cancelAnimationFrame(animation);clearTimeout(retry);
    if (recognition) { recognition.onend=null; recognition.abort(); }
    stream?.getTracks().forEach(t=>t.stop());
    if (context && context.state!=='closed') context.close().catch(()=>{});
  }
  (async()=>{
    onMode('request');
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:audioConstraints});
      if (closed) return stop();
      stream.getAudioTracks()[0].onended=()=>{ if(!closed) { onMode('denied');stop(); } };
      try {
        context=new AudioContext();
        await context.resume();
        if (closed) return stop();
        measure();
      } catch { context=null; }
      recognize();
    } catch { if (!closed) { onMode('denied'); stop(); } }
  })();
  return stop;
}

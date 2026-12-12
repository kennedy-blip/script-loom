export const localCast = [
  { voiceURI:'rms',name:'Reed · US' },{ voiceURI:'slt',name:'Sage · US' },
  { voiceURI:'awb',name:'Rowan · UK' },{ voiceURI:'kal16',name:'Kit · US' }
];
export function deviceVoices() {
  return (window.speechSynthesis?.getVoices()??[])
    .filter(v=>navigator.onLine || v.localService)
    .sort((a,b)=>Number(b.lang.startsWith('en'))-Number(a.lang.startsWith('en')) || Number(b.localService)-Number(a.localService));
}
export function assignVoice(voices,character,index,spatial) {
  const chosen=spatial?character.spatialVoice:character.voice;
  return voices.find(v=>v.voiceURI===chosen) ?? voices[index%voices.length];
}

// Cancellation epochs invalidate callbacks from removed utterances, worker
// replies and delayed decodeAudioData promises when jumping between scenes.
export class VoiceSynthesizer {
  #epoch=0;
  #voice;
  #worker;
  #audio;
  #source;
  #timer;
  #paused=false;
  #notice;
  constructor(onError) { this.#notice=onError; }
  speak(text, {voice, pitch, rate, pan, spatial}, next) {
    this.stop();
    const id=this.#epoch;
    const done=()=>{
      if (id!==this.#epoch) return;
      if (this.#paused) { this.#timer=setTimeout(done,100); return; }
      next();
    };
    const fail=message=>{ if (id===this.#epoch) this.#notice(message); };
    if (!spatial && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const utterance=new SpeechSynthesisUtterance(text);
      utterance.voice=voice;
      utterance.lang=voice.lang;
      utterance.pitch=pitch; utterance.rate=rate;
      utterance.onend=done;
      utterance.onerror=e=>{ if (!['canceled','interrupted'].includes(e.error)) fail('Device voice unavailable. Try the offline stereo cast.'); };
      this.#voice=utterance;
      window.speechSynthesis.speak(utterance);
      return;
    }
    try {
      this.#audio??=new AudioContext();
      this.#audio.resume().catch(()=>fail('Tap Play to enable audio.'));
      this.#worker??=new Worker(new URL('./spatial.worker.js',import.meta.url),{type:'module'});
      this.#worker.onerror=()=>fail('Could not load the stereo voices.');
      this.#worker.onmessage=async({data})=>{
        if (id!==this.#epoch || data.id!==id) return;
        if (data.error) return fail(data.error);
        try {
          const buffer=await this.#audio.decodeAudioData(data.bytes);
          if (id!==this.#epoch) return;
          const source=this.#audio.createBufferSource();
          const place=this.#audio.createStereoPanner();
          place.pan.value=pan;
          source.buffer=buffer; source.playbackRate.value=pitch;
          source.connect(place).connect(this.#audio.destination);
          source.onended=done; source.start(); this.#source=source;
        } catch { fail('Audio playback failed.'); }
      };
      this.#worker.postMessage({text, voice:voice.voiceURI, pitch,rate,id});
    } catch { fail('This device cannot play offline stereo voices.'); }
  }
  pause() {
    this.#paused=true;
    if (this.#voice) window.speechSynthesis.pause();
    else this.#audio?.suspend();
  }
  resume() {
    this.#paused=false;
    if (this.#voice) window.speechSynthesis.resume();
    else this.#audio?.resume();
  }
  stop() {
    ++this.#epoch;
    clearTimeout(this.#timer);
    if (this.#voice) {
      window.speechSynthesis.cancel();
      if (this.#paused) window.speechSynthesis.resume();
      this.#voice=null;
    }
    this.#paused=false;
    this.#source?.stop(); this.#source=null;
  }
  close() {
    this.stop();
    this.#worker?.terminate(); this.#audio?.close().catch(()=>{});
  }
}

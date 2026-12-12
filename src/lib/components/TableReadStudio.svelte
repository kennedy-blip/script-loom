<script>
  import {onMount} from 'svelte';
  import Pause from '@lucide/svelte/icons/pause';
  import Play from '@lucide/svelte/icons/play';
  import Stop from '@lucide/svelte/icons/square';
  import Next from '@lucide/svelte/icons/skip-forward';
  import Prev from '@lucide/svelte/icons/skip-back';
  import Mic from '@lucide/svelte/icons/mic';
  import Chevron from '@lucide/svelte/icons/chevron-down';
  import { nativeAndroid, LoomAudio } from '$lib/native.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { prefs,notice } from '$lib/studio.svelte.js';
  import { deviceVoices, localCast, assignVoice, VoiceSynthesizer } from '$lib/audio/voiceSynthesizer.js';
  const lines = project.plan.speech;
  const voice = new VoiceSynthesizer(message=>{stop();notice(message);});
  let background=$state(false);
  async function nativePlay() {
    try {
      const script=lines.map(l=>{
        const i=project.characters.findIndex(c=>c.name===l.name);
        const {pitch,rate,pan}=project.characters[i];
        const muteMs=muted===l.name?Math.ceil(Math.max(1200,l.text.split(/\s+/).length*60000/prefs.wpm)):0;
        return {text:l.text,cast:prefs.tier==='Standard'?i%2:i,pitch,rate,pan,muteMs};
      });
      await LoomAudio.play({lines:script,index});
    } catch { playing=false;notice('Could not start Android TTS. Use the stereo cast instead.'); }
  }
  let device=$state.raw(deviceVoices());
  let stereo=$state(false), playing=$state(false), paused=$state(false), expanded=$state(0), muted=$state('');
  let index=$state(0), timer, remaining=0, until=0;
  let spatial=$derived(stereo || device.length===0);
  let choices=$derived((spatial?localCast:device).slice(0,prefs.tier==='Standard'?2:undefined));
  let line=$derived(lines[index]);
  let actor=$derived(project.characters.findIndex(c=>c.name===line?.name));
  function refresh() {device=deviceVoices();}
  onMount(()=>{
    const listener=nativeAndroid && LoomAudio.addListener('transport',event=>{
      if (!background) return;
      playing=['playing','paused'].includes(event.state);
      paused=event.state==='paused';
      index=playing ? Math.min(lines.length-1,event.line) : 0;
      if(event.state==='error') notice('Check Android text-to-speech and audio focus.');
    });
    window.speechSynthesis?.addEventListener?.('voiceschanged',refresh);
    window.addEventListener('offline',refresh);window.addEventListener('online',refresh);
    return ()=>{
      if(listener) {listener.then(handle=>handle.remove());LoomAudio.control({action:'stop'});}
      window.speechSynthesis?.removeEventListener?.('voiceschanged',refresh);
      window.removeEventListener('offline',refresh);window.removeEventListener('online',refresh);clearTimeout(timer);voice.close(); };
  });
  function advance() {
    if (!playing) return;
    if (index>=lines.length-1) { stop();index=0; return; }
    index++; speak();
  }
  function wait(ms) { remaining=ms;until=performance.now()+ms;timer=setTimeout(advance,ms); }
  function speak() {
    if (!line || actor===-1) return stop();
    playing=true;paused=false;
    if (background) return nativePlay();
    if (line.name===muted) return wait(Math.max(1200,line.text.split(/\s+/).length*60000/prefs.wpm));
    remaining=0;
    const person=project.characters[actor];
    const v=assignVoice(choices,person,actor,spatial);
    voice.speak(line.text, {voice:v,rate:person.rate,pitch:person.pitch,pan:person.pan,spatial},advance);
  }
  function toggle() {
    if (!playing) return speak();
    if (background) return LoomAudio.control({action:paused?'resume':'pause'});
    if (paused) {
      if (remaining) wait(remaining); else voice.resume();
    } else if (remaining) {
      clearTimeout(timer);remaining=Math.max(1,until-performance.now());
    } else voice.pause();
    paused=!paused;
  }
  function stop() { if (background&&playing) LoomAudio.control({action:'stop'}); playing=paused=false;remaining=0;clearTimeout(timer);voice.stop(); }
  function jump(i) {
    const run=playing&&!paused;
    stop(); index=Math.max(0,Math.min(lines.length-1,i));
    if (run) speak();
  }
</script>
{#if lines.length}
  <div class="box stack transport">
    <div class="between"><span class="label accent">{muted===line.name?'Your cue · ':''}{line.name}</span><small>Line {index+1} / {lines.length}</small></div>
    <p class="quote">{line.text}</p>
    <progress max={lines.length} value={index+1}></progress>
    <div class="row controls">
      <button class="icon" title="Previous line" disabled={index===0} onclick={()=>jump(index-1)}><Prev size={17}/></button>
      <button class="primary" title="Play / pause table read" onclick={toggle}>
        {#if playing&&!paused}<Pause size={16} fill="currentColor"/>Pause{:else}<Play size={16} fill="currentColor"/>{paused?'Resume':'Play read'}{/if}
      </button>
      <button class="icon" title="Next line" disabled={index===lines.length-1} onclick={()=>jump(index+1)}><Next size={17}/></button>
      <button class="icon" title="Stop" onclick={()=>{stop();index=0;}}><Stop size={16}/></button>
    </div>
  </div>
  <div class="fields">
    <label>Jump to scene<select value={line.scene} onchange={e=>jump(lines.findIndex(l=>l.scene===+e.target.value))}>
      {#each project.scenes as scene,i}<option value={i} disabled={!scene.characters.length}>{i+1}. {scene.heading}</option>{/each}
    </select></label>
    <label>Mute my character<select bind:value={muted} onchange={()=>stop()}><option value="">Play all roles</option>
      {#each project.characters as c}<option>{c.name}</option>{/each}
    </select></label>
  </div>
  {#if nativeAndroid}
    <div class="stack box">
      <label class="row"><input type="checkbox" checked={background} onchange={e=>{
        stop();background=e.currentTarget.checked;
        if(background) LoomAudio.requestPermissions({permissions:['notifications']}).catch(()=>{});
      }}/>Play in background · Android TTS</label>
      <small>Uses installed phone voices with automatic casting and a media notification. Pausing restarts the current line.</small>
    </div>
  {/if}
  {#if !background}<div class="stack">
    <div class="row choice">
      <button class="btn fill" disabled={!device.length} class:selected={!spatial} onclick={()=>{stop();stereo=false;}}>Device voices</button>
      <button class="btn fill" class:selected={spatial} onclick={()=>{stop();stereo=true;}}>Stereo cast</button>
    </div>
    <small>{spatial ? 'Stereo cast uses bundled English Flite voices with left/right panning.' : 'Web Speech Synthesis · device voices play in the center. Use Stereo cast to pan.'} {device.length?'':'No device voices detected.'} {prefs.tier==='Standard'?'Standard assigns two voices.':''}</small>
  </div>{/if}
  <div class="stack">
    <div class="label">Voice assignments</div>
    {#each project.characters as person,i}
      {@const assigned=assignVoice(choices,person,i,spatial)}
      <div class="box stack actor" class:speaking={playing&&actor===i}>
        <button class="between" aria-expanded={expanded===i} onclick={()=>expanded=expanded===i?-1:i}>
          <span class="row"><Mic size={16}/>{person.name}</span>
          <small class="ellipsis">{background?'Android TTS':assigned.name}</small><Chevron size={16}/>
        </button>
        {#if expanded===i}
          {#if !background}<label>Voice<select value={assigned.voiceURI} onchange={e=>project.setVoice(person.id,{[spatial?'spatialVoice':'voice']:e.target.value})}>
            {#each choices as option}<option value={option.voiceURI}>{option.name}{option.lang?' · '+option.lang:''}</option>{/each}
          </select></label>{/if}
          <div class="mix">
            {#each [['Pitch','pitch',.55,1.75],['Speed','rate',.55,1.8],['Pan','pan',-1,1]] as [label,key,min,max]}
              <label><span class="between">{label}<small>{key==='pan' ? person.pan===0?'C':(person.pan<0?'L ':'R ')+Math.round(Math.abs(person.pan)*100) : person[key].toFixed(2)+'×'}</small></span>
                <input aria-label="{person.name} {label}" type="range" {min} {max} step="0.01" disabled={key==='pan'&&!spatial&&!background} value={person[key]} oninput={e=>project.setVoice(person.id,{[key]:+e.target.value})}/>
              </label>
            {/each}
          </div>
        {/if}
      </div>
    {/each}
  </div>
{:else}<p class="hint">Add dialogue under a character cue to assemble your cast.</p>{/if}
<style>
  .transport { background:linear-gradient(145deg,var(--accent-tint),var(--control)); padding:20px }
  progress { width:100%; height:6px; border-radius:5px }
  .controls { justify-content:center; gap:12px }
  .primary { border-radius:28px; min-width:118px; height:43px }
  .quote { min-height:80px; font:18px/1.5 'Courier Prime',monospace; padding:12px 0 }
  .fields,.mix { display:grid; grid-template-columns:1fr 1fr; gap:14px }
  .mix { grid-template-columns:repeat(3,minmax(0,1fr)); gap:20px }
  .actor button { justify-content:flex-start; padding:4px }
  .actor button small { margin-left:auto }
  .actor.speaking { border-color:var(--gold) }
  .choice button { font-size:12px }
  @container (max-width:480px){ .mix,.fields { grid-template-columns:1fr } }
</style>

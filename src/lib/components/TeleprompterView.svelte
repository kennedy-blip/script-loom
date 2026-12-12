<script>
  import { onMount, tick } from 'svelte';
  import { tweened, spring } from 'svelte/motion';
  import { cubicInOut } from 'svelte/easing';
  import Mic from '@lucide/svelte/icons/mic';
  import Play from '@lucide/svelte/icons/play';
  import Pause from '@lucide/svelte/icons/pause';
  import Horizontal from '@lucide/svelte/icons/flip-horizontal-2';
  import Vertical from '@lucide/svelte/icons/flip-vertical-2';
  import Sliders from '@lucide/svelte/icons/sliders-horizontal';
  import Reset from '@lucide/svelte/icons/rotate-ccw';
  import Plus from '@lucide/svelte/icons/plus';
  import Minus from '@lucide/svelte/icons/minus';
  import Maximize from '@lucide/svelte/icons/maximize';
  import Minimize from '@lucide/svelte/icons/minimize';
  import { prefs, ui, motion, openPanel, notice } from '$lib/studio.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { controller, pedals } from '$lib/input.js';
  import { nativeAndroid, LoomPrompter } from '$lib/native.js';
  import { androidControl, devices, session, speech, active, denied, sim, keepAwake, toggleVoice } from '$lib/devices.svelte.js';
  import { listen } from '$lib/audio/speechRecognizer.js';
  import { plainText } from '$lib/engines/pageLayout.js';
  import { clean, alignSpeech, springStep } from '$lib/engines/voiceScrollEngine.js';
  import EyelineGuide from './EyelineGuide.svelte';

  const poll=controller({ toggle,adjust,
    eye:delta=>prefs.eyeline=Math.min(74,Math.max(18,prefs.eyeline+delta)),
    connected:present=>devices.gamepad=present?active:'NO DEVICE' });
  let hardware=$derived(nativeAndroid&&prefs.hardwareFlip&&ui.focus);
  $effect(()=>{
    if(nativeAndroid) LoomPrompter.display({ flipX:hardware&&prefs.flipX,flipY:hardware&&prefs.flipY,orientation:prefs.orientation });
  });
  $effect(()=>{
    if (nativeAndroid && session.policy) {
      const quiet = prefs.quietStage && prefs.preset==='Live Stage' && ui.focus;
      LoomPrompter.stage({quiet}).catch(()=>notice('Check Android Do Not Disturb access.'));
    }
  });
  const run=spring(.94,motion);
  const speed=tweened(0,{duration:320,easing:cubicInOut});
  const printable=new Set(['scene_heading','action','character','dialogue','parenthetical','transition','lyrics','centered']);
  const blocks=project.plan.tokens.filter(t=>printable.has(t.type)&&t.text).map(t=>({
    type:t.type, words:plainText(t.text).split(/\s+/).filter(Boolean)
  }));
  const script=blocks.flatMap(b=>b.words.map(clean).filter(Boolean));
  const count=script.length;
  let stage, roll, width=$state(0),height=$state(0);
  let positions=[], track=[], elements=[], highlighted;
  let pointer=0, target=0, velocity=0, y=0, energy=0, spokenIndex=0, lastSim=-1, matched=false;
  let current=$state(0), ended=$state(false), ready=$state(false);
  let origin=null;
  let font=$derived(width<600?prefs.phoneSize:prefs.size);
  let guide=$derived(height*prefs.eyeline/100);
  let voice=$derived(['speech','simulation'].includes(session.mode));
  let test=$derived(session.voiceTest||session.mode==='denied');
  let status=$derived(session.mode==='speech'?'Speech-Sync Active':session.mode==='acoustic'?'Acoustic pacing active':session.mode==='request'?'Waiting for microphone…':'WPM Auto-Scroll Active');
  const timer=n=>{const seconds=Math.round(n*60/prefs.wpm);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
  function measure() {
    if (!roll || !count) return;
    elements=Array.from(roll.querySelectorAll('[data-word]'));
    const center=elements.map(s=>s.offsetTop + s.offsetHeight/2);
    positions=center;
    // Manual playback interpolates between visual lines at the rate of the
    // actual words in each one. Recognition uses each word's exact center.
    track=[];
    for (let i=0;i<center.length;) {
      let next=i+1;
      while(next<center.length && center[next]===center[i]) next++;
      for (let k=i;k<next;k++) track[k]=center[i]+((k-i)/(next-i))*((center[next]??center[i])-center[i]);
      i=next;
    }
    track.push(center.at(-1));
    seek(pointer); ready=true;
  }
  $effect(()=>{
    width; height; font; guide; prefs.margin;
    tick().then(measure);
  });
  $effect(()=>{ speed.set(ui.playing && !ui.drawer ? prefs.wpm/60 : 0); });
  function paint() {
    if (!roll || !Number.isFinite(y)) return;
    roll.style.transform=`translate3d(0,${-y}px,0)`;
    const word=elements[Math.min(count-1,Math.floor(pointer))];
    if (word!==highlighted) {
      highlighted?.classList.remove('current');
      word?.classList.add('current'); highlighted=word;
    }
    current=Math.floor(pointer);
  }
  function seek(value) {
    pointer=Math.max(0,Math.min(count,value));
    spokenIndex=Math.floor(pointer);
    velocity=0;
    target=y=(positions[Math.min(spokenIndex,count-1)]??0)-guide;
    ended=pointer>=count; lastSim=-1;
    paint();
  }
  function match(buffer) {
    if (!ui.playing || ui.drawer || !positions.length) return;
    const start=performance.now();
    const result=alignSpeech(script,positions,buffer,spokenIndex,guide);
    Object.assign(speech,{...result,buffer,ms:performance.now()-start});
    if (result.cost / Math.max(1,buffer.length)>.54) return;
    spokenIndex=result.k; target=result.target;
    matched=true;
    if (session.mode==='speech') pointer=spokenIndex;
  }
  $effect(()=>{
    if (session.voiceTest) { session.mode='simulation'; return; }
    if (prefs.tier==='Standard'||!prefs.voiceSync) { session.mode='manual'; return; }
    matched=false;
    const stop=listen({ onWords:match, onLevel:v=>energy=v,
      onMode:mode=>{
        session.mode=mode;
        devices.microphone=mode==='denied'?sim:mode==='request'?denied:active;
        devices.recognition=mode==='speech'?active:mode==='denied'?sim:denied;
        if (mode==='denied') notice('Microphone blocked. Using WPM auto-scroll.');
        if (mode==='acoustic') notice('Transcription unavailable. Following speech volume.');
      }
    });
    return ()=>{stop();devices.recognition=denied;energy=0;};
  });
  function frame(dt) {
    if (!ui.drawer && navigator.getGamepads) {
      try { poll(Array.from(navigator.getGamepads()).find(Boolean),dt); } catch { /* iframe permissions policy */ }
    }
    if (!ready || !count || ui.drawer || !ui.playing || origin) return;
    if (session.mode==='request') return;
    if (session.mode!=='speech') {
      const factor=session.mode==='acoustic' ? Math.min(1,energy*3) : 1;
      pointer=Math.min(count,pointer+$speed*dt*factor);
    }
    const index=Math.min(count-1,Math.floor(pointer));
    if (test && index!==lastSim) {
      lastSim=index;
      match(script.slice(Math.max(0,index-7),index+1));
    }
    if (voice) {
      const step=springStep(y,velocity,target,dt);
      y=step.position; velocity=step.velocity;
    } else {
      const destination=track[index]+(track[index+1]-track[index])*(pointer-index)-guide;
      y+=(destination-y)*(1-Math.exp(-dt*10));
    }
    paint();
    if (pointer>=count || (session.mode==='speech' && matched && pointer===count-1 && Math.abs(y-target)<1)) {
      ui.playing=false; ended=true;
    }
  }
  function toggle() {
    if (!count) return;
    if (ended) seek(0);
    ui.playing=!ui.playing;
  }
  function adjust(speed) { prefs.wpm=Math.min(400,Math.max(60,prefs.wpm+speed)); }
  function key(e) {
    if (ui.drawer || ui.menu || e.ctrlKey || e.altKey || e.metaKey) return;
    if (pedals(e,prefs.pedals,toggle,adjust)) { e.preventDefault();return; }
    if (e.code==='Space') toggle();
    else if (e.key==='ArrowUp') adjust(10);
    else if (e.key==='ArrowDown') adjust(-10);
    else if (e.key==='ArrowLeft') seek(pointer-6);
    else if (e.key==='ArrowRight') seek(pointer+6);
    else if (e.key==='Home') seek(0);
    else return;
    e.preventDefault();
  }
  function drag(e) {
    if (!origin) return;
    const delta=origin.y-e.clientY;
    if (Math.abs(delta)>6 || origin.moved) {
      origin.moved=true;
      seek(origin.index+delta/(font*.26)*(prefs.flipY?-1:1));
    }
  }
  function stageMode() { ui.focus=!ui.focus; }
  $effect(()=>{
    if (ui.focus && !ui.phone && !document.fullscreenElement) {
      stage.closest('.frame').requestFullscreen?.().catch(()=>{});
    } else if (!ui.focus && document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  });
  onMount(()=>{
    run.set(1);
    measure();
    document.fonts.ready.then(measure);
    if (!count) ui.playing=false;
    const release=nativeAndroid?androidControl(adjust):keepAwake();
    let raf, previous=performance.now();
    const loop=now=>{
      if (prefs.theme!=='eco'||now-previous>=16) {
        frame(Math.max(0,Math.min(.05,(now-previous)/1000)));previous=now;
      }
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(raf); release();session.mode='manual'; if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});};
  });
</script>
<svelte:window onkeydown={key}/>
<svelte:document onfullscreenchange={()=>{if (!document.fullscreenElement) ui.focus=false;}}/>
<div class="prompter" class:cinema={prefs.theme==='cinema'} bind:this={stage} bind:clientWidth={width} bind:clientHeight={height} style:--font="{font}px" style:--eye="{prefs.eyeline}%" style:--margin="{prefs.margin}%" style:--enter={$run}>
  <div class="mirror" style:transform="scaleX({!hardware&&prefs.flipX?-1:1}) scaleY({!hardware&&prefs.flipY?-1:1})">
    <EyelineGuide {font} {height}/>
    <div class="reader">
      <div class="roll" class:ready bind:this={roll}>
        {#each blocks as block}
          <p class={block.type}>{#each block.words as word}<span data-word={clean(word)?'':undefined}>{word}</span>{' '}{/each}</p>
        {/each}
      </div>
    </div>
  </div>
  <div role="presentation" class="touch" onwheel={e=>seek(pointer+e.deltaY*.025)}
    onpointerdown={e=>{origin={y:e.clientY,index:pointer,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
    onpointermove={drag} onpointerup={()=>{if(origin&&!origin.moved)toggle();origin=null;}} onpointercancel={()=>origin=null}></div>
  {#if !count}<div class="empty">Add text in Write to begin.</div>{/if}
  {#if !ui.focus}
    <div class="transport">
      <div class="readout between">
        <span class="row status"><i class:live={ui.playing}></i>{ended?'End of script':!ui.playing?'Paused':status}{#if test}<b>SIMULATOR ACTIVE</b>{/if}</span>
        {#if session.warning}<small>{session.warning}</small>{/if}
        <span>{timer(current)} / {timer(count)}</span>
      </div>
      <input class="scrub" aria-label="Reading position" type="range" min="0" max={count} value={current} step="1" oninput={e=>seek(+e.currentTarget.value)}/>
      <div class="panel glass">
        <button class="icon" title="Back to start" onclick={()=>seek(0)}><Reset size={18}/></button>
        <div class="rule"></div>
        <div class="row tempo">
          <button title="Slower" class="icon" disabled={prefs.wpm<=60} onclick={()=>adjust(-10)}><Minus size={17}/></button>
          <strong>{prefs.wpm} <small>WPM</small></strong>
          <button title="Faster" class="icon" disabled={prefs.wpm>=400} onclick={()=>adjust(10)}><Plus size={17}/></button>
        </div>
        <button class="primary play" disabled={!count} aria-label={ui.playing?'Pause':'Play'} title="Play / pause (Space)" onclick={toggle}>
          {#if ui.playing}<Pause size={22} fill="currentColor"/>{:else}<Play size={22} fill="currentColor"/>{/if}
        </button>
        <button class="icon" title="Speech sync" class:selected={prefs.voiceSync||session.voiceTest} onclick={toggleVoice}><Mic size={19}/></button>
        <button class="icon" title="Flip horizontally" class:selected={prefs.flipX} onclick={()=>prefs.flipX=!prefs.flipX}><Horizontal size={19}/></button>
        <button class="icon vertical" title="Flip vertically" class:selected={prefs.flipY} onclick={()=>prefs.flipY=!prefs.flipY}><Vertical size={19}/></button>
        <div class="rule"></div>
        <button class="icon" title="Reading settings" onclick={()=>openPanel('rig')}><Sliders size={18}/></button>
        <button class="icon" title="Full screen" onclick={stageMode}><Maximize size={18}/></button>
      </div>
    </div>
  {:else}
    <button class="icon leave mirror-shortcut" class:selected={prefs.flipX} title="Flip horizontally" aria-pressed={prefs.flipX} onclick={()=>prefs.flipX=!prefs.flipX}><Horizontal size={18}/></button>
    <button class="icon leave" title="Exit full screen" onclick={stageMode}><Minimize size={18}/></button>
    {#if test || session.warning}<small class="flag">{test?'SIMULATOR ACTIVE':session.warning}</small>{/if}
  {/if}
</div>
<style>
  .prompter { position:absolute; inset:0; background:#050608; color:#fff; overflow:hidden; transform:scale(var(--enter)); transform-origin:50% 40%; --muted:#adb0b9; --sub:#e4e6eb; --text:white; --border:#ffffff22; --glass:rgba(27,28,32,.9); --hover:#ffffff16; --gold:var(--accent) }
  .cinema { background:#130600; color:#ff9c55 }
  .mirror,.reader,.touch { position:absolute; inset:0; overflow:hidden }
  .reader { mask-image:linear-gradient(transparent 4%,#0005 19%,#000 var(--eye),#000c 63%,transparent 90%) }
  .touch { user-select:none; touch-action:none; cursor:grab }
  .touch:active { cursor:grabbing }
  .roll { position:absolute; top:0; left:var(--margin); right:var(--margin); font-size:var(--font); line-height:1.33; font-weight:640; letter-spacing:-.027em; will-change:transform; opacity:0; overflow-wrap:anywhere }
  .roll.ready { opacity:1 }
  .roll p { margin:0 0 .58em }
  .roll .character { color:var(--accent); margin-bottom:.18em; font-size:.72em; letter-spacing:.02em }
  .roll .parenthetical { font-size:.83em; opacity:.82; margin-bottom:.12em }
  .roll .scene_heading { letter-spacing:-.018em }
  .roll :global(.current) { color:var(--accent) }
  .transport { position:absolute; left:50%; translate:-50% 0; bottom:calc(24px + var(--safe-bottom)); width:min(584px,94%); font-variant-numeric:tabular-nums; user-select:none }
  .panel { margin-top:10px; padding:9px 13px; display:flex; border-radius:38px; gap:6px; align-items:center; justify-content:space-evenly; background-color:var(--glass) }
  .row.tempo { gap:6px }
  strong { font-size:16px; font-weight:660; white-space:nowrap; min-width:64px; text-align:center }
  strong small { font-size:11px }
  .play { width:48px; height:48px; border-radius:50%; padding:0; margin-inline:5px }
  .readout { font-size:11px; font-weight:540; padding:0 10px; color:#cccfd6; text-shadow:0 1px 4px black }
  .readout b { color:var(--gold); font-size:9px }
  .status { gap:6px }
  .status i { background:var(--muted); width:7px; height:7px; border-radius:50% }
  .status .live { background:var(--accent); box-shadow:0 0 10px var(--accent) }
  .readout small { font-size:10px }
  .scrub { height:4px; display:block; margin:12px 0 }
  .leave { position:absolute; right:16px; top:16px; opacity:.7 }
  .mirror-shortcut { right:58px }
  .flag { position:absolute; bottom:18px; left:18px }
  .empty { position:absolute; top:40%; width:100%; text-align:center; translate:0 -50%; font-size:18px }
  @container (max-width:600px) {
    .panel { gap:0; padding:7px 4px }
    .vertical,.rule { display:none }
    .row.tempo { gap:0 }
    .icon { width:31px }
    .play { width:42px; height:42px; margin:0 3px }
    .transport { bottom:calc(14px + var(--safe-bottom)) }
    .readout { position:relative; font-size:10px; padding:0 2px }
    .readout small { position:absolute; bottom:calc(100% + 4px) }
  }
  @container (max-height:525px) { .transport { bottom:8px } .readout,.scrub { display:none } .panel { padding-block:4px } .play { width:36px; height:36px } }
  @container (max-width:365px){ .panel>.icon:first-child { display:none } }
</style>

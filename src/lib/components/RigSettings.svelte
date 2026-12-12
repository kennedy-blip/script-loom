<script>
  import Horizontal from '@lucide/svelte/icons/flip-horizontal-2';
  import Vertical from '@lucide/svelte/icons/flip-vertical-2';
  import Mic from '@lucide/svelte/icons/mic';
  import { prefs, openPanel, ui, changeMode, notice } from '$lib/studio.svelte.js';
  import { session,toggleVoice } from '$lib/devices.svelte.js';
  import { nativeAndroid, LoomPrompter } from '$lib/native.js';
  let mapping=$state('');
  function capture(e) {
    if(!mapping || e.key==='Escape' || ['Shift','Control','Alt','Meta'].includes(e.key)) return;
    e.preventDefault();
    const from=Object.keys(prefs.pedals).find(k=>prefs.pedals[k]===e.code);
    if (from) prefs.pedals[from]=prefs.pedals[mapping];
    prefs.pedals[mapping]=e.code;
    mapping='';
  }
  let width=$state(window.innerWidth);
  let ranges=$derived([['wpm','Reading speed',60,400,5,'WPM'],[width<600||ui.phone?'phoneSize':'size','Text size',24,120,2,'px'],['margin','Side margins',5,28,1,'%'],['eyeline','Eye-line position',18,74,1,'%'],['glow','Guide intensity',0,100,1,'%']]);
</script>
<svelte:window bind:innerWidth={width} onkeydown={capture}/>
<div class="stack">
  <div class="label">Reading glass</div>
  {#each ranges as [key,name,min,max,step,unit]}
    <label><div class="between">{name}<b class="accent">{prefs[key]} {unit}</b></div>
      <input type="range" aria-label={name} {min} {max} {step} bind:value={prefs[key]}/>
    </label>
  {/each}
</div>
<div class="stack">
  <div class="label">Beam splitter</div>
  <div class="row">
    <button class="btn fill" class:selected={prefs.flipX} aria-pressed={prefs.flipX} onclick={()=>prefs.flipX=!prefs.flipX}><Horizontal size={17}/>Horizontal</button>
    <button class="btn fill" class:selected={prefs.flipY} aria-pressed={prefs.flipY} onclick={()=>prefs.flipY=!prefs.flipY}><Vertical size={17}/>Vertical</button>
  </div>
  <small>Flip the reading glass without mirroring the controls.</small>
</div>
<div class="stack">
  <button class="btn" class:selected={prefs.voiceSync} onclick={toggleVoice}><Mic size={16}/>{prefs.voiceSync||session.voiceTest?'Turn off voice sync':'Enable voice sync'}</button>
  <button class="btn" onclick={()=>openPanel('permissions')}>Permissions & devices</button>
  <button class="btn" onclick={()=>Object.assign(prefs,{wpm:180,size:60,phoneSize:38,margin:12,eyeline:40,glow:70,flipX:false,flipY:false})}>Reset reading glass</button>
</div>
<div class="stack">
  <div class="label">Bluetooth pedal keys</div>
  <small>Select a key, then press the paired pedal to remap it. Gamepad A plays or pauses, triggers change speed, and the D-pad moves the eye-line.</small>
  {#each [['toggle','Play / pause'],['faster','Faster'],['slower','Slower']] as [key,name]}
    <div class="between">{name}<button class="btn" class:selected={mapping===key} onclick={()=>mapping=key}>{mapping===key?'Press a key…':prefs.pedals[key]}</button></div>
  {/each}
  {#if nativeAndroid}
    <label>Screen rotation<select bind:value={prefs.orientation}>
      {#each ['auto','portrait','landscape','reverse'] as name}<option>{name}</option>{/each}
    </select></label>
    <label class="row"><input type="checkbox" bind:checked={prefs.hardwareFlip}/>Use hardware inversion in full screen</label>
    <div class="box stack">
      <label class="row"><input type="checkbox" bind:checked={prefs.quietStage} disabled={!session.policy}/>Do Not Disturb in Live Stage</label>
      <small>Optional. Silence notifications and calls except alarms while the full-screen prompter is in front. Your existing Do Not Disturb mode takes priority.</small>
      {#if !session.policy}
        <button class="btn" onclick={()=>LoomPrompter.policySettings().catch(e=>notice(e.message))}>Review Android access</button>
      {/if}
    </div>
  {:else}
    <small>Browsers can’t silence system alerts. For uninterrupted takes, enable Do Not Disturb on your device.</small>
  {/if}
</div>
<button class="primary" onclick={()=>ui.mode==='prompt'?openPanel():changeMode('prompt')}>{ui.mode==='prompt'?'Done':'Launch prompter'}</button>
<style>
  label { gap:12px; padding:8px 0 }
  b { font-size:12px; font-weight:600 }
</style>

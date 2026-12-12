<script>
  import { onMount } from 'svelte';
  import Mic from '@lucide/svelte/icons/mic';
  import { prefs, ui, openPanel, changeMode } from '$lib/studio.svelte.js';
  import { active, sim, session, devices, deviceLabels, probeSensors, simulate, testDevice, chooseVoice } from '$lib/devices.svelte.js';
  onMount(()=>{probeSensors();});
  function enable() {
    chooseVoice(true);
    if (ui.mode!=='prompt') changeMode('prompt');
  }
</script>
<div class="stack box">
  <h3 class="row"><Mic size={18}/> {prefs.firstUse?'Before using the microphone':'Speech sync'}</h3>
  <p class="hint">ScriptLoom uses your mic only in Prompt. Your browser may send speech to its recognition service. No audio is saved in your vault.</p>
  <p class="hint">Without transcription, mic volume sets the pace. Without mic access, scrolling follows WPM.</p>
  {#if prefs.tier!=='Standard'}<button class="primary" onclick={enable}>Enable voice sync</button>{/if}
  <button class="btn" onclick={()=>chooseVoice(false)}>Use WPM only</button>
</div>
<div class="stack">
  <div class="label">Device access</div>
  {#each Object.entries(deviceLabels) as [key,name]}
    <div class="between device">
      <div><h4>{name}</h4><span class:ok={devices[key]===active} class:accent={devices[key]===sim}>{devices[key]}</span></div>
      <div class="row">
        <button class="btn" onclick={()=>testDevice(key)}>Test</button>
        <button class="btn" class:selected={devices[key]===sim} onclick={()=>simulate(key)}>{devices[key]===sim?'Stop':'Simulate'}</button>
      </div>
    </div>
  {/each}
</div>
{#if session.voiceTest}
  <button class="btn" onclick={()=>{changeMode('prompt');}}>Start simulated speech stream</button>
{/if}
{#if session.volume || session.gamepad}
  <div class="row"><button class="btn" onclick={()=>prefs.wpm=Math.max(60,prefs.wpm-10)}>− 10</button>{prefs.wpm} WPM<button class="btn" onclick={()=>prefs.wpm=Math.min(400,prefs.wpm+10)}>+ 10</button></div>
{/if}
{#if devices.storage!==active}<small>Standard browser storage can be cleared by the OS. Export backups of important work.</small>{/if}
<button class="btn" onclick={()=>openPanel('settings')}>Studio settings</button>
<style>
  .device { padding:8px 0 12px; border-bottom:1px solid var(--border) }
  .device span { color:var(--muted); font-size:10px; font-weight:650; letter-spacing:.05em }
  .device span.ok { color:var(--positive) }
  .device span.accent { color:var(--gold) }
  .device h4 { font-size:13px; font-weight:550 }
  .device .btn { min-height:32px; font-size:11px; padding:6px 9px }
</style>

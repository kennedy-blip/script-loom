<script>
  import { ui, prefs, themes, panels, openPanel, changeMode } from '$lib/studio.svelte.js';
  import Check from '@lucide/svelte/icons/check';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Keyboard from '@lucide/svelte/icons/keyboard';
  import Lock from '@lucide/svelte/icons/lock-keyhole';
  import Phone from '@lucide/svelte/icons/smartphone';
  import Shield from '@lucide/svelte/icons/shield-check';
  import Sliders from '@lucide/svelte/icons/sliders-horizontal';
  const links = [['rig',Sliders],['permissions',Lock],['help',Keyboard],['apk',Phone],['inspector',Shield]];
</script>
<div class="stack">
  <div class="label">Appearance</div>
  <div class="themes">
    {#each themes as item}
      <button class="box" class:selected={prefs.theme===item.id} aria-pressed={prefs.theme===item.id} onclick={()=>prefs.theme=item.id}>
        <span style:background={item.base} style:color={item.color}><i></i>{#if prefs.theme===item.id}<Check size={18}/>{/if}</span>
        {item.name}
      </button>
    {/each}
  </div>
</div>
<div class="stack">
  <div class="label">Assist preset</div>
  {#each [['Guided Scribe','Writing hints, autocomplete and capitalization.'],['Studio Pro','Quiet autosave and smart Tab / Enter workflow.'],['Live Stage','Full-screen prompter with a wake lock request.']] as [preset,detail]}
    <button class="box between" class:selected={prefs.preset===preset} onclick={()=>{ prefs.preset=preset; if (preset==='Live Stage') changeMode('prompt'); }}>
      <span>{preset}<small>{detail}</small></span>
      {#if prefs.preset===preset}<Check size={18}/>{/if}
    </button>
  {/each}
</div>
<div>
  {#each links as [key, Icon]}
    {#if key!=='inspector' || prefs.tier==='Admin'}
      <button class="item" onclick={()=>openPanel(key)}><Icon size={18}/>{panels[key]}<span class="fill"></span><ChevronRight size={15}/></button>
    {/if}
  {/each}
</div>
{#if ui.offline}<small>{ui.offline}</small>{/if}
<small>ScriptLoom · 1.0.0-build.61</small>
<style>
  .themes { display:grid; grid-template-columns:1fr 1fr; gap:10px }
  .themes button { flex-direction:column; align-items:stretch; padding:8px 8px 12px; font-size:12px; border-radius:12px }
  .themes span { display:flex; align-items:center; justify-content:space-between; padding:14px; border-radius:8px; height:58px }
  .themes i { width:38px; height:12px; border-radius:14px; background:currentColor }
  .box.selected { border-color:var(--gold) }
  .box { text-align:left }
  .item { width:100%; padding:14px 10px; text-align:left; gap:14px }
  .item :global(svg) { color:var(--sub) }
  small { display:block; font-weight:430; margin-top:3px }
</style>

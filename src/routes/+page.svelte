<script>
  import { onMount } from 'svelte';
  import { ui, prefs, openPanel, changeMode } from '$lib/studio.svelte.js';
  import Projection from '$lib/components/Projection.svelte';
  import Header from '$lib/components/Header.svelte';
  import Dock from '$lib/components/Dock.svelte';
  import Drawer from '$lib/components/Drawer.svelte';
  import Monitor from '@lucide/svelte/icons/monitor';
  import ScriptCanvas from '$lib/components/ScriptCanvas.svelte';
  import { project, savePreferences } from '$lib/editor/project.svelte.js';
  import TeleprompterView from '$lib/components/TeleprompterView.svelte';
  import { checkPower } from '$lib/devices.svelte.js';
  import { sync } from '$lib/db/connections.svelte.js';
  let frame;
  onMount(() => {
    project.boot().then(()=>{checkPower();sync.start().catch(()=>{});});
    document.addEventListener('visibilitychange',checkPower);
    return () => {sync.stop();document.removeEventListener('visibilitychange',checkPower);};
  });
  $effect(()=>{ if (ui.ready) savePreferences($state.snapshot(prefs)); });
  function keydown(e) {
    if (e.key==='Escape') {
      if (ui.menu) ui.menu='';
      else if (ui.drawer) openPanel();
      else if (ui.focus) ui.focus=false;
      else if (ui.mode==='prompt') changeMode('write');
      else ui.phone=false;
    }
  }
  function tilt(e) {
    if (e.gamma==null || e.beta==null || document.hidden || !matchMedia('(pointer:coarse) and (prefers-reduced-motion:no-preference)').matches) return;
    const unit=n=>Math.max(0,Math.min(1,n));
    pointer({clientX:innerWidth*unit(.5+e.gamma/75),clientY:innerHeight*unit(e.beta/90)});
  }
  function pointer(e) {
    if (prefs.theme==='eco'|| !frame || ui.focus) return;
    frame.style.setProperty('--light-x', e.clientX / window.innerWidth * 100 + '%');
    frame.style.setProperty('--light-y', e.clientY / window.innerHeight * 100 + '%');
  }
</script>
<svelte:window ondeviceorientation={tilt} onpagehide={project.checkpoint} onkeydown={keydown} onpointermove={pointer}/>
<div class="frame" bind:this={frame} data-theme={prefs.theme} class:phone={ui.phone}>
  <Projection/>
  <main class:pushed={!!ui.drawer} inert={!!ui.drawer}>
    {#if !ui.focus}<Header title={project.record.title} create={()=>project.create()}/>{/if}
    {#if ui.ready && ui.mode==='write'}<ScriptCanvas/>{:else if ui.ready && !project.record.indexPending}<TeleprompterView/>{/if}
    {#if ui.mode==='write' && !ui.focus}<Dock/>{/if}
  </main>
  {#if ui.drawer && !project.record.indexPending}
    {#key ui.drawer}
      <Drawer>
        {#await import('$lib/components/StudioPanel.svelte')}
          <small>Opening…</small>
        {:then module}
          <module.default/>
        {:catch}
          <p class="hint">This panel couldn’t load. Reconnect once to save the studio for offline use.</p>
        {/await}
      </Drawer>
    {/key}
  {/if}
  {#if ui.toast}<div class="toast glass" role="status">{ui.toast}</div>{/if}
</div>
{#if ui.phone}<button class="exit btn" onclick={()=>ui.phone=false}><Monitor size={16}/>Back to desktop</button>{/if}
<style>
  main { position:absolute; inset:0; z-index:2; transition:transform .32s cubic-bezier(.22,.9,.3,1),filter .26s,border-radius .28s; overflow:hidden }
  main.pushed { transform:scale(.94); border-radius:28px; filter:blur(8px) }
  [data-theme=eco] main.pushed { filter:none }
  .toast { z-index:22; position:absolute; left:50%; bottom:calc(68px + var(--safe-bottom)); translate:-50% 0; padding:12px 20px; text-align:center; border-radius:16px; background-color:var(--panel); font-size:13px; width:max-content; max-width:90%; pointer-events:none }
  .exit { position:absolute; top:24px; right:24px; background:#22252a; color:#fafafa; border-color:#ffffff27 }
  @media (max-width:810px){ .exit { display:none } }
</style>

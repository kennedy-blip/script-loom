<script>
  import { onMount } from 'svelte';
  import { spring } from 'svelte/motion';
  import X from '@lucide/svelte/icons/x';
  import { openPanel, ui, panels, motion } from '$lib/studio.svelte.js';
  let { children } = $props();
  const shift = spring(36, motion);
  let close;
  onMount(() => {
    close.focus({ preventScroll:true });
    shift.set(0);
  });
</script>
<button class="veil" aria-label="Dismiss" tabindex="-1" onclick={()=>openPanel()}></button>
<div role="dialog" aria-modal="true" aria-label={panels[ui.drawer]} class="drawer glass" class:wide={['beats','inspector','read'].includes(ui.drawer)} style:--shift="{$shift}px">
  <div class="between heading">
    <h2>{panels[ui.drawer]}</h2>
    <button class="icon" bind:this={close} title="Close (Esc)" aria-label="Close" onclick={()=>openPanel()}><X size={19}/></button>
  </div>
  <div class="body scroll">{@render children()}</div>
</div>
<style>
  .veil { position:absolute; inset:0; z-index:9; background:#05060963!important; width:100%; height:100%; transform:none!important; border:0; border-radius:0 }
  .drawer { z-index:10; position:absolute; top:14px; right:14px; bottom:14px; border-radius:24px; display:flex; flex-direction:column; width:min(442px,calc(100% - 28px)); background-color:var(--panel); overflow:hidden; transform:translateX(var(--shift)); animation:fade .17s ease both }
  .wide { width:min(594px,calc(100% - 28px)) }
  .heading { padding:22px 22px 18px 26px; border-bottom:1px solid var(--border) }
  .heading button { border-radius:50%; background:var(--control) }
  .body { padding:24px 26px 42px; display:flex; flex-direction:column; gap:22px; flex:1 }
  .body :global(>*) { flex-shrink:0 }
  @keyframes fade { from {opacity:0} }
  @container (max-width:560px) {
    .drawer { inset:auto 0 0; width:100%; height:calc(100% - 28px - var(--safe-top)); border-radius:24px 24px 0 0 }
    .body { padding:20px 18px calc(32px + var(--safe-bottom)) }
    .heading { padding:17px 18px }
  }
</style>

<script>
  import Film from '@lucide/svelte/icons/film';
  import Users from '@lucide/svelte/icons/users-round';
  import Beats from '@lucide/svelte/icons/activity';
  import Read from '@lucide/svelte/icons/audio-lines';
  import Revisions from '@lucide/svelte/icons/history';
  import Folder from '@lucide/svelte/icons/folder-closed';
  import { spring } from 'svelte/motion';
  import { ui, motion, panels, openPanel } from '$lib/studio.svelte.js';
  const tools = [
    ['scenes', Film, 'Scenes'], ['cast', Users, 'Cast'], ['beats', Beats, 'Beats'],
    ['read', Read, 'Table Read'], ['revisions', Revisions, 'Revisions'], ['vault', Folder, 'Vault']
  ];
  const marker = spring(0, motion);
  let active = $derived(tools.findIndex(([key]) => key === ui.drawer));
  $effect(() => { if (active >= 0) marker.set(active); });
</script>
<nav class="glass" aria-label="Studio tools">
  <div class="drop" class:active={active>=0} style:--i={$marker}></div>
  {#each tools as [key, Icon, label]}
    <button title={panels[key]} class:chosen={ui.drawer === key} onclick={() => openPanel(key)}>
      <Icon size={22}/>{label}
    </button>
  {/each}
</nav>
<style>
  nav { position:absolute; top:calc(50% + 13px); left:clamp(16px,2vw,36px); transform:translateY(-50%); padding:6px; border-radius:21px; display:flex; flex-direction:column; z-index:4; --height:clamp(59px,8.35cqh,74px); background-color:color-mix(in srgb, var(--glass) 88%, transparent) }
  button { color:var(--sub); font-size:11px; font-weight:510; width:68px; height:var(--height); flex-direction:column; gap:7px; border-radius:13px; position:relative; letter-spacing:-.01em }
  button :global(svg) { color:var(--text); stroke-width:1.65 }
  button:enabled:hover, button.chosen, button:hover :global(svg),button.chosen :global(svg) { color:var(--gold) }
  button:enabled:hover { transform:scale(1.015) }
  button:enabled:active { transform:scale(.96) }
  .drop { position:absolute; inset:6px; filter:url(#liquid); opacity:0; transition:opacity .16s }
  .drop.active { opacity:1 }
  .drop:before { content:''; display:block; width:100%; height:var(--height); border-radius:8px; background:var(--accent); opacity:.52; transform:translateY(calc(var(--i) * 100%)) }
  @container (max-width: 980px) or (max-height: 510px) {
    nav { top:auto; left:50%; transform:translateX(-50%); bottom:calc(8px + var(--safe-bottom)); padding:4px; width:min(96%, 482px); flex-direction:row; --height:55px; border-radius:16px; background-color:var(--panel) }
    button { flex:1; width:auto; padding:0; font-size:10px; gap:5px; white-space:nowrap }
    button :global(svg) { width:20px; height:20px }
    .drop { display:none }
  }
  @container (max-width: 360px) { button { font-size:9px } }
  @container (max-height: 390px) { nav { display:none } }
</style>

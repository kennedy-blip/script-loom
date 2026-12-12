<script>
  import { spring } from 'svelte/motion';
  import Grip from '@lucide/svelte/icons/grip-vertical';
  import Up from '@lucide/svelte/icons/chevron-up';
  import Down from '@lucide/svelte/icons/chevron-down';
  import Plus from '@lucide/svelte/icons/plus';
  import { project } from '$lib/editor/project.svelte.js';
  import { openPanel, motion } from '$lib/studio.svelte.js';
  let { compact=false } = $props();
  let dragging=$state(null), over=$state(null), heading=$state(''), moved=$state('');
  let here=$derived(project.scenes.findLast(s=>s.start<=project.cursor));
  const offset=spring(0,motion);
  function move(from,to) {
    moved=project.scenes[from].id;
    project.reorder(from,to);
    const displacement=(from-to)*66;
    offset.set(displacement,{hard:true}); offset.set(0);
    dragging=null; over=null;
  }
  function add(e) {
    e.preventDefault();
    const text=heading.trim().toUpperCase();
    if (!text) return;
    const raw=(project.raw.trimEnd()+'\n\n.'+text.replace(/^\./,'')).trimStart();
    project.edit(raw,raw.length);project.seek(raw.length);openPanel();
  }
</script>
<div class="stack">
  <div class="between"><span class="label">{project.scenes.length} scenes</span><small>Drag to reorder</small></div>
  {#each project.scenes as scene,i (scene.id)}
    <div class="scene box row" role="group" aria-label={scene.heading} class:active={scene.id===here?.id} class:drop={over===i&&dragging!==i}
      style:translate={scene.id===moved?`0 ${$offset}px`:undefined}
      draggable="true" ondragstart={e=>{dragging=i;e.dataTransfer.setData('text/plain',String(i));}}
      ondragover={e=>{if (dragging!=null) { e.preventDefault(); over=i; }}}
      ondragend={()=>{dragging=null;over=null;}}
      ondrop={e=>{e.preventDefault();if(dragging!=null)move(dragging,i);}}>
      <Grip size={15}/>
      <button class="go fill" onclick={()=>project.navigate(scene)}>
        <span class="index">{String(i+1).padStart(2,'0')}</span>
        <div class="fill"><b>{scene.heading}</b><small>p. {scene.page} · {scene.characters.length} speaking {scene.characters.length===1?'role':'roles'}{scene.beat?` · ${scene.beat}`:''}</small>
          {#if !compact && scene.synopsis}<p class="hint">{scene.synopsis}</p>{/if}
        </div>
      </button>
      <div>
        <button class="icon" title="Move scene up" disabled={i===0} onclick={()=>move(i,i-1)}><Up size={15}/></button>
        <button class="icon" title="Move scene down" disabled={i===project.scenes.length-1} onclick={()=>move(i,i+1)}><Down size={15}/></button>
      </div>
    </div>
  {:else}
    <p class="hint">Write an INT. or EXT. heading to start a scene.</p>
  {/each}
</div>
{#if !compact}
  <form class="stack" onsubmit={add}>
    <label>New scene heading<input placeholder="INT. STUDIO - NIGHT" bind:value={heading}/></label>
    <button class="primary" disabled={!heading.trim()}><Plus size={16}/>Add scene</button>
  </form>
{/if}
<style>
  .scene { gap:6px; padding:8px; color:var(--muted); cursor:grab; transition:transform .26s cubic-bezier(.2,.88,.3,1.7),border-color .2s }
  .scene:hover { transform:scale(1.015) }
  .scene:active { transform:scale(.96) }
  .scene.active { border-color:color-mix(in srgb,var(--gold) 48%,transparent); background:var(--accent-tint) }
  .scene.drop { border-color:var(--gold) }
  .go { color:var(--text); justify-content:flex-start; text-align:left; padding:6px 4px; gap:10px }
  .index { font-variant-numeric:tabular-nums; color:var(--gold); font-size:12px }
  small { display:block; font-weight:400; margin-top:3px; font-size:11px }
  .hint { margin-top:6px }
  b { font-weight:600; font-size:12px; overflow-wrap:anywhere }
  .icon { display:flex; width:26px; height:24px }
</style>

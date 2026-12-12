<script>
  import Undo from '@lucide/svelte/icons/undo-2';
  import Redo from '@lucide/svelte/icons/redo-2';
  import Clapper from '@lucide/svelte/icons/clapperboard';
  import Text from '@lucide/svelte/icons/align-left';
  import User from '@lucide/svelte/icons/user-round';
  import Message from '@lucide/svelte/icons/message-square';
  import Arrow from '@lucide/svelte/icons/move-right';
  import Parens from '@lucide/svelte/icons/parentheses';
  import Center from '@lucide/svelte/icons/align-center';
  import Music from '@lucide/svelte/icons/music';
  import Chevron from '@lucide/svelte/icons/chevron-down';
  import Bold from '@lucide/svelte/icons/bold';
  import Italic from '@lucide/svelte/icons/italic';
  import Underline from '@lucide/svelte/icons/underline';
  import Columns from '@lucide/svelte/icons/columns-2';
  import Note from '@lucide/svelte/icons/message-square-plus';
  import Plus from '@lucide/svelte/icons/plus';
  import Minus from '@lucide/svelte/icons/minus';
  import Maximize from '@lucide/svelte/icons/maximize';
  import { ui,prefs,openPanel } from '$lib/studio.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { elements } from '$lib/editor/writing.js';
  let { type, select, format, dual, refocus, width } = $props();
  const icons = { scene_heading:Clapper, action:Text, character:User, dialogue:Message, transition:Arrow, parenthetical:Parens, centered:Center, lyrics:Music };
  let Current = $derived(icons[type] || Text);
  const zoom = delta => { prefs.zoom=delta===0?100:Math.max(60,Math.min(175,prefs.zoom+delta)); refocus(); };
</script>
<div class="bar glass" role="toolbar" aria-label="Screenplay formatting" style:--width="{width}px">
  <div class="group">
    <button class="icon" title="Undo (Ctrl+Z)" disabled={!project.history.length} onclick={()=>project.undo()}><Undo size={18}/></button>
    <button class="icon" title="Redo (Ctrl+Shift+Z)" disabled={!project.future.length} onclick={()=>project.undo(true)}><Redo size={18}/></button>
  </div>
  <div class="rule"></div>
  <div class="element" data-menu>
    <button class="choose" title="Script element (Tab)" aria-expanded={ui.menu==='element'} onclick={()=>ui.menu=ui.menu==='element'?'':'element'}>
      <Current size={17}/><span class="ellipsis">{elements[type]||'Action'}</span><Chevron size={14}/>
    </button>
    {#if ui.menu==='element'}
      <div class="popover glass options">
        {#each Object.entries(elements) as [key,name]}
          {@const Ico=icons[key]}
          <button class:selected={type===key} onclick={()=>select(key)}><Ico size={16}/>{name}</button>
        {/each}
      </div>
    {/if}
  </div>
  <div class="rule"></div>
  <div class="group format">
    {#each [[Bold,'Bold (Ctrl+B)','**'],[Italic,'Italic (Ctrl+I)','*'],[Underline,'Underline (Ctrl+U)','_']] as [Ico,label,mark]}
      <button class="icon" title={label} onclick={()=>format(mark)}><Ico size={18}/></button>
    {/each}
  </div>
  <div class="rule extra"></div>
  <div class="group extra">
    <button class="icon" title="Dual dialogue" onclick={dual}><Columns size={17}/></button>
    <button class="icon" title="Script notes" onclick={()=>openPanel('studio')}><Note size={18}/></button>
  </div>
  <div class="fill"></div>
  <div class="group zoom">
    <button class="icon" title="Zoom out" disabled={prefs.zoom<=60} onclick={()=>zoom(-10)}><Minus size={17}/></button>
    <button class="percent" title="Reset zoom" onclick={()=>zoom(0)}>{prefs.zoom}%</button>
    <button class="icon" title="Zoom in" disabled={prefs.zoom>=175} onclick={()=>zoom(10)}><Plus size={17}/></button>
  </div>
  <div class="rule last"></div>
  <button class="icon" title="Focus mode (Esc to exit)" onclick={()=>{ui.focus=true; refocus();}}><Maximize size={17}/></button>
</div>
<style>
  .bar { position:absolute; box-shadow:inset 0 1px var(--border),0 3px 12px #0002; top:calc(var(--head) + var(--safe-top) + var(--gap)); left:50%; translate:-50% 0; z-index:5; width:min(calc(100% - 28px),max(664px,var(--width))); height:var(--tools); display:flex; align-items:center; padding:0 11px; gap:12px; border-radius:13px; background-color:color-mix(in srgb,var(--glass) 94%, transparent); color:var(--sub) }
  .group { display:flex; align-items:center; gap:3px }
  .group.format { gap:5px }
  .bar .icon { height:32px; width:32px; color:var(--sub) }
  .bar .icon:enabled:hover { color:var(--text) }
  .element { position:relative }
  .choose { height:34px; padding:0 7px; font-weight:510; gap:9px; font-size:13px; color:var(--text); letter-spacing:-.015em; min-width:154px; justify-content:flex-start }
  .choose :global(svg:first-child) { color:var(--gold) }
  .choose :global(svg:last-child) { margin-left:auto; color:var(--muted) }
  .options { left:-6px; top:calc(100% + 10px); color:var(--text); max-height:60cqh; overflow:auto }
  .percent { min-width:45px; height:32px; font-size:12px; font-feature-settings:'tnum'; color:var(--text) }
  @container (max-width:750px) {
    .bar { padding:0 6px; width:calc(100% - 20px); gap:6px }
    .bar .icon { width:30px }
    .extra { display:none }
    .choose { min-width:135px; font-size:12px; padding:0 3px }
    .group,.group.format { gap:0 }
  }
  @container (max-width:555px) {
    .zoom,.last,.fill { display:none }
    .bar { justify-content:space-between; gap:0 }
  }
  @container (max-width:370px) { .choose { min-width:0; width:96px } .choose :global(svg:first-child) { display:none } .bar .icon { width:26px } }
</style>

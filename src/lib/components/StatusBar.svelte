<script>
  import Check from '@lucide/svelte/icons/cloud-check';
  import Warning from '@lucide/svelte/icons/cloud-off';
  import Clock from '@lucide/svelte/icons/clock-3';
  import Book from '@lucide/svelte/icons/book-open';
  import Keyboard from '@lucide/svelte/icons/keyboard';
  import { ui,openPanel,prefs } from '$lib/studio.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
</script>
<footer>
  <div class="row">
    <span class="row" title="Stored on this device">
      {#if ui.saved==='Saved locally'}<Check size={16}/>{:else}<Warning size={16}/>{/if}{ui.saved}
    </span>
    <div class="rule"></div>
    <span>Page {ui.page} of {project.plan.pages.length}</span><i></i>
    <span>{project.plan.wordCount.toLocaleString()} words</span><i></i>
    <span class="row"><Clock size={13}/>{Math.ceil(project.plan.wordCount/prefs.wpm)} min</span>
  </div>
  <div class="row">
    {#if project.record.sample}<button class="sample" title="Manage this excerpt in the vault" onclick={()=>openPanel('vault')}><Book size={14}/>Public Domain Screenplay Excerpt — delete anytime</button>{/if}
    {#if project.record.color!=='White'}<button onclick={()=>openPanel('revisions')}>{project.record.color} revision</button>{/if}
    <div class="rule"></div>
    <button class="icon" title="Keyboard shortcuts" onclick={()=>openPanel('help')}><Keyboard size={17}/></button>
  </div>
</footer>
<style>
  footer { z-index:3; position:absolute; left:0; bottom:0; width:100%; height:calc(var(--foot) + var(--safe-bottom)); padding:0 clamp(18px,2vw,36px) var(--safe-bottom); display:flex; justify-content:space-between; align-items:center; background:var(--bar); border-top:1px solid var(--border); font-size:11.5px; color:var(--sub); font-weight:450; backdrop-filter:var(--blur) }
  footer>div { gap:13px }
  .row span { gap:6px }
  .row span:first-child :global(svg) { color:var(--positive) }
  .rule { height:14px }
  i { width:3px; height:3px; border-radius:50%; background:var(--faint) }
  footer button { font-size:11.5px; font-weight:450; color:var(--muted); height:27px }
  .sample { padding:0 5px; gap:7px }
  .icon { margin-right:-6px }
  @container (max-width:980px) or (max-height:510px){ footer { display:none } }
</style>

<script>
  import Check from '@lucide/svelte/icons/check';
  import Restore from '@lucide/svelte/icons/history';
  import { project } from '$lib/editor/project.svelte.js';
  import { notice } from '$lib/studio.svelte.js';
  import { colors } from '$lib/editor/revisions.js';
  function revise(color) { project.setRevision(color); notice(`${color} pass started. Snapshot locked.`); }
</script>
<div class="stack">
  <div class="label">Production pass</div>
  <div class="cards">
    {#each Object.entries(colors) as [name,color]}
      <button style:background={color} class:current={name===project.record.color} onclick={()=>{if(name!==project.record.color)revise(name);}}>
        {#if name===project.record.color}<Check size={15}/>{/if}{name}
      </button>
    {/each}
  </div>
  <p class="hint">A new color locks the current pages. Changes in that pass get an asterisk in the right margin. White returns to original paper.</p>
</div>
<button class="btn" onclick={()=>revise(project.record.color)}>Save {project.record.color} snapshot</button>
<div class="stack">
  <div class="label">Locked snapshots · {project.revisions.length}</div>
  {#each project.revisions as rev}
    <div class="between box">
      <div>
        <h4 class="row"><i style:background={colors[rev.color]}></i>{rev.color} · {rev.pages.length} pages</h4>
        <small>{new Date(rev.timestamp).toLocaleString()}</small>
      </div>
      <button class="btn" onclick={()=>project.restore(rev)}><Restore size={15}/>Restore</button>
    </div>
  {:else}<small>Start a pass or lock a snapshot to keep an earlier draft.</small>{/each}
</div>
<style>
  .cards { display:grid; grid-template-columns:repeat(3,1fr); gap:10px }
  .cards button { height:68px; color:#202128; font-size:13px; font-weight:640; border-radius:9px; box-shadow:inset 0 -4px #0001; gap:3px }
  .cards button.current { outline:2px solid var(--gold); outline-offset:2px }
  i { width:11px; height:11px; border-radius:50% }
</style>

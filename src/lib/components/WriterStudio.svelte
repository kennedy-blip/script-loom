<script>
  import { project } from '$lib/editor/project.svelte.js';
  import { notice, openPanel } from '$lib/studio.svelte.js';
  import { sourceRange } from '$lib/editor/writing.js';
  import Note from '@lucide/svelte/icons/message-square-plus';
  let source=$state(project.raw), note=$state('');
  const range=sourceRange(project.raw,project.cursor);
  function save() {
    project.edit(source, Math.min(source.length,project.cursor));
    project.seek(project.cursor);
    openPanel(); notice('Fountain source applied.');
  }
  function add() {
    if (!note.trim()) return;
    source=source.slice(0,range.end)+' [['+note.trim().replaceAll(']]','')+']]'+source.slice(range.end);
    save();
  }
</script>
<div class="stack">
  <div class="label">{project.record.title}</div>
  <div class="row"><button class="btn fill" onclick={()=>openPanel('title')}>Title page</button><button class="btn fill" onclick={()=>openPanel('revisions')}>Revisions</button></div>
</div>
<div class="stack">
  <h3>Script notes</h3>
  <small class="ellipsis">{range.text || 'Current line'}</small>
  <div class="row"><input aria-label="New note" placeholder="Add a private note to this line…" bind:value={note} onkeydown={e=>{if(e.key==='Enter')add();}}/><button class="btn" title="Add note" onclick={add} disabled={!note.trim() || project.raw!==source}><Note size={16}/></button></div>
  {#each project.plan.tokens.filter(t=>t.type==='note') as t}
    <button class="box" onclick={()=>{project.seek(project.plan.starts[t.line]); openPanel();}}>{t.text}</button>
  {/each}
</div>
<div class="stack">
  <div class="between"><h3>Fountain source</h3><button class="btn" onclick={()=>openPanel('help')}>Shortcuts</button></div>
  <textarea class="source" aria-label="Fountain source" rows="15" spellcheck="false" bind:value={source}></textarea>
  <small>Use [[notes]] for annotations and /* … */ to omit text. A caret after a second character cue pairs the dialogue.</small>
  <button class="primary" onclick={save} disabled={source===project.raw}>Apply source</button>
</div>
<style>
  textarea.source { font:14px/1.38 'Courier Prime',monospace }
</style>

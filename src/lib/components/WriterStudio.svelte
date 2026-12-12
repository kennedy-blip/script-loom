<script>
  import { project } from '$lib/editor/project.svelte.js';
  import { notice, openPanel } from '$lib/studio.svelte.js';
  import { sourceRange, dialoguePairs, pairSpeech } from '$lib/editor/writing.js';
  import Note from '@lucide/svelte/icons/message-square-plus';
  import Grip from '@lucide/svelte/icons/grip-vertical';
  let dragged=$state(null);
  let cues=$derived(dialoguePairs(project.plan));
  function toggle(cue) {
    if (cue?.partner==null || source!==project.raw) return;
    const [raw,at]=pairSpeech(project.plan,cue.line);
    project.edit(raw,at);project.seek(at);
    source=raw;
  }
  let source=$state(project.raw), note=$state('');
  let range=$derived(sourceRange(project.raw,project.cursor));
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
{#if cues.length>1}
  <details class="box">
    <summary>Dual dialogue</summary>
    <div class="stack cues">
      <small>Drag a cue onto its neighbor or tap Pair to print both speeches side by side. An action or scene break separates them.</small>
      {#each cues as cue,i}
        {@const next=cues[i+1]}
        <div class="between cue" role="group" aria-label={cue.name} draggable={source===project.raw}
          ondragstart={e=>{dragged=cue.line;e.dataTransfer.setData('text/plain',cue.name);}}
          ondragover={e=>{if(dragged!=null && (cue.partner===dragged || next?.line===dragged&&next?.partner===cue.line))e.preventDefault();}}
          ondrop={e=>{e.preventDefault();if(dragged!=null)toggle(cue.partner===dragged?cue:next?.line===dragged&&next?.partner===cue.line?next:null);dragged=null;}}
          ondragend={()=>dragged=null}>
          <Grip size={14}/><div class="fill ellipsis"><b>{cue.name}</b><small class="ellipsis">{project.plan.source[cue.line+1]??''}</small></div>
          {#if cue.partner!=null}<button disabled={source!==project.raw} class="btn" class:selected={cue.paired} onclick={()=>toggle(cue)}>{cue.paired?'Separate':'Pair'}</button>{/if}
        </div>
      {/each}
    </div>
  </details>
{/if}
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
  summary { cursor:pointer; font-weight:580; font-size:13px }
  .cue { font-size:12px; cursor:grab; border-top:1px solid var(--border); padding-top:12px }
  .cue small { display:block }
  .cues { padding-top:14px }
  textarea.source { font:14px/1.38 'Courier Prime',monospace }
</style>

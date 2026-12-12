<script>
  import { project } from '$lib/editor/project.svelte.js';
  import { notice, openPanel } from '$lib/studio.svelte.js';
  const labels={ title:'Screenplay title',author:'Written by',source:'Source material',contact:'Contact information',copyright:'Copyright notice' };
  let values=$state({ ...Object.fromEntries(Object.keys(labels).map(k=>[k,project.record[k] || ''])), includeTitle:project.record.includeTitle??true });
  function save(e) {
    e.preventDefault();
    values.title=values.title.trim()||'Untitled screenplay';
    project.update($state.snapshot(values));
    openPanel(); notice('Title page saved.');
  }
</script>
<div class="title-card">
  <b>{values.title.toUpperCase()}</b>
  {#if values.author}<span>Written by<br/>{values.author}</span>{/if}
  {#if values.source}<span>{values.source}</span>{/if}
</div>
<form class="stack" onsubmit={save}>
  {#each Object.entries(labels) as [key,label]}
    <label>{label}
      {#if key==='contact'}<textarea rows="2" bind:value={values[key]}></textarea>
      {:else}<input bind:value={values[key]} maxlength="200"/>{/if}
    </label>
  {/each}
  <label class="row"><input type="checkbox" bind:checked={values.includeTitle}/>Include a title page in PDF and Fountain exports</label>
  <button class="primary" type="submit">Save title page</button>
</form>
<style>
  .title-card { display:grid; text-align:center; gap:10px; padding:30px 20px; color:var(--ink); background:var(--paper); font:14px/1.3 'Courier Prime',monospace; border-radius:6px; overflow-wrap:anywhere }
  b { text-decoration:underline }
</style>

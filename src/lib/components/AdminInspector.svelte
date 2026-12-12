<script>
  import { onMount } from 'svelte';
  import { ui } from '$lib/studio.svelte.js';
  import Refresh from '@lucide/svelte/icons/refresh-cw';
  import { runVectors, same } from '$lib/engines/parity.js';
  let { pages = [], speech = {}, queue = [] } = $props();
  const names = { fountain:'Fountain AST', pagination:'Pagination', prompter:'Speech tracker', beats:'Beat structure' };
  let tests = $state([]), python = $state(null), audit = $state(null), running = $state(false);
  async function json(path) {
    try {
      const response = await fetch(path, { cache:'no-store', signal: AbortSignal.timeout(5000) });
      if (response.ok) return await response.json();
    } catch { /* Offline: local tests still run. */ }
    return null;
  }
  async function run() {
    running = true;
    tests = runVectors();
    [python, audit] = await Promise.all([json('/api/parity'), json('/source-audit.json')]);
    running = false;
  }
  onMount(()=>{ run(); });
</script>
<div class="between">
  <div><h3>Runtime parity</h3><small>Golden vectors · JS vs. Python {python?.version || ''}</small></div>
  <button class="btn" disabled={running} onclick={run}><Refresh size={15}/>{running?'Running…':'Run again'}</button>
</div>
<div class="stack box">
  <div class="grid label"><span>Engine</span><span>JS (μs)</span><span>Py (μs)</span><span>Result</span></div>
  {#each tests as { key, value, micros, pass }}
    {@const matched = pass && same(value,python?.values?.[key])}
    <div class="grid">
      <span>{names[key]}</span><span>{micros.toFixed(1)}</span><span>{python?.micros?.[key]?.toFixed(1)??'—'}</span>
      <strong class:ok={matched} class:danger={!pass || (python&&!matched)}>{running?'…':!pass?'Fail':!python?'JS only':matched?'Match':'Differ'}</strong>
    </div>
  {/each}
  {#if !python && !running}<small>Python endpoint unavailable. Only the local golden tests ran.</small>{/if}
</div>
{#if audit}
  <div class="between"><div><h3>Source audit</h3><small>{audit.files} files · {new Date(audit.scannedAt).toLocaleString()}</small></div><b class:ok={!audit.violations.length}>{audit.violations.length?`${audit.violations.length} violations`:'0.0% TypeScript'}</b></div>
{/if}
<div class="stack">
  <h3>Levenshtein window</h3>
  <div class="box stack">
    <div class="row words">{#each speech.buffer || [] as word}<kbd>{word}</kbd>{:else}<small>Waiting for speech input</small>{/each}</div>
    <small>Index {speech.k??'—'} · Cost {speech.cost?.toFixed(4)??'—'} · {speech.ms?.toFixed(3)??'—'} ms</small>
  </div>
</div>
<div class="stack">
  <h3>Pagination · 55 lines</h3>
  <small>Last local save: {ui.saveMs?.toFixed(2)??'—'} ms · Worker analysis: {ui.workerMs?.toFixed(2)??'—'} ms</small>
  <div class="metrics scroll">
    {#each pages as page}<div class="between"><small>Page {page.number}</small><progress max="55" value={page.used}></progress><small>{page.used} / 55</small></div>{/each}
  </div>
</div>
<div class="stack">
  <h3>IndexedDB sync queue · {queue.length}</h3>
  {#each queue as entry}<small>{entry.id} · {entry.attempts} retries · {new Date(entry.next).toLocaleString()}</small>{:else}<small>No pending uploads.</small>{/each}
</div>
<style>
  .grid { display:grid; grid-template-columns:1.4fr .8fr .8fr .7fr; align-items:center; font-variant-numeric:tabular-nums; gap:4px; font-size:12px }
  .grid.label { font-size:10px }
  .ok { color:var(--positive) }
  .words { flex-wrap:wrap }
  .metrics { max-height:152px }
  progress { flex:1; height:6px }
  @container (max-width:455px) { .grid { font-size:10px } .grid.label { letter-spacing:0 } }
</style>

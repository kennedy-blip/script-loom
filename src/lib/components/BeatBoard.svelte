<script>
  import { project } from '$lib/editor/project.svelte.js';
  import { beats,analyzeBeats } from '$lib/engines/beatStructure.js';
  import SceneNavigator from './SceneNavigator.svelte';
  let tab=$state('Beats'), dragging=$state(''), over=$state('');
  let pages=$derived(project.plan.pages.length);
  let report=$derived(analyzeBeats(project.scenes,pages));
  let board=$derived(beats.map((b,i)=>({ ...b,i,
    scene:project.scenes.find(s=>s.beat===b.name), point:report.points.find(p=>p.beat===b.name) })));
  let sites=$derived([...new Set(project.scenes.map(s=>s.location))]);
  const spot=(i,percent=100)=>{
    const angle=i*Math.PI*2/15-Math.PI/2;
    return [100+percent*.82*Math.cos(angle),100+percent*.82*Math.sin(angle)];
  };
  function tag(name,id) {
    for(const s of project.scenes) {
      if (s.id===id) project.setScene(id,{beat:name});
      else if (s.beat===name) project.setScene(s.id,{beat:''});
    }
    dragging=over='';
  }
</script>
<div class="box radar row">
  <svg viewBox="0 0 200 200" role="img" aria-label="Beat pacing radar, actual versus target">
    {#each [25,50,75,100] as r}<polygon points={beats.map((_,i)=>spot(i,r)).join(' ')}/>{/each}
    {#each board as {i}}<line x1="100" y1="100" x2={spot(i)[0]} y2={spot(i)[1]}/>{/each}
    <polygon class="target" points={beats.map((b,i)=>spot(i,(b.min+b.max)/2)).join(' ')}/>
    <polygon class="actual" points={board.map(b=>spot(b.i,b.point?.actual??0)).join(' ')}/>
    {#each board as {i,point,name}}
      {#if point}<circle cx={spot(i,point.actual)[0]} cy={spot(i,point.actual)[1]} r="3"><title>{name} · p. {point.page}</title></circle>{/if}
      <text x={spot(i,114)[0]} y={spot(i,114)[1]}>{i+1}</text>
    {/each}
  </svg>
  <div class="stack fill">
    <span class="label">Pacing variance · σ</span>
    <strong>{report.points.length?report.sigma.toFixed(2)+'%':'—'}</strong>
    <p class="hint">{report.rating}</p>
    <small>{report.points.length} of 15 tagged · {pages} pages</small>
    <div class="row legend"><i></i>Target<i></i>Actual</div>
  </div>
</div>
<div class="tabs row">
  {#each ['Beats','Stripboard','Breakdown'] as key}<button class="fill" class:selected={tab===key} onclick={()=>tab=key}>{key}</button>{/each}
</div>
{#if tab==='Beats'}
  <div class="stack">
    <h3>Save the Cat! · 15 beats</h3>
    <small>Assign a scene to each beat. The bar shows the target window; the dot marks actual page placement.</small>
    <div class="strips scroll">
      {#each project.scenes as s}
        <button class="btn" title={s.heading} draggable="true" ondragstart={e=>{e.dataTransfer.setData('text/plain',s.id);dragging=s.id;}} ondragend={()=>{dragging=over='';}} onclick={()=>project.navigate(s)}>{s.order+1} · {s.location}</button>
      {/each}
    </div>
  </div>
  <div class="stack">
    {#each board as {name,min,max,i,point,scene}}
      <div class="box stack beat" class:over={over===name} role="group" aria-label={name}
        ondragover={e=>{if(dragging){e.preventDefault();over=name;}}} ondrop={e=>{e.preventDefault();if(dragging)tag(name,dragging);}}>
        <div class="between">
          <h4><span class="accent">{String(i+1).padStart(2,'0')}</span> &nbsp;{name}</h4>
          <small>{min}{min!==max?'–'+max:''}%</small>
        </div>
        <div class="track">
          <div class="zone" style:left="{min}%" style:width="{Math.max(.45,max-min)}%"></div>
          {#if point}<i style:left="{point.actual}%"></i>{/if}
        </div>
        <div class="row">
          <select aria-label="Assign {name}" value={scene?.id??''} onchange={e=>tag(name,e.currentTarget.value)}>
            <option value="">Assign a scene…</option>
            {#each project.scenes as item}<option value={item.id}>{item.order+1}. {item.heading}</option>{/each}
          </select>
          {#if point}<small class="accent">p. {point.page} · {point.delta>0?'+':''}{point.delta.toFixed(1)}%</small>{/if}
        </div>
      </div>
    {/each}
  </div>
{:else if tab==='Stripboard'}
  <SceneNavigator compact/>
{:else}
  <div class="box stack">
    <h3>Production breakdown</h3>
    {#each ['INT','EXT','I/E','DAY','NIGHT','DUSK','DAWN'] as key}
      <div class="between"><span class="label">{key}</span><strong>{project.scenes.filter(s=>s.setting===key||s.time.toUpperCase().includes(key)).length}</strong></div>
    {/each}
    <hr/><div class="between"><span>Speaking characters</span><b>{project.characters.length}</b></div>
  </div>
  <div class="stack"><h3>Location index</h3>
    {#each sites as site}
      <div class="box stack"><h4>{site}</h4>
        {#each project.scenes.filter(s=>s.location===site) as s}
          <button class="between" onclick={()=>project.navigate(s)}><small>Scene {s.order+1} · {s.time} · {s.characters.length} roles</small><small>p. {s.page}</small></button>
        {/each}
      </div>
    {/each}
  </div>
{/if}
<style>
  .radar { gap:20px; padding:14px; background:linear-gradient(135deg,var(--control),var(--input)) }
  .radar svg { width:48%; max-width:206px; fill:none; stroke:var(--border); stroke-width:1 }
  .radar .target { stroke:#82b1f0; fill:#76aaff14; stroke-dasharray:3 2; stroke-width:1.6 }
  .actual { stroke:var(--gold); fill:var(--accent-tint); stroke-width:1.6 }
  circle { fill:var(--gold); stroke:none }
  text { fill:var(--sub); font:8px 'Inter Variable',sans-serif; stroke:none; text-anchor:middle; dominant-baseline:middle }
  .radar .stack { gap:7px }
  .radar strong { color:var(--gold); font-size:31px; letter-spacing:-.04em; line-height:1.1 }
  .legend { font-size:11px; color:var(--sub); gap:6px }
  .legend i { width:8px; height:8px; border-radius:50%; background:#82b1f0 }
  .legend i+i { background:var(--gold); margin-left:7px }
  .tabs { padding:4px; border-radius:12px; background:var(--input); border:1px solid var(--border); gap:2px }
  .tabs button { padding:9px 0; font-size:12px }
  .track { position:relative; height:4px; margin:3px; background:var(--hover); border-radius:6px }
  .track i,.zone { position:absolute; top:50%; translate:0 -50%; background:#82b1f0; height:6px; border-radius:3px }
  .track i { width:10px; height:10px; background:var(--gold); border-radius:50%; translate:-50% -50% }
  .strips { display:flex; gap:8px; padding-bottom:6px }
  .strips button { font-size:10px; cursor:grab; padding:5px 8px; min-height:30px }
  small.accent { flex-shrink:0; font-size:11px }
  .beat.over { border-color:var(--gold) }
  .beat select { font-size:12px }
  @container (max-width:520px) { .radar { gap:10px; padding:10px } .radar strong { font-size:24px } .radar small,.hint { font-size:10px } }
</style>

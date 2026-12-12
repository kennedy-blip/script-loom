<script>
  import { project } from '$lib/editor/project.svelte.js';
  import { prefs,openPanel } from '$lib/studio.svelte.js';
  import Read from '@lucide/svelte/icons/audio-lines';
  const palette=['#ffb84c','#8fb7ff','#9ed4bd','#ed8b7c','#b799f5','#e2ce8b'];
  let total=$derived(project.characters.reduce((n,c)=>n+c.words,0));
  let cast=$derived.by(()=>{
    let cursor=0;
    return [...project.characters].sort((a,b)=>b.words-a.words).map((actor,i)=>{
      const start=cursor,percent=100*actor.words/(total||1);
      cursor+=percent;
      return {...actor,start,percent,color:palette[i%palette.length]};
    });
  });
  const time=n=>{const s=Math.round(n*60/prefs.wpm);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
</script>
{#if cast.length}
  <div class="box between">
    <div class="stack"><span class="label">Dialogue</span><h2>{total} words</h2><small>{time(total)} at {prefs.wpm} WPM</small></div>
    <div class="pie" style:background={'conic-gradient('+cast.map(c=>`${c.color} ${c.start}% ${c.start+c.percent}%`).join(',')+')'}><span>{cast.length} roles</span></div>
  </div>
  {#each cast as c}
    <div class="stack" style:--tint={c.color}>
      <div class="between"><h4 class="row"><i></i>{c.name}</h4><b>{c.percent.toFixed(1)}%</b></div>
      <div class="track"><div style:width="{c.percent}%"></div></div>
      <small>{c.lines} lines · {c.words} words · {time(c.words)} speaking · {c.scenes.length} scenes</small>
    </div>
  {/each}
  <button class="primary" onclick={()=>openPanel('read')}><Read size={17}/>Open table read</button>
{:else}
  <p class="hint">Add a character cue followed by dialogue. Speaking time and dialogue shares will appear here.</p>
{/if}
<style>
  .box { padding:20px }
  .pie { width:126px; aspect-ratio:1; border-radius:50%; display:grid; place-items:center }
  .pie span { width:75%; aspect-ratio:1; border-radius:50%; display:grid; place-items:center; background:var(--room); font-weight:590; font-size:12px }
  .track { height:5px; background:var(--hover); border-radius:6px }
  .track div { height:100%; background:var(--tint); border-radius:6px }
  i { width:9px; height:9px; border-radius:50%; background:var(--tint) }
  b { font-size:13px; font-variant-numeric:tabular-nums }
</style>

<script>
  import { project } from '$lib/editor/project.svelte.js';
  import { colors } from '$lib/editor/revisions.js';
  import { column, richText } from '$lib/editor/writing.js';
  let { page, narrow, fullHeight, rows, start, end, cursor, focus, onpick, revision = null, changed = new Set() } = $props();
  let scenes = $derived(new Map(project.scenes.map(s=>[s.line,s.order+1])));
  const special = ['character','continued','scene_heading','transition'];
</script>
<div class="paper" style:--tint={revision?colors[revision.color]:null} class:narrow style:height="{fullHeight}px" role="group" aria-label="Page {page.number}" data-page={page.number} onpointerdown={onpick} onpointerup={onpick}>
  <div class="number">{page.number}.</div>
  {#if revision}<div class="revision">{revision.color} · {new Date(revision.timestamp).toLocaleDateString()}</div>{/if}
  {#each rows as row}
    {@const active = row.points.length > 0 && cursor>=row.start && cursor<=row.end}
    {@const slug = row.type==='scene_heading'}
    <div class="line" class:compressed={row.compressed} style:top="{96+(row.row-1)*(864/55)}px" class:slug class:active class:upper={special.includes(row.type)}>
      {#if slug && row.offset===0 && scenes.get(row.line)}<span class="scene-number">{project.plan.tokens[row.index].number || scenes.get(row.line)}</span>{/if}
      <span class="ink" style:left="{row.col*9.6}px">{#each richText(row,start,end) as run}<span class={run.style}>{run.text}</span>{/each}</span>
      {#if active && focus && start===end}
        <span class="caret" style:left="{(row.col+column(row,cursor))*9.6}px"></span>
        {#if !row.text && project.raw===''}<span class="example">INT. LOCATION - DAY</span>{/if}
      {/if}
      {#if revision && changed.has(row.line)}<span class="star">*</span>{/if}
    </div>
  {/each}
</div>
<style>
  .paper { position:relative; width:816px; height:1056px; background:var(--tint,var(--paper)); color:var(--ink); font-family:'Courier Prime','Courier New',monospace; font-size:12pt; line-height:1; font-weight:400; border-radius:5px; box-shadow:0 4px 38px #0005,0 1px 3px #0004,inset 0 0 0 1px #0001; overflow:hidden; cursor:text; user-select:none; -webkit-user-select:none; transform-origin:left top; transform:scale(var(--scale)); touch-action:pan-x pan-y; font-kerning:none; white-space:pre; letter-spacing:0; -webkit-font-smoothing:auto }
  .compressed { transform-origin:144px 0; transform:scaleX(.7) }
  .narrow .number { right:270px; top:36px }
  .narrow .revision { top:36px }
  .narrow .star { right:256px }
  .narrow .active:before { left:130px; width:425px }
  .paper:has(.revision) { color:#17181b }
  .paper:before { content:''; position:absolute; inset:0; opacity:.035; pointer-events:none; background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 110 110' width='110' height='110' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.88' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath filter='url(%23n)' opacity='.9' d='M0 0h110v110H0z'/%3E%3C/svg%3E") }
  .number,.revision { position:absolute; top:44px; right:88px; font-weight:400 }
  .revision { right:auto; left:144px; font-size:13px }
  .line { position:absolute; left:0; width:100%; height:16px; pointer-events:none }
  .upper { text-transform:uppercase }
  .slug,.bold,.both { font-weight:700 }
  .ink { position:absolute; top:0 }
  .active:before { content:''; position:absolute; top:-5px; height:23px; left:123px; width:606px; border-radius:2px; background:linear-gradient(90deg,var(--accent-tint),color-mix(in srgb,var(--accent) 4%,transparent)); border-left:3px solid var(--accent) }
  .scene-number { position:absolute; right:726px; color:color-mix(in srgb,currentColor 58%,transparent); font-weight:400 }
  .caret { position:absolute; width:2px; height:18px; top:-3px; background:#e69512; animation:pulse 1.2s ease infinite }
  .example { position:absolute; left:144px; opacity:.32 }
  .star { position:absolute; right:50px; font-weight:bold }
  .italic,.both { font-style:italic }
  .underline { text-decoration:underline }
  .marked { background:var(--selection) }
  @keyframes pulse { 0%,45%,100% { opacity:1 } 70%,80% { opacity:.35 } }
</style>

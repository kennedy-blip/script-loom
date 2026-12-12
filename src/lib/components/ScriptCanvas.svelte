<script>
  import { tick, onMount, untrack } from 'svelte';
  import Minimize from '@lucide/svelte/icons/minimize';
  import { project as doc } from '$lib/editor/project.svelte.js';
  import { ui, prefs, notice } from '$lib/studio.svelte.js';
  import { advance, changeElement, column, cycle, decorate, findRow, pocketRows, rowsFor, sourceRange } from '$lib/editor/writing.js';
  import { revisionMarks } from '$lib/editor/revisions.js';
  import PageView from './PageView.svelte';
  import ElementBar from './ElementBar.svelte';
  import StatusBar from './StatusBar.svelte';
  let input, viewport, width=$state(1200), height=$state(820), scroll=$state(0);
  let start=$state(0), end=$state(0), focus=$state(false), anchor=$state(null), dragging=false;
  let cursor=$derived(doc.cursor);
  let narrow=$derived(width<620);
  let scale=$derived(Math.min(1, (width-(width>980&&!ui.focus?260:24))/(narrow?444:816))*prefs.zoom/100);

  let pageWidth=$derived((narrow?444:816)*scale);
  let plan=$derived(doc.plan);
  let sheets=$derived.by(()=>{
    let top=0;
    return plan.pages.map(page=>{
      const lines=rowsFor(page,plan);
      const {rows,extra}=narrow?pocketRows(lines):{rows:lines,extra:0};
      const size=(1056+extra*(864/55))*scale;
      const sheet={rows,top,height:size};
      top+=size+24;
      return sheet;
    });
  });
  let pageRows=$derived(sheets.map(sheet=>sheet.rows));
  let allRows=$derived(pageRows.flat().filter(row=>row.points.length));
  let active=$derived(findRow(allRows,cursor));
  let type=$derived(active?.type || doc.suggested?.type || 'action');
  let phoneFocus = false;
  let savedId;
  let lastIndex = -1;
  let revision=$derived(doc.record.color!=='White' ? doc.activeRevision : null);
  let changed=$derived.by(()=>{
    if (!revision) return new Set();
    const lines=revision.raw.split('\n');
    return revisionMarks(lines,plan.source);
  });

  function refocus(force = true) {
    if (!input || ui.drawer || ui.mode!=='write') return;
    if (force || !matchMedia('(pointer:coarse)').matches || phoneFocus) input.focus({preventScroll:true});
    input.value=doc.raw;
    input.setSelectionRange(start,end,cursor===start?'backward':'forward');
  }
  function position(a,b=a,center=false,force=true) {
    start=Math.min(a,b); end=Math.max(a,b); doc.cursor=b;
    refocus(force);
    if (center) reveal(true);
  }
  function reveal(center=false) {
    if (!viewport || !active) return;
    const index=pageRows.findIndex(rows=>rows.includes(active));
    const y=sheets[index].top + (96+(active.row-1)*864/55)*scale;
    const x=(active.col*9.6 + column(active,cursor)*9.6 - (narrow?124:0))*scale;
    if (y>viewport.scrollTop+height-65 || y<viewport.scrollTop+15 || (center&&index>0)) {
      viewport.scrollTop=Math.max(0,y-height*.42);
    }
    if (x>viewport.scrollLeft+width-24) viewport.scrollLeft=x-width+64;
    if (x<viewport.scrollLeft+16) viewport.scrollLeft=x-32;
  }
  $effect(()=>{
    const open = !ui.drawer && !ui.menu && ui.mode==='write';
    const id=doc.id, jump=doc.jump;
    if (!open) return;
    untrack(()=>{
      if (savedId!==id || (jump && jump.id===id)) {
        if (savedId!==id) viewport.scrollTop=0;
        savedId=id;
        const pos=jump?.id===id ? jump.pos : doc.cursor;
        position(pos,pos,jump?.center,false);
        doc.jump=null;
      } else refocus(false);
    });
  });
  $effect(()=>{
    plan; scale;
    untrack(()=>{ if (ui.mode==='write'&&!ui.drawer) tick().then(()=>reveal()); });
  });
  $effect(()=>{
    ui.page=Math.max(1,sheets.findLastIndex(sheet=>sheet.top<=scroll+height*.34)+1);
  });
  onMount(()=>{ if (input) {input.value=doc.raw;position(doc.cursor,doc.cursor,false,false);} });

  function update(raw,pos,pending=null) {
    doc.edit(raw,pos,pending);
    position(pos);
  }
  function readInput(event) {
    let raw=input.value, pos=input.selectionEnd;
    if (!event.isComposing && event.inputType==='insertText' && (prefs.preset==='Guided Scribe' || type==='character')) {
      const l=sourceRange(raw,pos);
      if (type==='character' || (prefs.preset==='Guided Scribe' && (type==='scene_heading'||/^(?:int|ext)\./i.test(l.text)))) {
        raw=raw.slice(0,l.start)+l.text.toUpperCase()+raw.slice(l.end);
      }
    }
    const l = sourceRange(raw,pos);
    const pending = !l.text.trim() ? {type: l.start?'action':'scene_heading',line:l.line}:
      type==='parenthetical' && l.text.startsWith('(') ? {type,line:l.line}:null;
    update(raw,pos,pending);
  }
  function select(key) {
    ui.menu='';
    update(...changeElement(doc.raw,cursor,key));
  }
  function format(mark) { update(...decorate(doc.raw,start,end,mark)); }
  function dual() {
    const line=active?.line??0;
    const cues=plan.tokens.filter(t=>t.type==='character'&&t.line<=line);
    if (cues.length<2 || plan.tokens.some(t=>t.type==='scene_heading'&&t.line>cues.at(-2).line&&t.line<=line)) return notice('Place the cursor in the second speech of a pair.');
    const at=cues.at(-1).line, text=plan.source[at], offset=plan.starts[at];
    const replacement=text.endsWith('^')?text.replace(/\s*\^$/,''):text+' ^';
    update(doc.raw.slice(0,offset)+replacement+doc.raw.slice(offset+text.length),cursor+replacement.length-text.length);
  }
  function move(e) {
    const right=e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='End';
    const row=active || allRows.find(r=>r.start>=cursor) || allRows.at(-1);
    if (!row) return;
    const index=allRows.indexOf(row);
    const adjacent=allRows[index+(right?1:-1)];
    let col=column(row,cursor);
    let to;
    if (e.key==='Home' || e.key==='End') to=right?row.points.at(-1):row.points[0];
    else if (e.key==='ArrowUp'||e.key==='ArrowDown') {
      if (lastIndex!==-1) col=lastIndex;
      lastIndex=col;
      to=adjacent?.points[Math.min(col,adjacent.points.length-1)];
    } else {
      if (start!==end&&!e.shiftKey) to=right?end:start;
      else to=row.points[col+(right?1:-1)] ?? (right?adjacent?.points[0]:adjacent?.points.at(-1));
    }
    to??=right?doc.raw.length:0;
    position(e.shiftKey?(cursor===start?end:start):to,to);
    reveal();
  }
  function keydown(e) {
    if (e.isComposing || ui.drawer || ui.mode!=='write') return;
    const mod=e.metaKey||e.ctrlKey;
    const key=e.key.toLowerCase();
    if (!['arrowup','arrowdown'].includes(key)) lastIndex=-1;
    if (mod && ['z','y','b','i','u','a','s'].includes(key)) {
      e.preventDefault();
      if (key==='z'||key==='y') doc.undo(e.shiftKey||key==='y');
      if (key==='a') position(0,doc.raw.length);
      if (key==='s') notice(ui.saved);
      if ('biu'.includes(key)) format(({b:'**',i:'*',u:'_'})[key]);
    } else if (key==='tab') {
      e.preventDefault();
      const i=cycle.indexOf(type);
      select(cycle[(Math.max(i,0)+(e.shiftKey?-1:1)+cycle.length)%cycle.length]);
    } else if (key==='enter') {
      e.preventDefault();
      const source=sourceRange(doc.raw,cursor);
      const caps=type==='action' && !e.shiftKey && /^[A-Z][A-Z0-9 .'-]*(?:\([^)]+\))?\s*\^?$/.test(source.text) && !source.text.endsWith('.');
      if (caps && start===end && cursor===source.end) {
        const raw=doc.raw.slice(0,source.start)+'@'+doc.raw.slice(source.start);
        update(...advance(raw,start+1,end+1,'character',false));
      } else update(...advance(doc.raw,start,end,type,e.shiftKey));
    } else if (!mod&&!e.altKey&&['arrowleft','arrowright','arrowup','arrowdown','home','end'].includes(key)) {
      e.preventDefault();move(e);
    } else if (key==='backspace' && start===end && cursor===active?.start && doc.raw.slice(cursor-2,cursor)==='\n\n') {
      e.preventDefault();update(doc.raw.slice(0,cursor-2)+doc.raw.slice(cursor),cursor-2);
    }
  }
  function syncSelection() {
    if (!input || input!==document.activeElement || input.value!==doc.raw) return;
    start=input.selectionStart; end=input.selectionEnd;
    doc.cursor=input.selectionDirection==='backward'?start:end;
  }
  function pick(e) {
    const paper=e.target.closest?.('.paper');
    if (!paper || !viewport.contains(paper)) return;
    const rect=paper.getBoundingClientRect();
    let x=(e.clientX-rect.left)/scale/9.6;
    const y=( (e.clientY-rect.top)/scale - 96 - 6)/(864/55)+1;
    let best=Infinity, row=null;
    for (const r of pageRows[Number(paper.dataset.page)-1]) {
      if (!r.points.length) continue;
      const at=r.compressed ? 15+(x-15)/.7 : x;
      const dist=Math.abs(y-r.row)*100+Math.max(0,r.col-at,at-r.col-r.points.length);
      if (dist<best) { best=dist; row=r; }
    }
    if (!row) return;
    if (row.compressed) x=15+(x-15)/.7;
    const point=row.points[Math.max(0, Math.min(row.points.length-1,Math.round(x-row.col)))];
    if (e.type==='pointerdown') {
      if (e.button!==0) return;
      phoneFocus=true;
      if (e.pointerType!=='touch') e.preventDefault();
      dragging=e.pointerType==='mouse';
      lastIndex=-1;
      anchor=e.shiftKey?start:point;
      if (e.detail>=3) return position(row.start,row.end);
      if (e.detail===2) {
        const before=doc.raw.slice(0,point).match(/[^\s]*$/)[0];
        const after=doc.raw.slice(point).match(/^[^\s]*/)[0];
        return position(point-before.length,point+after.length);
      }
    }
    position(anchor??point,point);
  }
  function auto(text) {
    const range = sourceRange(doc.raw,cursor);
    const value=(type==='character'?'@':'')+text;
    update(doc.raw.slice(0,range.start)+value+doc.raw.slice(range.end), range.start+value.length);
  }
</script>
<svelte:window onpointermove={e=>{if(dragging&&e.buttons)pick(e);}} onpointerup={()=>dragging=false}/>
<div class="writing" class:focused={ui.focus} class:mobile={narrow}>
  {#if !ui.focus}
    <ElementBar {type} {select} {format} {dual} {refocus} width={Math.min(816,pageWidth)}/>
    <StatusBar/>
  {:else}
    <button title="Exit focus mode" class="icon glass exit" onclick={()=>ui.focus=false}><Minimize size={18}/></button>
  {/if}
  <textarea class="capture" aria-label="Screenplay" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" bind:this={input}
    oninput={readInput} onkeydown={keydown} onselect={syncSelection} onkeyup={syncSelection} onfocus={()=>focus=true} onblur={()=>focus=false}></textarea>
  <div class="pages" bind:this={viewport} bind:clientWidth={width} bind:clientHeight={height} onscroll={()=>scroll=viewport.scrollTop}>
    <div class="stack-pages" style:--scale={scale} style:width="{pageWidth}px">
      {#each plan.pages as page,i}
        <div class="sheet" style:height="{sheets[i].height}px">
          {#if sheets[i].top <= scroll+height+120 && sheets[i].top+sheets[i].height>=scroll-120}
            <PageView {page} {narrow} fullHeight={sheets[i].height/scale} rows={pageRows[i]} {start} {end} {cursor} {focus} onpick={pick} {revision} {changed}/>
          {/if}
        </div>
      {/each}
    </div>
  </div>
  {#if prefs.preset==='Guided Scribe'&&!ui.focus}
    <div class="assist glass">
      {#each type==='character'?doc.characters.slice(0,4).map(c=>c.name):['INT. ','EXT. ','INT./EXT. '] as text}
        <button class="btn" onclick={()=>auto(text)}>{text}</button>
      {/each}
      <small>Tab · Change element &nbsp; Enter · Next</small>
    </div>
  {/if}
</div>
<style>
  .writing { position:absolute; inset:0; --tools:46px; --gap:clamp(14px,2.15cqh,22px); --page-top:calc(var(--head) + var(--safe-top) + var(--gap) + var(--tools) + 14px) }
  .pages { position:absolute; inset:var(--page-top) 0 calc(var(--foot) + var(--safe-bottom)); overflow:auto; overscroll-behavior:contain; overflow-anchor:none; scrollbar-width:none }
  .pages::-webkit-scrollbar { display:none }
  .stack-pages { margin:0 auto; padding-bottom:100px }
  .sheet { margin-bottom:24px; position:relative; isolation:isolate; overflow:clip; border-radius:5px; box-shadow:0 5px 44px #0004 }
  .mobile .sheet :global(.paper) { left:calc(-124px * var(--scale)) }
  .capture { display:block; position:absolute; top:50%; left:50%; padding:0; margin:0; width:1px; height:1px; border:0; overflow:hidden; opacity:.001; outline:0; resize:none; pointer-events:none; font-size:16px; z-index:-1 }
  .focused .pages { inset:calc(var(--safe-top) + 12px) 0 0 }
  .exit { position:absolute; top:18px; right:20px; z-index:5 }
  .assist { position:absolute; z-index:3; bottom:50px; left:50%; translate:-50%; width:max-content; max-width:95%; border-radius:15px; padding:7px 15px 7px 7px; display:flex; align-items:center; gap:6px; background-color:var(--panel) }
  .assist .btn { font-size:11px; min-height:28px; padding:6px 10px }
  .assist small { margin-left:8px }
  @container (max-width:980px) or (max-height:510px){ .pages { bottom:0 } .assist { bottom:calc(85px + var(--safe-bottom)) } }
  @container (max-width:680px) { .writing { --tools:42px; --gap:10px; --page-top:calc(var(--head) + var(--safe-top) + var(--tools) + 20px) } .assist small { display:none } }
</style>

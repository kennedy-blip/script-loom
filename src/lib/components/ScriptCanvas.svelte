<script>
  import { tick, onMount, untrack } from 'svelte';
  import Minimize from '@lucide/svelte/icons/minimize';
  import { project as doc } from '$lib/editor/project.svelte.js';
  import { ui, prefs, notice } from '$lib/studio.svelte.js';
  import { advance, changeElement, column, cycle, decorate, dialoguePairs, editingType, pairSpeech, findRow, pocketRows, rowsFor, sourceRange } from '$lib/editor/writing.js';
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
    const layout=plan, maps=new Map();
    return layout.pages.map(page=>{
      // Paper size is fixed on desktop. Build the glyph ↔ source maps only
      // for pages that are painted, clicked or searched for the caret.
      const lines=()=>rowsFor(page,layout,maps);
      let {rows,extra}=narrow?pocketRows(lines()):{extra:0};
      const size=(1056+extra*(864/55))*scale;
      let first=Infinity, last=-1;
      for (const line of page.lines) {
        const sourceLine=layout.tokens[line.index].line;
        first=Math.min(first,sourceLine);
        last=Math.max(last,sourceLine);
      }
      const sheet={top,height:size,from:layout.starts[first],to:layout.starts[last]+(layout.source[last]?.length??0),
        get rows(){return rows??=lines();}};
      top+=size+24;
      return sheet;
    });
  });
  let activePage=$derived(sheets.findIndex(s=>cursor>=s.from && cursor<=s.to && findRow(s.rows,cursor)));
  let active=$derived(activePage<0?null:findRow(sheets[activePage].rows,cursor));
  let type=$derived(doc.record.indexPending ? editingType(doc.raw,cursor,doc.suggested) : active?.type || doc.suggested?.type || 'action');
  let phoneFocus = false, touch;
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
    if(input.value!==doc.raw) input.value=doc.raw;
    input.setSelectionRange(start,end,cursor===start?'backward':'forward');
  }
  function position(a,b=a,center=false,force=true) {
    start=Math.min(a,b); end=Math.max(a,b); doc.cursor=b;
    refocus(force);
    if (center) reveal(true);
  }
  function reveal(center=false) {
    if (!viewport || !active) return;
    const index=activePage;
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
    const cue=dialoguePairs(plan).findLast(c=>c.line<=line);
    if (cue?.partner==null || !['character','parenthetical','dialogue'].includes(type)) {
      return notice('Place the cursor in the second of two adjacent speeches.');
    }
    const [raw,at]=pairSpeech(plan,cue.line);
    update(raw,line===cue.line?at:cursor+raw.length-doc.raw.length);
  }
  function move(e) {
    const right=e.key==='ArrowRight'||e.key==='ArrowDown'||e.key==='End';
    // While crossing a page boundary, skip non-editable (MORE) and
    // continuation cues and explicit page breaks without materializing
    // the whole document's glyph map on each key press.
    let page=activePage;
    if (page<0) page=sheets.findIndex(s=>s.to>=cursor);
    if (page<0) page=sheets.findLastIndex(s=>s.to>=0);
    if (page<0) return;
    const editable=i=>sheets[i].rows.filter(r=>r.points.length);
    const rows=editable(page);
    const row=active || rows.find(r=>r.start>=cursor) || rows.at(-1);
    if (!row) return;
    const step=right?1:-1;
    let adjacent=rows[rows.indexOf(row)+step];
    for (let i=page+step; !adjacent && sheets[i]; i+=step) adjacent=editable(i).at(right?0:-1);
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
  function nextElement(soft=false) {
    const source=sourceRange(doc.raw,cursor);
    const caps=type==='action' && !soft && /^[A-Z][A-Z0-9 .'-]*(?:\([^)]+\))?\s*\^?$/.test(source.text) && !source.text.endsWith('.');
    if (caps && start===end && cursor===source.end) {
      const raw=doc.raw.slice(0,source.start)+'@'+doc.raw.slice(source.start);
      update(...advance(raw,start+1,end+1,'character',false));
    } else update(...advance(doc.raw,start,end,type,soft));
  }
  function beforeInput(event) {
    if (event.isComposing || !event.cancelable) return;
    // Many mobile IMEs emit keyCode 229, not an Enter keydown.
    if (['insertLineBreak','insertParagraph'].includes(event.inputType)) {
      event.preventDefault();
      nextElement();
    } else if (['insertText','insertFromPaste'].includes(event.inputType) && event.data &&
               (event.data.length>256 || /[\r\n]/.test(event.data))) {
      // Chromium's native multiline insertion into the hidden control can
      // spend seconds laying out long scripts. Make it one undoable edit.
      event.preventDefault();
      const text=event.data.replace(/\r\n?/g,'\n');
      const a=input.selectionStart, b=input.selectionEnd;
      update(doc.raw.slice(0,a)+text+doc.raw.slice(b),a+text.length);
    }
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
      select(cycle[i<0?(e.shiftKey?cycle.length-1:0):(i+(e.shiftKey?-1:1)+cycle.length)%cycle.length]);
    } else if (key==='enter') {
      e.preventDefault();
      nextElement(e.shiftKey);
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
    // The compatibility mousedown following a touch would blur the hidden
    // text input. Wait for a genuine tap, not the beginning of a page pan.
    if (e.pointerType==='touch') {
      if (e.type==='pointerdown') {
        e.preventDefault();
        touch={id:e.pointerId,x:e.clientX,y:e.clientY};
        return;
      }
      if (e.type!=='pointerup' || touch?.id!==e.pointerId) return;
      const delta=Math.hypot(e.clientX-touch.x,e.clientY-touch.y);
      touch=null;
      if (delta>10) return;
    } else if (e.type==='pointerup') return;
    const paper=e.target.closest?.('.paper');
    if (!paper || !viewport.contains(paper)) return;
    const rect=paper.getBoundingClientRect();
    let x=(e.clientX-rect.left)/scale/9.6;
    const y=( (e.clientY-rect.top)/scale - 96 - 6)/(864/55)+1;
    let best=Infinity, row=null;
    for (const r of sheets[Number(paper.dataset.page)-1].rows) {
      if (!r.points.length) continue;
      const at=r.compressed ? 15+(x-15)/.7 : x;
      const dist=Math.abs(y-r.row)*100+Math.max(0,r.col-at,at-r.col-r.points.length);
      if (dist<best) { best=dist; row=r; }
    }
    if (!row) return;
    if (row.compressed) x=15+(x-15)/.7;
    const point=row.points[Math.max(0, Math.min(row.points.length-1,Math.round(x-row.col)))];
    if (e.type==='pointerdown' || e.type==='pointerup') {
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
  <textarea class="capture" wrap="off" rows="1" aria-label="Screenplay" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" bind:this={input}
    onbeforeinput={beforeInput} oninput={readInput} onkeydown={keydown} onselect={syncSelection} onkeyup={syncSelection} onfocus={()=>focus=true} onblur={()=>focus=false}></textarea>
  <div class="pages" bind:this={viewport} bind:clientWidth={width} bind:clientHeight={height} onscroll={()=>scroll=viewport.scrollTop}>
    <div class="stack-pages" style:--scale={scale} style:width="{pageWidth}px">
      {#each plan.pages as page,i}
        <div class="sheet" style:height="{sheets[i].height}px">
          {#if sheets[i].top <= scroll+height+120 && sheets[i].top+sheets[i].height>=scroll-120}
            <PageView {page} {narrow} fullHeight={sheets[i].height/scale} rows={sheets[i].rows} {start} {end} {cursor} focus={focus || (narrow && !ui.drawer)} onpick={pick} {revision} {changed}/>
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

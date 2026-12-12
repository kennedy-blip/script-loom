<script>
  import DeviceSync from './DeviceSync.svelte';
  import { onMount } from 'svelte';
  import QR from '@lucide/svelte/icons/qr-code';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash from '@lucide/svelte/icons/trash-2';
  import File from '@lucide/svelte/icons/file-text';
  import Upload from '@lucide/svelte/icons/upload';
  import Download from '@lucide/svelte/icons/download';
  import Phone from '@lucide/svelte/icons/smartphone';
  import { project } from '$lib/editor/project.svelte.js';
  import { ui, notice, openPanel } from '$lib/studio.svelte.js';
  import { download, readFountain, fountainFile, readFDX, writeFDX } from '$lib/engines/formats.js';
  import { compilePDF } from '$lib/engines/pdfCompiler.js';
  let list=$state.raw([]), file=$state(), deleting=$state('');
  const formats=[['pdf','PDF screenplay','Letter · Courier 12 pt','application/pdf'],['fountain','Fountain','Editable plain text','text/plain;charset=utf-8'],['fdx','Final Draft','FDX document','application/xml']];
  onMount(()=>{project.list().then(rows=>list=rows);});
  async function remove(id) { await project.remove(id); list=await project.list(); deleting=''; }
  async function read() {
    const f=file.files[0];
    if (!f) return;
    try {
      if (f.size>8000000) throw new Error('Choose a file under 8 MB.');
      const name=f.name.replace(/\.[^.]+$/,'');
      const text=await f.text();
      const {raw,info}=(/\.fdx$/i.test(f.name)?readFDX:readFountain)(text,name);
      project.create(raw,info); notice('Screenplay imported.');
    } catch(error) { notice(error.message); }
    file.value='';
  }
  function save(ext,type) {
    const name=project.record.title.replace(/[^\p{L}\p{N} ._-]/gu,'').trim()||'Screenplay';
    const data=ext==='pdf' ? compilePDF(project.snapshot(),project.plan.pages,project.plan.tokens)
      : ext==='fdx' ? writeFDX(project.record,project.plan.tokens) : fountainFile(project.record);
    download(`${name}.${ext}`, type, data);
  }
</script>
<div class="switch row">
  <button class="fill" class:selected={ui.drawer==='vault'} onclick={()=>openPanel('vault')}>My screenplays</button>
  <button class="fill" class:selected={ui.drawer==='export'} onclick={()=>openPanel('export')}>Export & share</button>
</div>
{#if ui.drawer==='vault'}
  <div class="row">
    <button class="primary fill" onclick={()=>project.create()}><Plus size={16}/>New script</button>
    <button class="btn fill" onclick={()=>file.click()}><Upload size={16}/>Import file</button>
    <input type="file" hidden accept=".fdx,.fountain,.txt" bind:this={file} onchange={read}/>
  </div>
  <button class="btn" onclick={()=>openPanel('receive')}><QR size={16}/>Import code</button>
  <div class="stack">
    <div class="between"><span class="label">On this device · {list.length}</span><button class="btn" onclick={()=>openPanel('title')}>Edit title page</button></div>
    {#each list as item}
      <div class="stack box" class:current={item.id===project.id}>
        <div class="row">
          <File size={20}/>
          <button class="file fill" onclick={()=>project.load(item.id)}>
            <span class="ellipsis">{item.title}</span>
            <small>{item.id===project.id?'Open · ':''}{new Date(item.modified).toLocaleDateString()}</small>
          </button>
          <button class="icon" title="Delete {item.title}" onclick={()=>deleting=item.id}><Trash size={16}/></button>
        </div>
        {#if item.sample}<small>Public Domain Screenplay Excerpt — delete anytime<br/>George A. Romero & John A. Russo · 1968<br/>Film dialogue with adapted scene directions.</small>{/if}
        {#if deleting===item.id}
          <p class="hint">Delete this screenplay and all its revisions?</p>
          <div class="row"><button class="btn" onclick={()=>deleting=''}>Cancel</button><button class="btn danger" onclick={()=>remove(item.id)}>Delete permanently</button></div>
        {/if}
      </div>
    {/each}
    {#if !list.some(s=>s.sample)}<button class="btn" onclick={()=>project.sample()}>Restore sample excerpt</button>{/if}
  </div>
  <DeviceSync/>
{:else}
  <div class="stack">
    <h3>{project.record.title}</h3>
    <div class="between"><small>{project.plan.pages.length} script pages · {project.plan.wordCount} words</small><button class="accent" onclick={()=>openPanel('title')}>Title page</button></div>
    {#each formats as [ext,title,description,type]}
      <button class="box export" onclick={()=>save(ext,type)}>
        <b>{ext==='fountain'?'TXT':ext.toUpperCase()}</b>
        <span class="fill">{title}<small>{description}</small></span>
        <Download size={17}/>
      </button>
    {/each}
  </div>
  <div class="stack">
    <button class="primary" onclick={()=>openPanel('share')}><QR size={17}/>Share project</button>
    <small>Send a private copy with notes, revisions, beat tags and cast settings. No account required.</small>
    <button class="btn" onclick={()=>openPanel('receive')}>Import code</button>
  </div>
{/if}
<button class="btn" onclick={()=>openPanel('apk')}><Phone size={16}/>Get the Android app</button>
<style>
  .switch { background:var(--input); padding:4px; border:1px solid var(--border); border-radius:12px }
  .switch button { height:34px; font-size:12px }
  .file { gap:6px; flex-direction:column; align-items:flex-start; padding:4px; font-weight:590 }
  .file span { max-width:100% }
  small { display:block; font-weight:430 }
  .current { border-color:color-mix(in srgb,var(--gold) 52%,transparent); background:var(--accent-tint) }
  .export { text-align:left; justify-content:flex-start; gap:14px }
  .export b { display:grid; place-items:center; width:44px; height:40px; background:var(--accent-tint); color:var(--gold); border-radius:8px; font-size:11px }
  .export small { margin-top:4px }
</style>

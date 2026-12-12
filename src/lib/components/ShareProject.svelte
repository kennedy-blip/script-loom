<script>
  import { onMount } from 'svelte';
  import Copy from '@lucide/svelte/icons/copy';
  import Save from '@lucide/svelte/icons/download';
  import Camera from '@lucide/svelte/icons/scan-line';
  import { notice } from '$lib/studio.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { shareCode, readCode, qrFrames, codeLimit } from '$lib/share/code.js';
  import { download } from '$lib/engines/formats.js';
  import { copy } from '$lib/share/clipboard.js';
  import ScanCode from './ScanCode.svelte';
  import QRCode from './QRCode.svelte';
  let { receive=false }=$props();
  let code=$state(''), frames=$state.raw([]), frame=$state(0), input=$state(''), error=$state('');
  let scanning=$state(false), opening=$state(false), codeBox=$state();
  onMount(()=>{
    if (receive) return;
    shareCode(project.snapshot()).then(async value=>{
      code=value;
      frames=await qrFrames(value);
    }).catch(e=>error=e.message);
  });
  function scanned(text) { scanning=false;input=text;error=''; }
  async function open() {
    opening=true;
    try {
      const {raw,...fields}=await readCode(input);
      project.create(raw,fields);
      notice('Imported a separate copy into your vault.');
    } catch(e) { error=e.message; }
    finally { opening=false; }
  }
  async function file(event) {
    const item=event.currentTarget.files[0];
    if (!item) return;
    if (item.size>codeLimit) {error='The code file is too large.';return;}
    scanned(await item.text());
  }
</script>
{#if !receive}
  <div class="stack">
    <h3>{project.record.title}</h3>
    <p class="hint">This copy includes the script, notes, title page, beats, voice assignments and locked revisions. Anyone with the code can read it. Nothing is uploaded.</p>
    {#if code}
      <label>Project code<textarea readonly rows="3" bind:this={codeBox} value={code} onfocus={e=>e.target.select()}></textarea></label>
      <div class="row">
        <button class="primary fill" onclick={()=>copy(code,'Project code',codeBox)}><Copy size={16}/>Copy code</button>
        <button class="btn fill" onclick={()=>download('scriptloom.loom','text/plain',code)}><Save size={16}/>Save file</button>
      </div>
    {:else if !error}<small>Preparing your copy…</small>{/if}
  </div>
  {#if frames.length}
    <div class="stack">
      <div class="between"><span class="label">Scan in ScriptLoom</span><small>Frame {frame+1} of {frames.length}</small></div>
      <div class="symbol"><QRCode value={frames[frame]} label="ScriptLoom project QR frame {frame+1}"/></div>
      {#if frames.length>1}
        <div class="row">
          <button class="btn fill" disabled={!frame} onclick={()=>frame--}>Previous</button>
          <button class="btn fill" disabled={frame===frames.length-1} onclick={()=>frame++}>Next frame</button>
        </div>
      {/if}
      <small>On the other device, open Vault → Import code and scan {frames.length>1?'each frame':'this code'}. For longer drafts, sending the .loom file is faster.</small>
    </div>
  {/if}
{:else}
  <div class="stack">
    <p class="hint">Open a shared project as a new screenplay. Your current draft stays in the vault.</p>
    {#if scanning}
      <ScanCode done={scanned} cancel={message=>{scanning=false;error=message;}}/>
    {:else}
      <div class="row">
        <button class="btn fill" onclick={()=>{scanning=true;error='';}}><Camera size={16}/>Scan QR</button>
        <label class="button fill"><Save size={16}/>Open .loom<input type="file" accept=".loom,text/plain" hidden onchange={file}/></label>
      </div>
    {/if}
    <label>Paste project code<textarea placeholder="SCRIPT-LOOM://v1:" spellcheck="false" rows="6" bind:value={input} oninput={()=>error=''}></textarea></label>
    <button class="primary" disabled={opening||!input.trim()} onclick={open}>{opening?'Reading…':'Import a copy'}</button>
  </div>
{/if}
{#if error}<p class="danger hint" role="alert">{error}</p>{/if}
<style>
  h3 { overflow-wrap:anywhere }
  .symbol { width:min(340px,100%); align-self:center }
  textarea { font:12px/1.5 monospace; word-break:break-all }
</style>

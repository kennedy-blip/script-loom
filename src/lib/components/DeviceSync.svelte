<script>
  import { sync, syncState } from '$lib/db/connections.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { notice, openPanel } from '$lib/studio.svelte.js';
  let link=$derived(syncState.links[project.id]);
  let code=$state(''), busy=$state(false), visible=$state(false);
  async function connect(join) {
    busy=true;
    try {
      if(join) { await sync.join(code.trim()); openPanel();notice('Device linked.'); }
      else { await sync.connect();visible=true; }
    } catch(error) { notice(error.message); }
    finally {busy=false;}
  }
</script>
<details class="box">
  <summary>Link devices</summary>
  <div class="stack">
    <small>Optionally sync encrypted copies of this project. Keep the code private: anyone with it can read and edit the script. Disconnecting stops updates from this device.</small>
    {#if link}
      {#if link.temporary}<small class="accent">Preview storage resets with the server. Your local copy stays on this device.</small>{/if}
      <button class="btn" onclick={()=>visible=!visible}>{visible?'Hide pairing code':'Show pairing code'}</button>
      {#if visible}<input value={link.code} aria-label="Your pairing code" readonly onfocus={e=>e.target.select()}/>{/if}
      <button class="btn" onclick={()=>sync.disconnect(project.id)}>Disconnect device</button>
    {:else}
      <button class="btn" disabled={busy} onclick={()=>connect(false)}>Create pairing code</button>
      <label>Or open a linked script<input placeholder="Pairing code from another device" bind:value={code}/></label>
      <button class="btn" disabled={busy||!code} onclick={()=>connect(true)}>Link this device</button>
    {/if}
  </div>
</details>
<style>
  summary { cursor:pointer; font-size:13px; font-weight:560 }
  .stack { padding-top:14px }
</style>

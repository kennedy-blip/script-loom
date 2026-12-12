<script>
  import { sync, syncState } from '$lib/db/connections.svelte.js';
  import { project } from '$lib/editor/project.svelte.js';
  import { notice, openPanel } from '$lib/studio.svelte.js';
  import { nativeAndroid } from '$lib/native.js';
  let server=$state(nativeAndroid ? import.meta.env.VITE_STUDIO_ORIGIN || '' : '');
  let link=$derived(syncState.links[project.id]);
  let job=$derived(syncState.queue.find(j=>j.id===project.id));
  let code=$state(''), busy=$state(false), visible=$state(false);
  async function connect(join) {
    busy=true;
    try {
      if (nativeAndroid && !server.trim()) throw new Error('Enter the website where the sync service is hosted.');
      if(join) { await sync.join(code.trim(),server.trim()); openPanel();notice('Device linked.'); }
      else { await sync.connect(server.trim());visible=true; }
    } catch(error) { notice(error.message); }
    finally {busy=false;}
  }
</script>
<details class="box">
  <summary>Link devices</summary>
  <div class="stack">
    <small>Optionally sync encrypted copies of this project. Keep the code private: anyone with it can read and edit the script. Disconnecting stops updates from this device.</small>
    {#if link}
      <small>Linked to {link.server||location.host}</small>
      {#if job}
        <small class="accent" role="status">{job.tooLarge?'Project too large to sync. Export a copy.':job.attempts?'Could not sync. Your edits are saved locally and will retry.':'Local edits queued for sync.'}</small>
      {/if}
      {#if link.temporary}<small class="accent">Preview storage resets with the server. Your local copy stays on this device.</small>{/if}
      <button class="btn" onclick={()=>visible=!visible}>{visible?'Hide pairing code':'Show pairing code'}</button>
      {#if visible}<input value={link.code} aria-label="Your pairing code" readonly onfocus={e=>e.target.select()}/>{/if}
      <button class="btn" onclick={()=>sync.disconnect(project.id)}>Disconnect device</button>
    {:else}
      {#if nativeAndroid}
        <label>Hosted studio URL<input type="url" placeholder="https://studio.example.org" bind:value={server}/></label>
        <small>Use the same trusted ScriptLoom server on both devices. To work without a server, use Export &amp; share instead.</small>
      {/if}
      <button class="btn" disabled={busy} onclick={()=>connect(false)}>Create pairing code</button>
      <label>Or open a linked script<input placeholder="Pairing code from another device" bind:value={code}/></label>
      <button class="btn" disabled={busy||!code} onclick={()=>connect(true)}>Link this device</button>
    {/if}
  </div>
</details>
<style>
  summary { cursor:pointer; font-size:13px; font-weight:560 }
  .stack { padding-top:14px; overflow-wrap:anywhere }
</style>

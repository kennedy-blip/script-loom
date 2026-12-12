<script>
  import { onMount } from 'svelte';
  import Download from '@lucide/svelte/icons/download';
  import Copy from '@lucide/svelte/icons/copy';
  import Phone from '@lucide/svelte/icons/smartphone';
  import { nativeAndroid } from '$lib/native.js';
  import { bootstrap, bootstrapName, apkMime } from '$lib/apk/archive.js';
  import { nativeBuild, releaseURL, releasePath, version, repo } from '$lib/apk/release.js';
  import { download } from '$lib/engines/formats.js';
  import { sha256 } from '$lib/codec.js';
  import { notice } from '$lib/studio.svelte.js';
  import { copy } from '$lib/share/clipboard.js';
  import QRCode from './QRCode.svelte';
  import parts from '../../assets/bootstrap.json';

  const size=bytes=>bytes>1_048_576?(bytes/1_048_576).toFixed(1)+' MiB':(bytes/1024).toFixed(1)+' KiB';
  const mini=bootstrap(parts);
  const builds=`https://github.com/${repo}/actions?query=${encodeURIComponent('workflow:"Build and bundle APK" is:success')}`;
  const localURL=(nativeAndroid?releasePath:location.origin)+'/'+bootstrapName;
  let release=$state(null), checking=$state(false), full=$state(false), offline=$state(!navigator.onLine);
  let url=$derived(full?releaseURL:localURL), checksum=$derived(full?release?.sha256:parts.sha256);
  let hashBox, selected=false, downloading=$state(false);
  async function check() {
    offline=!navigator.onLine;
    if (offline) { full=false;release=null;return; }
    if (checking) return;
    checking=true;
    try { release=await nativeBuild(); } catch { release=null; }
    finally { checking=false; }
    full=!offline && !!release && !selected;
  }
  onMount(()=>{check();});
  async function saveBootstrap() {
    downloading=true;
    try {
      if (await sha256(await mini.arrayBuffer())!==parts.sha256) throw new Error('Package checksum mismatch. Refresh the studio before downloading.');
      full=false;selected=true;
      download(bootstrapName,apkMime,mini);
    } catch(e) { notice(e.message); }
    finally {downloading=false;}
  }
</script>
<svelte:window ononline={check} onoffline={check}/>
<div class="stack intro">
  <div class="row">
    <div class="tile"><Phone size={25}/></div>
    <div><h3>ScriptLoom for Android</h3><small>v{version} · Target SDK 34</small></div>
  </div>
  {#if release && !offline}
    <div class="selector row" role="group" aria-label="Package type">
      <button class="fill" class:selected={full} aria-pressed={full} onclick={()=>{full=true;selected=false;}}>Full studio</button>
      <button class="fill" class:selected={!full} aria-pressed={!full} onclick={()=>{full=false;selected=true;}}>Bootstrap</button>
    </div>
  {/if}
</div>
<div class="box stack card">
  {#if full && release}
    <div class="between"><h3>Native app</h3><b>{size(release.size)}</b></div>
    <p class="hint">The offline studio, stereo voices, hardware volume controls and background read-aloud.</p>
    {#if release.prerelease}<small>Test build · A different signing key may require uninstalling an earlier build. Export backups first.</small>{/if}
    <a class="primary button" href={releaseURL} rel="noreferrer" target="_blank"><Download size={17}/>Download Android APK</a>
    <button class="btn" disabled={downloading} onclick={saveBootstrap}>Download bootstrap APK instead</button>
  {:else}
    <div class="between"><h3>Offline starter</h3><b>{size(mini.size)}</b></div>
    <p class="hint">Bootstrap Package — install the CI build for the native app.</p>
    <small>Includes a single local draft and a scrolling prompter. It installs separately and doesn’t transfer your vault.</small>
    <button class="primary" disabled={downloading} onclick={saveBootstrap}><Download size={17}/>Download bootstrap APK</button>
    {#if !release || offline}
      <div class="between"><small>{checking?'Checking the native build…':offline?'Offline · generated on this device':'Native build not available right now.'}</small>
        {#if !checking && !offline}<button class="accent" onclick={check}>Retry</button>{/if}
      </div>
      {#if !checking && !offline}
        <div class="stack">
          <a class="accent" href="https://github.com/{repo}/releases" rel="noreferrer" target="_blank">Check GitHub Releases</a>
          <a class="accent" href={builds} rel="noreferrer" target="_blank">Find a tested build in GitHub Actions</a>
          <small>Sign in to GitHub, open a successful run and download Android-packages before it expires. Extract scriptloom.apk for the full studio. Export drafts before switching test builds.</small>
        </div>
      {/if}
    {/if}
  {/if}
  <div class="between">
    <div class="label">SHA-256</div>
    <button class="accent copy" onclick={()=>copy(checksum,'Checksum',hashBox)}><Copy size={13}/>Copy</button>
  </div>
  <textarea class="hash" readonly bind:this={hashBox} rows="2" aria-label="SHA-256 checksum" value={checksum} onfocus={e=>e.target.select()}></textarea>
</div>
{#if !nativeAndroid || release}
  <div class="box row scan">
    <div class="qr"><QRCode value={url} label="Direct APK download QR code"/></div>
    <div class="stack fill">
      <h4>Scan with your phone</h4>
      <small>Opens the {full?'native':'bootstrap'} APK download. The receiving phone needs a connection.</small>
      <a class="accent" href={url} target="_blank" rel="noreferrer">{full?'scriptloom.apk':bootstrapName}</a>
    </div>
  </div>
{:else}
  <small>Save the starter on this phone to share it as a file. A public download link is needed to share by QR.</small>
{/if}
<small>Android 7.0 or later. Verify the checksum before opening the APK. Only install a package from a source you trust.</small>
<style>
  .tile { display:grid;place-items:center; background:var(--accent-tint);color:var(--gold);border-radius:14px;width:46px;height:46px }
  .intro .row { gap:14px }
  .card { background:linear-gradient(135deg,var(--accent-tint),var(--control)) }
  .primary { min-height:44px; font-size:14px }
  a.primary:hover { background:var(--accent); color:var(--on-accent); filter:brightness(1.06) }
  .selector { background:var(--input); padding:4px; border:1px solid var(--border); border-radius:12px }
  .selector button { height:34px; font-size:12px }
  b, .copy, .scan a { font-size:12px; font-weight:580; overflow-wrap:anywhere }
  .hash { color:var(--sub); resize:none; font:12px/1.45 monospace; word-break:break-all; overflow:hidden; field-sizing:content; min-height:60px }
  .qr { width:38%;min-width:104px }
  .scan { gap:18px }
  .scan .stack { gap:6px }
  @container (max-width:420px){ .hash { min-height:76px } .scan { padding:12px } }
</style>

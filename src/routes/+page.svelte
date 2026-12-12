<script>
  import { onMount } from 'svelte';
  import { ui, prefs, openPanel, changeMode } from '$lib/studio.svelte.js';
  import Projection from '$lib/components/Projection.svelte';
  import Header from '$lib/components/Header.svelte';
  import Dock from '$lib/components/Dock.svelte';
  import Brand from '$lib/components/Brand.svelte';
  import Drawer from '$lib/components/Drawer.svelte';
  import Settings from '$lib/components/Settings.svelte';
  import AdminInspector from '$lib/components/AdminInspector.svelte';
  import Monitor from '@lucide/svelte/icons/monitor';
  import ScriptCanvas from '$lib/components/ScriptCanvas.svelte';
  import { project, savePreferences } from '$lib/editor/project.svelte.js';
  import ProductionVault from '$lib/components/ProductionVault.svelte';
  import TitlePage from '$lib/components/TitlePage.svelte';
  import WriterStudio from '$lib/components/WriterStudio.svelte';
  import SceneNavigator from '$lib/components/SceneNavigator.svelte';
  import CharacterBreakdown from '$lib/components/CharacterBreakdown.svelte';
  import Shortcuts from '$lib/components/Shortcuts.svelte';
  import TeleprompterView from '$lib/components/TeleprompterView.svelte';
  import RigSettings from '$lib/components/RigSettings.svelte';
  import GatekeeperModal from '$lib/components/GatekeeperModal.svelte';
  import { speech, checkPower } from '$lib/devices.svelte.js';
  import BeatBoard from '$lib/components/BeatBoard.svelte';
  import RevisionManager from '$lib/components/RevisionManager.svelte';
  import TableReadStudio from '$lib/components/TableReadStudio.svelte';
  import { sync, syncState } from '$lib/db/connections.svelte.js';
  let intro = $state(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  let frame;
  onMount(() => {
    project.boot().then(()=>{checkPower();sync.start().catch(()=>{});});
    document.addEventListener('visibilitychange',checkPower);
    const timer = setTimeout(()=> intro=false,1500);
    return () => {sync.stop();clearTimeout(timer);document.removeEventListener('visibilitychange',checkPower);};
  });
  $effect(()=>{ if (ui.ready) savePreferences($state.snapshot(prefs)); });
  function keydown(e) {
    if (intro) intro=false;
    if (e.key==='Escape') {
      if (ui.menu) ui.menu='';
      else if (ui.drawer) openPanel();
      else if (ui.focus) ui.focus=false;
      else if (ui.mode==='prompt') changeMode('write');
      else ui.phone=false;
    }
  }
  function tilt(e) {
    if (e.gamma==null || e.beta==null || document.hidden || !matchMedia('(pointer:coarse) and (prefers-reduced-motion:no-preference)').matches) return;
    const unit=n=>Math.max(0,Math.min(1,n));
    pointer({clientX:innerWidth*unit(.5+e.gamma/75),clientY:innerHeight*unit(e.beta/90)});
  }
  function pointer(e) {
    if (prefs.theme==='eco'|| !frame || ui.focus) return;
    frame.style.setProperty('--light-x', e.clientX / window.innerWidth * 100 + '%');
    frame.style.setProperty('--light-y', e.clientY / window.innerHeight * 100 + '%');
  }
</script>
<svelte:window ondeviceorientation={tilt} onpagehide={project.checkpoint} onkeydown={keydown} onpointermove={pointer}/>
<div class="frame" bind:this={frame} data-theme={prefs.theme} class:phone={ui.phone}>
  <Projection/>
  <main class:pushed={!!ui.drawer} inert={!!ui.drawer}>
    {#if !ui.focus}<Header title={project.record.title} create={()=>project.create()}/>{/if}
    {#if ui.ready && ui.mode==='write'}<ScriptCanvas/>{:else if ui.ready}<TeleprompterView/>{/if}
    {#if ui.mode==='write' && !ui.focus}<Dock/>{/if}
  </main>
  {#if ui.drawer}
    {#key ui.drawer}
      <Drawer>
        {#if ui.drawer==='settings'}<Settings/>
        {:else if ui.drawer==='vault' || ui.drawer==='export'}<ProductionVault/>
        {:else if ui.drawer==='share' || ui.drawer==='receive'}
          {#await import('$lib/components/ShareProject.svelte') then module}<module.default receive={ui.drawer==='receive'}/>{/await}
        {:else if ui.drawer==='title'}<TitlePage/>
        {:else if ui.drawer==='studio'}<WriterStudio/>
        {:else if ui.drawer==='scenes'}<SceneNavigator/>
        {:else if ui.drawer==='cast'}<CharacterBreakdown/>
        {:else if ui.drawer==='beats' && prefs.tier!=='Standard'}<BeatBoard/>
        {:else if ui.drawer==='read'}<TableReadStudio/>
        {:else if ui.drawer==='revisions' && prefs.tier!=='Standard'}<RevisionManager/>
        {:else if ui.drawer==='help'}<Shortcuts/>
        {:else if ui.drawer==='rig'}<RigSettings/>
        {:else if ui.drawer==='permissions'}<GatekeeperModal/>
        {:else if ui.drawer==='apk'}
          {#await import('$lib/components/DownloadHubModal.svelte') then module}<module.default/>{/await}
        {:else if ui.drawer==='inspector' && prefs.tier==='Admin'}<AdminInspector queue={syncState.queue} {speech} pages={project.plan.pages}/>{/if}
      </Drawer>
    {/key}
  {/if}
  {#if ui.toast}<div class="toast glass" role="status">{ui.toast}</div>{/if}
  {#if intro}<button class="intro" aria-label="Skip intro" onclick={()=>intro=false}><Brand clap/></button>{/if}
</div>
{#if ui.phone}<button class="exit btn" onclick={()=>ui.phone=false}><Monitor size={16}/>Back to desktop</button>{/if}
<style>
  main { position:absolute; inset:0; z-index:2; transition:transform .32s cubic-bezier(.22,.9,.3,1),filter .26s,border-radius .28s; overflow:hidden }
  main.pushed { transform:scale(.94); border-radius:28px; filter:blur(8px) }
  [data-theme=eco] main.pushed { filter:none }
  .intro { position:absolute; inset:0; z-index:25; width:100%; height:100%; background:var(--room)!important; border-radius:0; animation:slate 1.5s ease both; cursor:pointer }
  @keyframes slate { 0%,60% {opacity:1} 100%{opacity:0} }
  .toast { z-index:22; position:absolute; left:50%; bottom:calc(68px + var(--safe-bottom)); translate:-50% 0; padding:12px 20px; text-align:center; border-radius:16px; background-color:var(--panel); font-size:13px; width:max-content; max-width:90%; pointer-events:none }
  .exit { position:fixed; top:24px; right:24px; background:#22252a; color:#fafafa; border-color:#ffffff27 }
  @media (max-width:810px){ .exit { display:none } }
</style>

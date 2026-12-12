<script>
  import { spring } from 'svelte/motion';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Pen from '@lucide/svelte/icons/pen-line';
  import Monitor from '@lucide/svelte/icons/monitor';
  import Smartphone from '@lucide/svelte/icons/smartphone';
  import Settings from '@lucide/svelte/icons/settings';
  import Share from '@lucide/svelte/icons/share';
  import Plus from '@lucide/svelte/icons/plus';
  import File from '@lucide/svelte/icons/file-text';
  import Folder from '@lucide/svelte/icons/folder-open';
  import Shield from '@lucide/svelte/icons/shield-check';
  import Check from '@lucide/svelte/icons/check';
  import Menu from '@lucide/svelte/icons/menu';
  import Sliders from '@lucide/svelte/icons/sliders-horizontal';
  import Brand from './Brand.svelte';
  import { ui, prefs, roles, motion, panels, openPanel, changeMode } from '$lib/studio.svelte.js';
  let { title, create } = $props();
  const knob = spring(0, motion);
  let prompting = $derived(ui.mode === 'prompt');
  $effect(() => { knob.set(prompting ? 1 : 0); });
  function toggle(menu) { ui.menu = ui.menu === menu ? '' : menu; }
  function outside(e) { if (!e.target.closest('[data-menu]')) ui.menu = ''; }
</script>
<svelte:window onpointerdown={outside} />
{#snippet roleMenu()}
  {#each roles as role}
    <button class:selected={prefs.tier===role} onclick={() => { prefs.tier=role; if (role==='Standard') prefs.voiceSync=false; ui.menu=''; }}>
      {role} {#if prefs.tier===role}<Check size={15}/>{/if}
    </button>
  {/each}
  {#if prefs.tier==='Admin'}<hr/><button onclick={()=>openPanel('inspector')}><Shield size={16}/>Admin Inspector</button>{/if}
{/snippet}
{#snippet fileMenu()}
  <button onclick={create}><Plus size={16}/>New screenplay</button>
  <button onclick={()=>openPanel('vault')}><Folder size={16}/>Open or import</button>
  <button onclick={()=>openPanel('title')}><File size={16}/>Title page</button>
  <button onclick={()=>openPanel('studio')}><Pen size={16}/>Screenplay studio</button>
  <button onclick={()=>openPanel('apk')}><Smartphone size={16}/>Android download</button>
{/snippet}
<header class:prompting>
  <div class="left">
    <button class="logo" aria-label="ScriptLoom · Open vault" onclick={() => openPanel('vault')}><Brand/></button>
    <div class="rule"></div>
    <div class="project" data-menu>
      <button class="document" aria-label="Screenplay menu" title={title} aria-expanded={ui.menu==='file'} onclick={() => toggle('file')}>
        <span class="ellipsis">{title || 'Untitled screenplay'}</span><ChevronDown size={15}/>
      </button>
      {#if ui.menu==='file'}
        <div class="popover glass file-menu">{@render fileMenu()}</div>
      {/if}
    </div>
  </div>
  <div class="switch" role="group" aria-label="Studio mode">
    <div class="liquid" style:--k={$knob}><i></i></div>
    <button class:current={!prompting} title="Write · Page view" aria-pressed={!prompting} onclick={() => changeMode('write')}><Pen size={17}/> Write</button>
    <button class:current={prompting} title="Prompt · Teleprompter" aria-pressed={prompting} onclick={() => changeMode('prompt')}><i class="red"></i>Prompt</button>
  </div>
  <div class="right">
    <div class="preview" role="group" aria-label="Device preview">
      <button class="icon" aria-pressed={!ui.phone} title="Desktop" onclick={()=>ui.phone=false}><Monitor size={17}/></button>
      <button class="icon" aria-pressed={ui.phone} title="Mobile APK frame preview" onclick={()=>{ui.phone=true;ui.menu='';}}><Smartphone size={17}/></button>
    </div>
    <div class="rule"></div>
    {#if prompting}<button class="icon fixed" title="Prompter controls" onclick={()=>openPanel('rig')}><Sliders size={19}/></button>{/if}
    <button class="icon settings" title="Studio settings" aria-label="Studio settings" onclick={()=>openPanel('settings')}><Settings size={19}/></button>
    <div class="role" data-menu>
      <button class="tier" title="Change access tier" aria-expanded={ui.menu==='role'} onclick={()=>toggle('role')}>{prefs.tier}<ChevronDown size={13}/></button>
      {#if ui.menu==='role'}<div class="popover glass roles">{@render roleMenu()}</div>{/if}
    </div>
    <button class="btn export" title="Export & share" onclick={()=>openPanel('export')}><Share size={16}/>Export</button>
    <div class="compact" data-menu>
      <button class="icon" title="Menu" aria-expanded={ui.menu==='compact'} onclick={()=>toggle('compact')}><Menu size={22}/></button>
      {#if ['compact','role'].includes(ui.menu)}
        <div class="popover glass compact-menu scroll">
          <div class="label ellipsis">{title}</div>
          {@render fileMenu()}
          <button onclick={()=>openPanel('export')}><Share size={16}/>Export & share</button>
          <button onclick={()=>openPanel('settings')}><Settings size={16}/>Studio settings</button>
          {#if ui.phone}<button onclick={()=>{ui.phone=false;ui.menu='';}}><Monitor size={16}/>Exit mobile preview</button>{/if}
          <hr/>{@render roleMenu()}
          <hr/>{#each ['scenes','cast','beats','read','revisions'] as key}<button onclick={()=>openPanel(key)}>{panels[key]}</button>{/each}
        </div>
      {/if}
    </div>
  </div>
</header>
<style>
  header { position:absolute; inset:0 0 auto; height:calc(var(--head) + var(--safe-top)); padding:var(--safe-top) clamp(18px,2vw,36px) 0; z-index:7; display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); align-items:center; background:var(--bar); border-bottom:1px solid var(--border); backdrop-filter:var(--blur) }
  header.prompting { background:linear-gradient(180deg,var(--bar),transparent); border:0; backdrop-filter:none }
  .left,.right,.preview { display:flex; align-items:center; min-width:0 }
  .left { gap:15px; margin-right:14px }
  .left .rule { height:22px; margin-left:5px }
  .logo { padding:0; background:none!important; border:0 }
  .project { min-width:0 }
  .document { width:100%; padding:8px 6px; color:var(--text); font-weight:530; font-size:14px; letter-spacing:-.015em; gap:10px }
  .document :global(svg) { color:var(--muted) }
  .switch { display:flex; align-items:center; padding:4px; width:250px; height:45px; position:relative; border-radius:30px; background:var(--control); border:1px solid var(--border); isolation:isolate; box-shadow:inset 0 1px 4px #0001 }
  .switch button { height:100%; font-size:14px; letter-spacing:-.015em; flex:1; gap:9px; border-radius:28px; background:none; font-weight:570; transition:color .2s; color:var(--sub) }
  .switch button.current { color:var(--on-accent); font-weight:660 }
  .switch button:not(.current):hover { color:var(--text) }
  .liquid { position:absolute; inset:4px; z-index:-1; pointer-events:none }
  .liquid:before,.liquid i { content:''; position:absolute; width:50%; height:100%; transform:translateX(calc(100% * var(--k))) scaleX(calc(1 + .48 * var(--k) * (1 - var(--k)))); border-radius:26px; background:linear-gradient(175deg,color-mix(in srgb,var(--accent) 85%,white),var(--accent) 65%); box-shadow:0 2px 6px #0003,inset 0 1px 0 #fff4 }
  .liquid:before { filter:url(#liquid); transition:transform .12s }
  .red { width:9px; height:9px; background:#ff5c57; border-radius:100%; box-shadow:0 0 9px #ff675047 }
  .current .red { background:#c3271e }
  .right { justify-content:flex-end; gap:14px }
  .right .rule { margin:0 0 0 5px }
  .role { position:relative }
  .tier { padding:5px 8px 5px 11px; font-size:12px; font-weight:630; border-radius:30px; gap:5px; color:var(--gold); background:var(--accent-tint); border-color:color-mix(in srgb,var(--accent) 26%, transparent) }
  .roles { top:calc(100% + 12px); right:0 }
  .preview { gap:1px; padding:3px; border:1px solid var(--border); border-radius:10px; background:var(--input) }
  .preview button { color:var(--muted); width:32px; height:27px; border-radius:7px }
  .preview button:first-child { background:var(--hover); color:var(--text); box-shadow:inset 0 1px var(--border) }
  .export { min-height:36px; padding:8px 14px; border-radius:10px; color:var(--text); font-weight:550 }
  .file-menu { top:calc(100% - 4px); width:215px }
  .compact { display:none }
  @container (max-width:1180px) { .right { gap:8px } .left { gap:8px } .switch { width:220px } .document { font-size:13px } }
  @container (max-width:940px) { .preview,.right .rule { display:none } }
  @container (max-width:790px) {
    header { padding-left:14px; padding-right:14px }
    .compact { display:block }
    .compact-menu { top:calc(100% - 4px); right:12px; width:236px; max-height:calc(100cqh - 88px - var(--safe-top)) }
    .label { margin:10px }
    .left .rule, .project,.role,.export,.settings { display:none }
    .switch { width:204px; height:41px }
    .switch button { font-size:13px; gap:6px }
    .right { gap:1px }
  }
  @container (max-width:376px) { .switch { width:176px } .fixed { display:none } }
</style>

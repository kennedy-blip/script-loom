<script>
  import { surface } from '$lib/gl.js';
  import { prefs } from '$lib/studio.svelte.js';
  import shader from '../../shaders/eyeline-glow.frag?raw';
  let {height, font}=$props();
  let canvas;
  let layer=$state.raw(null);
  let eco=$derived(prefs.theme==='eco');
  $effect(()=>{
    const render=eco?null:surface(canvas,shader,900);
    layer=render;
    return ()=>render?.dispose();
  });
  $effect(()=>{
    const size=font, eye=prefs.eyeline, theme=prefs.theme, power=prefs.glow/100;
    const h=height, renderer=layer;
    const id=requestAnimationFrame(()=>{
      renderer?.draw({guide:eye/100,halfHeight:size*.71/Math.max(1,h),power,red:1,green:theme==='cinema'?.24:.63,blue:theme==='cinema'?0:.18});
    });
    return ()=>cancelAnimationFrame(id);
  });
</script>
<canvas aria-hidden="true" bind:this={canvas}></canvas>
<div class="guide" class:fallback={!layer} style:opacity={prefs.glow/100} style:top="{prefs.eyeline}%" style:height="{font*1.42}px"></div>
<style>
  canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; background:transparent }
  .guide { position:absolute; pointer-events:none; left:0; right:0; translate:0 -50%; color:var(--accent) }
  .fallback { background:var(--accent-tint); border-block:1px solid currentColor }
  .guide:before,.guide:after { content:''; position:absolute; top:50%; translate:0 -50%; border-block:11px solid transparent; filter:drop-shadow(0 0 7px var(--accent)) }
  .guide:before { left:2%; border-left:14px solid currentColor }
  .guide:after { right:2%; border-right:14px solid currentColor }
</style>

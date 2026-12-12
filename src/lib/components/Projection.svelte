<script>
  import { surface } from '$lib/gl.js';
  import { prefs, ui } from '$lib/studio.svelte.js';
  import shader from '../../shaders/projector-light.frag?raw';
  let canvas;
  $effect(() => {
    if (!ui.ready || prefs.theme === 'eco' || prefs.theme === 'daylight' || ui.focus || ui.phone) return;
    const compact = navigator.hardwareConcurrency <= 4;
    canvas.classList.toggle('compact', compact);
    const scene = surface(canvas, shader, compact ? 192 : 720);
    if (!scene) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let id, energy = 0, last = 0, time = 0;
    function frame(now) {
      id = requestAnimationFrame(frame);
      if (document.hidden || ui.drawer || (last && still.matches) || now - last < 15) return;
      energy += ((ui.playing ? prefs.wpm / 400 : Math.max(0, 1 - (now - ui.typing) / 1000)) - energy) * .07;
      time += Math.min(.05, (now - last) / 1000) * (.45 + energy * 2);
      last = now;
      scene.draw({ time, energy, origin: compact ? [.78, .5] : [.912, .445] });
    }
    id = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(id); scene.dispose(); };
  });
</script>

<div class="environment" aria-hidden="true">
  <div class="photo"></div>
  <canvas bind:this={canvas}></canvas>
</div>
<svg class="defs" width="0" height="0" aria-hidden="true">
  <defs>
    <filter id="liquid">
      <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
      <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 21 -9" />
    </filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch" /></filter>
  </defs>
</svg>
<svg aria-hidden="true" class="texture">
  <pattern id="film" width="128" height="128" patternUnits="userSpaceOnUse"><rect width="128" height="128" filter="url(#grain)" /></pattern>
  <rect width="100%" height="100%" fill="url(#film)" />
</svg>

<style>
  .defs { position:absolute }
  .environment, .photo, canvas, .texture { position:absolute; inset:0; width:100%; height:100%; pointer-events:none }
  .environment { overflow:hidden; background:var(--room); isolation:isolate }
  .photo { background: url('../../assets/studio.webp') left bottom / 100% 100% no-repeat; width:113%; top:8%; height:92%; opacity:.83; mask-image:linear-gradient(transparent,black 17%) }
  canvas { opacity:.68 }
  canvas:global(.compact) { inset:35.5% 0 auto auto; width:40%; height:40%; mask-image:radial-gradient(ellipse closest-side, black 66%, transparent) }
  .texture { opacity:.035; z-index:1 }
  :global([data-theme=cinema]) .environment { filter:sepia(1) saturate(2.5) hue-rotate(-25deg) }
  :global([data-theme=daylight]) .photo { opacity:.12; filter:grayscale(1) }
  :global([data-theme=eco]) .photo { display:none }
  @container (max-width: 950px) { .photo { opacity:.35 } }
  @media (max-width:620px) { .photo { background-image:url('../../assets/studio-pocket.webp') } }
</style>

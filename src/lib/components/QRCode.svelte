<script>
  import { makeQR } from '$lib/share/qr.js';
  let { value, label='QR code' }=$props();
  let qr=$derived(makeQR(value));
</script>
<svg role="img" aria-label={label} viewBox="0 0 {qr.size} {qr.size}" shape-rendering="crispEdges">
  <rect fill="white" width={qr.size} height={qr.size}/>
  <path d={qr.path} fill="#080a0d"/>
</svg>
<style>
  svg { width:100%; height:auto; display:block; border-radius:8px; aspect-ratio:1 }
</style>

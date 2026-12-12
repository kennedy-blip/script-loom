<script>
  let { clap = false } = $props();
</script>
<span class="brand" class:clap>
  <svg aria-hidden="true" viewBox="0 0 36 36" fill="currentColor">
    <path class="lid" d="M3 13V9q0-2 2-2h4l-4 6zm6 0 4-6h6l-4 6zm10 0 4-6h6l-4 6zm10 0 4-6q2 0 2 2v4z"/>
    <path fill-rule="evenodd" d="M3 15h31v14q0 4-4 4H7q-4 0-4-4zm6 5a1.15 1.15 0 0 0 0 2.3h19a1.15 1.15 0 0 0 0-2.3zm0 6a1.15 1.15 0 0 0 0 2.3h12a1.15 1.15 0 0 0 0-2.3z"/>
  </svg>
  <span>Script<span>Loom</span></span>
</span>
<style>
  .brand { display:inline-flex; align-items:center; gap:10px; font-size:21px; letter-spacing:-1.05px; font-weight:720; color:var(--text) }
  .brand svg { width:32px; color:var(--accent); overflow:visible }
  .lid { transform:rotate(-13deg); transform-origin:3px 12px }
  .clap .lid { animation:clap 1.1s cubic-bezier(.2,.8,.4,1) both }
  .clap { flex-direction:column; font-size:28px; gap:16px }
  .clap svg { width:62px }
  @keyframes clap { 0%,35%{ transform:rotate(-38deg) } 46% { transform:rotate(0deg) } 76%,100% { transform:rotate(-13deg) } }
  @container (max-width:1080px) { .brand:not(.clap)>span { display:none } }
</style>

<script>
  import { onMount } from 'svelte';
  import { active, denied, devices } from '$lib/devices.svelte.js';
  import { ScanBatch } from '$lib/share/code.js';
  let { done, cancel }=$props();
  let video, status=$state('Starting camera…');
  const batch=new ScanBatch();
  onMount(()=>{
    let stream, closed=false, timer;
    function stop() {
      closed=true;
      clearTimeout(timer);
      stream?.getTracks().forEach(track=>track.stop());
    }
    async function start() {
      try {
        stream=await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:'environment' },width:{ideal:1280} } });
        if (closed) return stop();
        devices.camera=active;
        video.srcObject=stream;
        await video.play();
        let reader;
        try { reader=new BarcodeDetector({formats:['qr_code']}); } catch { /* use the offline JS reader */ }
        const canvas=document.createElement('canvas');
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const decode=reader?null:(await import('jsqr')).default;
        status='Center the code in the camera. Scan every frame for long scripts.';
        async function frame() {
          if (closed) return;
          try {
            let text;
            if (reader) text=(await reader.detect(video))[0]?.rawValue;
            else if (video.videoWidth) {
              const ratio=Math.min(1,1280/video.videoWidth);
              const w=canvas.width=Math.floor(video.videoWidth*ratio);
              const h=canvas.height=Math.floor(video.videoHeight*ratio);
              ctx.drawImage(video,0,0,w,h);
              text=decode(ctx.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'dontInvert'})?.data;
            }
            if (closed) return;
            if (text) {
              const code=await batch.accept(text);
              if (code && !closed) { stop();done(code);return; }
              status=batch.total?`${batch.parts.size} of ${batch.total} frames read`:'Not a ScriptLoom project code.';
            }
            timer=setTimeout(frame,220);
          } catch(error) { if(!closed) {stop();cancel(error.message);} }
        }
        frame();
      } catch {
        if (!closed) {
          devices.camera=denied;stop();cancel('Camera unavailable. Paste the code instead.');
        }
      }
    }
    start();
    return stop;
  });
</script>
<div class="stack box">
  <video muted playsinline bind:this={video}></video>
  <small role="status">{status}</small>
  <button class="btn" onclick={()=>cancel('')}>Stop scanning</button>
</div>
<style>
  video { width:100%; aspect-ratio:1; object-fit:cover; border-radius:10px; background:black }
</style>

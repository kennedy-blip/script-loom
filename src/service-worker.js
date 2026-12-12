// Vite injects the version and asset list. Only immutable, first-party app
// resources are cached. Never cache API responses, drafts or sync packets.
const cacheName=`scriptloom-shell-${version}`;
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    // Atomic addition: avoid activating a partial studio with missing chunks.
    await cache.addAll(assets.map(url=>new Request(url,{cache:url.startsWith('/assets/')?'force-cache':'reload'})));
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('scriptloom-shell-')&&k!==cacheName).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET') return;
  const url=new URL(request.url);
  if (url.origin!==self.location.origin) return;
  const path=url.pathname==='/'?'/index.html':url.pathname;
  if (!assets.includes(path)) return;
  event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(path)) || fetch(request)));
});

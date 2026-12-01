// Keeps the MEDIGUARD app files on the phone so a tapped band opens at once, even with no or weak signal.
// Only the app's own files are saved: patient profile pages always come from the network and are never stored.
const CACHE="mediguard-v2";
const CORE=["./","index.html","t.html","manifest.json","icon-192.png","icon-512.png"].map(p=>new URL(p,self.registration.scope).href);

self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
// Delete older caches (v1 also stored profile pages)
self.addEventListener("activate",e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);url.search="";url.hash="";
  if(e.request.method!=="GET"||!CORE.includes(url.href))return; // everything else: normal network, not saved
  // Saved copy first, so a weak signal can't leave a blank screen; refresh it in the background.
  // shortcut: a new version of the app shows on the second open, not the first; fine for a student project.
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(url.href);
    const fresh=fetch(e.request).then(res=>{if(res.ok)c.put(url.href,res.clone());return res});
    if(hit){e.waitUntil(fresh.catch(()=>{}));return hit}
    return fresh;
  }));
});

// Keeps the MEDIGUARD app files on the phone so a tapped band opens at once, even with no or weak signal.
// Only the app's own files are saved: patient profile pages always come from the network and are never stored.
const CACHE="mediguard-v10";
const CORE=["./","index.html","builder.html","t.html","theme.css","theme.js","manifest.json","icon-192.png","icon-512.png"].map(p=>new URL(p,self.registration.scope).href);
const CARD=new URL("t.html",self.registration.scope).href;

// cache:"reload" skips the browser's own short-term cache, so we never save an old copy
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
// Delete older caches (v1 also stored profile pages)
self.addEventListener("activate",e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));

self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);url.search="";url.hash="";
  if(e.request.method!=="GET"||!CORE.includes(url.href))return; // everything else: normal network, not saved
  const fresh=caches.open(CACHE).then(c=>fetch(url.href,{cache:"no-cache"}).then(res=>{if(res.ok)c.put(url.href,res.clone());return res}));
  if(url.href===CARD){
    // The tap card: saved copy first, so a weak signal can't leave a blank screen in an emergency; refresh behind it.
    e.respondWith(caches.match(url.href).then(hit=>{if(hit){e.waitUntil(fresh.catch(()=>{}));return hit}return fresh}));
  }else{
    // The home page, the builder and the rest: newest version when online, saved copy when offline.
    e.respondWith(fresh.catch(()=>caches.match(url.href)));
  }
});

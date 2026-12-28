// Offline play: takes everything from the network while there is one, and keeps the last copy for when there isn't.
const CACHE='snake-escape-2',FILES=['./','fredoka.woff2','manifest.webmanifest','icon-192.png','apple-touch-icon.png',...Array.from({length:20},(_,i)=>`levels/${i}.txt`)];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('snake-escape-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),old=()=>c.match(e.request,{ignoreSearch:true});
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    net.catch(()=>{});
    // a slow network gets 2.5 s, then the stored copy is used
    const slow=new Promise(r=>setTimeout(r,2500)).then(old).then(r=>r||net);
    try{return await Promise.race([net,slow])}catch(x){return await old()||Response.error()}
  })());
});

/* pilot9: real transcription (Gemini Transcribe 1) */
const CACHE='edara-pilot14';
const FILES=["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "offline.html", "supabase.js", "seed.b64", "lame.min.js?h=5a6238f8", "app-transcribe.js?h=b1f16ba8", "app-core.js?h=d672940e", "app-views.js?h=41ca50d5", "app-admin.js?h=84838b6c"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
 const req=e.request;
 if(req.method!=='GET')return;
 const u=new URL(req.url);
 const nav=req.mode==='navigate'||(req.headers.get('accept')||'').includes('text/html');
 if(nav){
  e.respondWith(fetch(req).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c)).catch(()=>{});return r;})
    .catch(()=>caches.match(req).then(h=>h||caches.match('index.html')).then(h=>h||caches.match('offline.html'))
      .then(h=>h||new Response('مفيش إنترنت',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}}))));
  return;
 }
 if(u.origin!==location.origin){
  if(/\/rest\/v1\//.test(u.pathname)){
   e.respondWith((async()=>{ try{ const r=await fetch(req); const c=r.clone(); caches.open(CACHE).then(x=>x.put(req,c)).catch(()=>{}); return r; }
     catch(err){ const h=await caches.match(req); if(h) return h; throw err; } })());
  }
  return;
 }
 e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(req,c)).catch(()=>{});return r;})
   .catch(()=>caches.match('offline.html'))));
});

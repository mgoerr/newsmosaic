// Cache app shell only. Fresh RSS and X content are always fetched online.
const VERSION='newsmosaic-shell-v3';
const ASSETS=['./','./index.html','./style.css','./app.mjs','./core.mjs','./feed.mjs','./icon.svg','./manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);if(url.origin!==self.location.origin)return;const asset=ASSETS.some(p=>new URL(p,self.registration.scope).href===url.href);if(!asset)return;event.respondWith(fetch(req).then(resp=>{if(resp.ok){const copy=resp.clone();caches.open(VERSION).then(cache=>cache.put(req,copy));}return resp;}).catch(()=>caches.match(req)));});

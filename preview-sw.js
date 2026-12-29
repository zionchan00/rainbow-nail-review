// Cache only the static, fictional preview. Never cache API responses or guest data.
const cacheName='rn-preview-daily2'
const assets=['index.html','preview.js','preview.css','menu.js','salon.js','book.js','ledger.js','day.css','staff.js','visits.js','visits.css','manage.js','manage-team.js','manage-services.js','rules.js','manage.css','manage-team.css']
const files=assets.map(name=>new URL(name,self.registration.scope).href)
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rn-preview-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const url=new URL(event.request.url)
  const key=url.origin+url.pathname===self.registration.scope?files[0]:url.origin+url.pathname
  if(!files.includes(key))return
  event.respondWith(fetch(event.request).catch(async()=>await (await caches.open(cacheName)).match(key)||Response.error()))
})

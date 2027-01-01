// Cache only the static mobile shell. Never learn URLs from a user's session.
const PREFIX = 'helix-mobile-shell-'
const CACHE = PREFIX + '2'
const SHELL = ['./index.html','./mobile.css','./mobile.js','./demo.json',
  './manifest.webmanifest','./icon.svg','../ui/pkg/helix.js','../ui/pkg/helix_bg.wasm']
const url = path => new URL(path,self.location.href).href
const allowed = new Set(SHELL.map(url))
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE)
    await Promise.all([...allowed].map(async key=>{
      const response=await fetch(key,{credentials:'omit',redirect:'error',cache:'reload'})
      if(!response.ok || /private|no-store/i.test(response.headers.get('cache-control')||''))throw Error('Uncacheable shell')
      await cache.put(key,response)
    }))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key==='helix-v1'||(key.startsWith(PREFIX)&&key!==CACHE))await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const req=event.request
  const key=req.url===url('./')?url('./index.html'):req.url
  if(req.method!=='GET'||!allowed.has(key)||req.headers.has('Authorization')||req.headers.has('Range'))return
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(key))||fetch(req)))
})

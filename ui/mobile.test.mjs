import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
test('mobile fixture is the exact dashboard subset',()=>{
  const {now,records,subsystems}=JSON.parse(read('./demo-dossier.json'))
  assert.deepEqual(JSON.parse(read('../mobile/demo.json')),{now,subsystems,records:records.filter(r=>r.code==='2276-4')})
  assert.ok(read('../mobile/demo.json').length<4096)
})
test('service worker isolates shell by cache name, method, origin and exact URL',async()=>{
  const handlers={},deleted=[],stored=[],base='https://example.org/helix/mobile/'
  const self={location:{href:base+'sw.js'},clients:{claim(){}},skipWaiting(){},addEventListener:(k,v)=>handlers[k]=v}
  const caches={keys:async()=>['other-site','helix-v1','helix-mobile-shell-1','helix-mobile-shell-2'],
    delete:k=>deleted.push(k),open:async()=>({put:k=>stored.push(k),match:k=>k})}
  vm.runInNewContext(read('../mobile/sw.js'),{URL,self,caches,fetch:async url=>new Response(url)})
  for(const k of ['install','activate']){
    let result
    handlers[k]({waitUntil(p){result=p}})
    await result
  }
  assert.deepEqual(deleted,['helix-v1','helix-mobile-shell-1'])
  assert.equal(stored.length,8)
  const request=(path,opts)=>{let result;handlers.fetch({request:new Request(new URL(path,base),opts),respondWith(p){result=p}});return result}
  assert.equal(await request('./'),base+'index.html')
  for(const path of ['../ui/demo-dossier.json','./?secret=1','https://other.example/','./user.json','./mobile.js?v=2'])assert.equal(request(path),undefined)
  assert.equal(request('index.html',{method:'POST'}),undefined)
  assert.equal(request('index.html',{headers:{Authorization:'test'}}),undefined)
})

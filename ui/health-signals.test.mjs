import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import init,* as wasm from './pkg/helix.js'
import {healthSignals} from './health-signals.js'
import {packet} from './exchange.js'
await init({module_or_path:readFileSync(new URL('./pkg/helix_bg.wasm',import.meta.url))})

const obs=(n,at,ref='Patient/example')=>({resourceType:'Observation',id:'hidden',subject:{reference:ref},
  code:{coding:[{system:'http://loinc.org',code:'8867-4',display:'Private label'}]},
  effectiveDateTime:at,valueQuantity:{code:'/min',unit:'beats/min',value:n},status:'final'})
const first=obs(62,'2026-01-01T04:00:00.123+03:00')
const second=obs(64,'2026-01-01T01:00:01.623Z')
const run=(...items)=>healthSignals(wasm,JSON.stringify({resourceType:'Bundle',entry:items.map(resource=>({resource}))}),false)
test('shipped WASM normalizes offsets, orders readings, drops identifiers and duplicate points',()=>{
  assert.equal(wasm.version(),'0.1.2')
  const [p]=run(second,first,first)
  assert.deepEqual(p,{format:'soma.helix/1',kind:'heart',origin:'helix',unit:'bpm',t:[0,1.5],values:[62,64]})
  assert.deepEqual(packet(p,'soma'),{...p,origin:'soma'})
})
test('separate subjects, bad time, nonfinal observation, conflicting values and incompatible units cannot form a trace',()=>{
  assert.throws(()=>run(first,obs(70,second.effectiveDateTime,'Patient/other')))
  assert.throws(()=>run(first,obs(70,first.effectiveDateTime)))
  for(const item of [{status:'entered-in-error'},{effectiveDateTime:'2025-02-29T01:01:01Z'},
    {effectiveDateTime:'2026-01-01'},{valueQuantity:{value:71,code:'mm',unit:'bpm'}},
    {valueQuantity:{value:71,code:'/min',comparator:'>'}}])assert.throws(()=>run({...first,...item}))
})
test('Apple Health heart and resting streams stay separate through WASM',()=>{
  const record=(kind,n)=>`<Record type="HKQuantityTypeIdentifier${kind}" startDate="2026-09-01 12:00:00 -0400" value="${n}" unit="count/min"/>`
  const traces=healthSignals(wasm,'<HealthData>'+record('HeartRate',75)+record('RestingHeartRate',60)+'</HealthData>',true)
  assert.deepEqual(traces.map(r=>[r.kind,r.values]),[['heart',[75]],['rest',[60]]])
})

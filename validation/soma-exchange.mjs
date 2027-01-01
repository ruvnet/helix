// node validation/soma-exchange.mjs /path/to/sona
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import init,* as wasm from '../ui/pkg/helix.js'
import * as helix from '../ui/exchange.js'
import {healthSignals} from '../ui/health-signals.js'
const remote=pathToFileURL(resolve(process.argv[2]||'../sona','dist/lab/exchange.js'))
assert.deepEqual(readFileSync(remote),readFileSync(new URL('../ui/exchange.js',import.meta.url)))
const soma=await import(remote.href)
const file=x=>new Blob([JSON.stringify(x)])
await init({module_or_path:readFileSync(new URL('../ui/pkg/helix_bg.wasm',import.meta.url))})
const sample='<Record type="HKQuantityTypeIdentifierHeartRate" startDate="2026-01-01 00:00:00 +0000" value="61" unit="count/min"/>'
const [heart]=healthSignals(wasm,sample,true)
assert.deepEqual(await soma.readPacket(file(heart),'helix'),heart)
for(const kind of Object.keys(soma.units)){
  const t=Array.from({length:12000},(_,i)=>i/100)
  const values=t.map((_,i)=>kind==='usb'||kind==='file'?i%2:60+i%5)
  const a=soma.packet({kind,t,values},'soma')
  const b=await helix.readPacket(file(a),'soma')
  const c=await soma.readPacket(file(helix.packet(b,'helix')),'helix')
  assert.deepEqual(c,{...a,origin:'helix'})
  await assert.rejects(soma.readPacket(file({...c,patient:'extra'}),'helix'))
}
console.log('Apple Health through WASM and all six channels passed in both directions.')

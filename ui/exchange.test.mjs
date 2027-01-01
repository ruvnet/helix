import test from 'node:test'
import assert from 'node:assert/strict'
import {packet,readPacket,validate,units} from './exchange.js'

const sample={kind:'heart',t:[1700000000,1700000001],values:[72,73],subject:'discard',study:'discard'}
test('every supported channel round trips without absolute times or extra fields',async()=>{
  for(const kind of Object.keys(units)){
    const values=['usb','file'].includes(kind)?new Float32Array([0,0.5]):[72,73]
    const p=packet({...sample,kind,values},'soma')
    const incoming=await readPacket(new Blob([JSON.stringify(p)]),'soma')
    const back=packet(incoming,'helix')
    assert.deepEqual(back,{format:'soma.helix/1',origin:'helix',kind,unit:units[kind],t:[0,1],values:[...values]})
    await assert.rejects(readPacket(new Blob([JSON.stringify(back)]),'soma'))
  }
})
test('malformed, ambiguous or identifying messages fail closed',async()=>{
  const p=packet(sample,'helix')
  for(const fields of [{format:'v2'},{origin:'unknown'},{kind:'__proto__'},{kind:['heart']},{id:'extra'},
    {live:true},{unit:'mmHg'},{values:[60,0]},{t:[0,0]},{t:[0,367*86400]},{t:[1,2]},
    {values:[NaN,1]},{t:[0,Infinity]},{values:[1,'2']},{values:[]},{t:[],values:[]},
    {kind:'camera',unit:units.camera,values:[0,256]},{kind:'usb',unit:units.usb,values:[0,1.01]}]){
    assert.throws(()=>validate({...p,...fields}))
  }
  let read=false
  await assert.rejects(readPacket({size:1000001,text(){read=true}}))
  assert.equal(read,false)
  await assert.rejects(readPacket(new Blob(['{'])))
})
test('full recording fits and overlong recording fails',async()=>{
  const t=Array.from({length:12000},(_,i)=>i/125)
  const p=packet({kind:'motion',t,values:t},'soma')
  const blob=new Blob([JSON.stringify(p)])
  assert.equal((await readPacket(blob,'soma')).t.length,12000)
  assert.throws(()=>packet({kind:'motion',t:[...t,999],values:[...t,1]},'soma'))
})

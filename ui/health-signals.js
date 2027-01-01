import {packet} from './exchange.js'

// Different LOINCs are never pooled. Only accept explicit per-minute units.
export function extract(records) {
  const traces=[]
  for (const [kind,code] of [['heart','8867-4'],['rest','40443-4']]) {
    const rows=records.filter(r=>r.code===code && Number.isSafeInteger(r.measured_at) &&
      ['bpm','/min','count/min','beats/min','{beats}/min','1/min'].includes(r.unit) &&
      Number.isFinite(r.value) && r.value>0 && r.value<=65535)
      .sort((a,b)=>a.measured_at-b.measured_at)
    if (!rows.length) continue
    if (rows.length>12000) throw Error('Choose a shorter export with at most 12,000 observations per trace.')
    const t=[],values=[]
    for(const r of rows) {
      const time=(r.measured_at-rows[0].measured_at)/1000
      if(t.at(-1)===time) {
        if(values.at(-1)!==r.value) throw Error('Conflicting readings at the same time. Check the original file.')
        continue
      }
      t.push(time)
      values.push(r.value)
    }
    traces.push(packet({kind,t,values},'helix'))
  }
  if (!traces.length) throw Error('No supported heart rate observations with timestamps and per minute units.')
  return traces
}

export function healthSignals(wasm,text,xml) {
  if(xml) {
    const records=JSON.parse(wasm.apple_health_import_json(text,'Apple Health'))
    if(records.length>=100000) throw Error('Choose a smaller Apple export to avoid truncation.')
    return extract(records)
  }
  const input=JSON.parse(text)
  const observations=input?.resourceType==='Observation'?[input]:
    input?.resourceType==='Bundle'&&Array.isArray(input.entry)?input.entry.map(e=>e?.resource):[]
  const subjects=new Set(),entry=[]
  for (const resource of observations) {
    if(resource?.resourceType!=='Observation'||!['final','amended','corrected'].includes(resource.status))continue
    if(!Array.isArray(resource.code?.coding)||!resource.code.coding.some(c=>c?.system==='http://loinc.org'&&['8867-4','40443-4'].includes(c.code)))continue
    if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(resource.effectiveDateTime))continue
    const q=resource.valueQuantity
    if(!q||q.comparator||q.system&&q.system!=='http://unitsofmeasure.org')continue
    const ref=resource.subject?.reference
    if(resource.subject && (typeof ref!=='string'||!ref))throw Error('A single subject reference is required.')
    subjects.add(ref)
    if(subjects.size>1)throw Error('Choose one subject per export.')
    // Use the coded unit when available. Drop subject, notes and identifiers before WASM.
    entry.push({resource:{resourceType:'Observation',code:resource.code,effectiveDateTime:resource.effectiveDateTime,
      valueQuantity:{value:q.value,unit:q.code??q.unit}}})
  }
  return extract(JSON.parse(wasm.fhir_import_json(JSON.stringify({resourceType:'Bundle',entry}),'FHIR')).records)
}

// SOMA ↔ Helix, local signal exchange v1. Keep both copies byte identical.
// Origin describes the last writer only. No imported trace is trusted or live.
export const units = Object.freeze({
  heart: 'bpm', rest: 'bpm', motion: 'm/s²', camera: 'green/255', usb: 'deviation', file: 'deviation'
})
const bounds = {heart:65535, rest:65535, motion:1e6, camera:255, usb:1, file:1}
const keys = 'format,kind,origin,t,unit,values'
const fail = () => {throw new Error('Invalid signal. Check the format, units, sample count and elapsed seconds.')}
export function validate(p, expected) {
  if (!p || typeof p !== 'object' || Object.keys(p).sort().join() !== keys ||
      p.format !== 'soma.helix/1' || !['soma','helix'].includes(p.origin) ||
      (expected && p.origin !== expected) || typeof p.kind !== 'string' ||
      !Object.hasOwn(units,p.kind) || units[p.kind] !== p.unit ||
      !Array.isArray(p.t) || !Array.isArray(p.values) ||
      p.t.length !== p.values.length || !p.t.length || p.t.length > 12000 || p.t[0] !== 0) fail()
  for (let i=0; i<p.t.length; i++) {
    const t=p.t[i], x=p.values[i]
    if (!Number.isFinite(t) || (i && t<=p.t[i-1]) || t>366*86400 ||
        !Number.isFinite(x) || x<0 || x>bounds[p.kind] || (p.unit==='bpm' && !x)) fail()
  }
  return p
}
export function packet({kind,t,values}, origin) {
  if (!t?.length || t.length>12000 || t.length!==values?.length || !Number.isFinite(t[0])) fail()
  return validate({format:'soma.helix/1',origin,kind,unit:units[kind],
    t:Array.from(t, v=>Number.isFinite(v) ? v-t[0] : NaN), values:Array.from(values)})
}
export async function readPacket(file,expected) {
  if (!file?.size || file.size>1000000) throw new Error('Choose a signal file up to 1 MB.')
  let data
  try {data=JSON.parse(await file.text())} catch {fail()}
  return validate(data,expected)
}

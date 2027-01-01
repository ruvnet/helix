import init,* as wasm from './pkg/helix.js'
import {healthSignals} from './health-signals.js'
self.onmessage=async ({data:file})=>{
  try {
    const xml=/\.xml$/i.test(file.name)
    if (!file.size || file.size>(xml?32000000:4000000)) throw Error()
    await init()
    self.postMessage(healthSignals(wasm,await file.text(),xml))
  } catch {
    self.postMessage(null)
  }
}

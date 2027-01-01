import {readPacket,packet,validate} from './exchange.js'
const $=id=>document.getElementById(id)
const text=(id,value)=>{$(id).textContent=value}
const titles={heart:'Heart rate',rest:'Resting heart rate',motion:'Motion',camera:'Camera light',file:'CSI recording',usb:'USB CSI'}
const fmt=x=>x.toLocaleString(undefined,{maximumSignificantDigits:5})
let traces=[],epoch=0,worker
function reset(){
  epoch++
  worker?.terminate()
  worker=null
  traces=[]
  $('kind').replaceChildren()
  $('choose').hidden=true
  $('line').removeAttribute('d')
  $('plot').setAttribute('aria-label','No data')
  $('save').disabled=$('clear').disabled=true
  for (const id of ['n','span','min','mean','max'])text(id,'…')
  text('tag','NO SOURCE')
  text('title','Waiting for a recording')
  text('status','No readings in this session.')
}
function render(){
  const p=traces[+$('kind').value]
  const a=p.values,n=a.length,lo=Math.min(...a),hi=Math.max(...a)
  text('tag','FILE  /  UNVERIFIED')
  text('title',titles[p.kind]+' · '+p.unit)
  text('n',n.toLocaleString())
  text('span',fmt(p.t.at(-1))+' s')
  text('min',fmt(lo));text('max',fmt(hi));text('mean',fmt(a.reduce((x,y)=>x+y,0)/n))
  const point=i=>(n===1?410:8+804*i/(n-1)).toFixed(2)+' '+(hi===lo?100:188-176*(a[i]-lo)/(hi-lo)).toFixed(2)
  // Preserve extrema in chronological order while bounding the path to 1,600 points.
  let d='M'+point(0)
  const step=Math.ceil(n/800)
  for(let i=0;i<n;i+=step){
    let min=i,max=i
    for(let j=i+1;j<Math.min(n,i+step);j++){
      if(a[j]<a[min])min=j
      if(a[j]>a[max])max=j
    }
    d+='L'+point(Math.min(min,max))
    if(max!==min)d+='L'+point(Math.max(min,max))
  }
  $('line').setAttribute('d',d+(n===1?'h1':'L'+point(n-1)))
  $('plot').setAttribute('aria-label',titles[p.kind]+', '+n+' samples in sample order. Range '+fmt(lo)+' to '+fmt(hi)+' '+p.unit)
  text('status','Sample order · Auto scale · Only supported observations are shown. Check against the original file.')
  $('save').disabled=false
}
async function load(file,health){
  if(!file)return
  reset()
  const id=epoch
  $('clear').disabled=false
  text('status','Reading locally…')
  try{
    if(health && (!file.size||file.size>(/\.xml$/i.test(file.name)?32000000:4000000)))throw Error()
    const result=health?await new Promise((resolve,reject)=>{
      worker=new Worker(new URL('./signals-worker.js',import.meta.url),{type:'module'})
      worker.onmessage=e=>e.data?resolve(e.data):reject()
      worker.onerror=reject
      worker.postMessage(file)
    }):[await readPacket(file,'soma')]
    if(id!==epoch)return
    traces=result.map(p=>validate(p,health?'helix':'soma'))
    traces.forEach((p,i)=>$('kind').add(new Option(titles[p.kind],String(i))))
    $('choose').hidden=traces.length===1
    render()
  }catch{
    if(id!==epoch)return
    reset()
    text('status',health?'Cannot extract a trace. Use a single person’s Apple XML or finalized FHIR heart rate with timestamps and units. Limit 12,000 readings per trace and 366 days.':'Cannot read this SOMA signal. Check the format, elapsed times and units. Limit 12,000 samples.')
  }finally{
    if(id===epoch){worker?.terminate();worker=null}
  }
}
for(const [button,input] of [['open','signalFile'],['health','healthFile']]){
  $(button).onclick=()=>$(input).click()
  $(input).onchange=e=>{const file=e.target.files[0];e.target.value='';load(file,button==='health')}
}
$('kind').onchange=render
$('clear').onclick=reset
window.addEventListener('pagehide',reset)
$('save').onclick=()=>{
  const p=traces[+$('kind').value]
  if(!p)return
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([JSON.stringify(packet(p,'helix'))],{type:'application/json'}))
  a.href=url;a.download='helix.signal.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

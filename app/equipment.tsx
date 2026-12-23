import {equipmentCost} from '@/google/classic.js'
import {type Vendor,rupees} from '@/lib/model'
import {Field} from './shell'
import {Select,Stepper} from './classic'

export const equipmentDraft=(v?:Vendor)=>({
 jcb:v?.jcbRate!=null||v?.tractorRate==null,tractor:v?.tractorRate!=null&&v.jcbRate==null,
 jcbId:v?.jcbRate!=null?v.id:'',tractorId:v?.tractorRate!=null?v.id:'',
 jcbRef:'',tractorRef:'',start:'08:00',end:'18:00',second:false,start2:'',end2:'',count:1
})
type Work=ReturnType<typeof equipmentDraft>
const pad=(v:number)=>String(v).padStart(2,'0')
function Time({label,value,set}:{label:string;value:string;set:(v:string)=>void}){
 const [h,m]=value.split(':').map(Number),period=h>=12?'PM':'AM'
 const update=(hour:number,minute:number,ap:string)=>set(pad(hour%12+(ap==='PM'?12:0))+':'+pad(minute))
 const hour=value?h%12||12:0
 return <div className="time-field"><b>{label}</b><div>
   <select aria-label={label+' hour'} required value={hour||''} onChange={e=>e.target.value?update(Number(e.target.value),m||0,period):set('')}>
    <option value="">—</option>{Array.from({length:12},(_,i)=><option key={i} value={i+1}>{pad(i+1)}</option>)}
   </select><span>:</span>
   <select aria-label={label+' minute'} value={m||0} onChange={e=>update(hour||12,Number(e.target.value),period)}>
    {Array.from({length:60},(_,i)=><option key={i} value={i}>{pad(i)}</option>)}
   </select>
   <select aria-label={label+' AM or PM'} value={period} onChange={e=>update(hour||12,m||0,e.target.value)}><option>AM</option><option>PM</option></select>
 </div></div>
}
export function machinePreview(w:Work,vendors:Vendor[]){
 const jcb=w.jcb?{vendor:w.jcbId,reference:w.jcbRef,start:w.start,end:w.end,start2:w.second?w.start2:'',end2:w.second?w.end2:''}:null
 const tractor=w.tractor?{vendor:w.tractorId,reference:w.tractorRef,count:w.count}:null
 const result={payload:{jcb,tractor},valid:false,jcbText:'Select JCB vendor.',tractorText:'Select Tractor vendor.',amount:0,issue:''}
 try{
  if(!jcb&&!tractor)throw Error('Select equipment.')
  if(jcb){
   const rate=vendors.find(v=>v.id===jcb.vendor)?.jcbRate
   if(rate==null)throw Error('Select a JCB vendor with an hourly rate.')
   if(w.second&&(!w.start2||!w.end2))throw Error('Select both session 2 times.')
   const c=equipmentCost('JCB',rate,jcb.start,jcb.end,jcb.start2,jcb.end2)
   result.jcbText=Math.floor(c.minutes/60)+' h '+c.minutes%60+' min × '+rupees(rate)+'/h = '+rupees(c.amount)
   result.amount+=c.amount
  }
  if(tractor){
   const rate=vendors.find(v=>v.id===tractor.vendor)?.tractorRate
   if(rate==null)throw Error('Select a Tractor vendor with a daily rate.')
   const c=equipmentCost('Tractor',rate,'','','','',w.count)
   result.tractorText=w.count+' × '+rupees(rate)+'/day = '+rupees(c.amount)
   result.amount+=c.amount
  }
  result.valid=true
 }catch(e){result.issue=(e as Error).message}
 return result
}
export function Equipment({w,set,vendors,preview,add}:{w:Work;set:(w:Work)=>void;vendors:Vendor[];preview:ReturnType<typeof machinePreview>;add:(t:string)=>void}){
 const patch=(p:Partial<Work>)=>set({...w,...p})
 const choose=(type:'JCB'|'Tractor')=>{
   const j=type==='JCB'
   const list=vendors.filter(v=>(j?v.jcbRate:v.tractorRate)!=null)
   return <div className="machine-vendor">
    <Select label={type+' vendor *'} value={j?w.jcbId:w.tractorId} options={list.map(v=>[v.id,v.name])} emptyLabel="Select vendor" change={id=>patch(j?{jcbId:id}:{tractorId:id})}/>
    <button type="button" className="link" onClick={()=>add(type)}>+ Add vendor</button>
   </div>
 }
 return <>
  <section className="work-part">
   <label className="choice-line"><input type="checkbox" checked={w.jcb} onChange={e=>patch({jcb:e.target.checked})}/><b>JCB Attendance</b></label>
   {w.jcb&&<>
    {choose('JCB')}
    <details><summary>Vehicle reference (optional)</summary><Field label="JCB reference"><input className="cb-input" maxLength={80} value={w.jcbRef} onChange={e=>patch({jcbRef:e.target.value})}/></Field></details>
    <b>Session 1</b>
    <div className="form-split"><Time label="Start time" value={w.start} set={start=>patch({start})}/><Time label="End time" value={w.end} set={end=>patch({end})}/></div>
    <label className="choice-line"><input type="checkbox" checked={w.second} onChange={e=>patch({second:e.target.checked})}/>Session 2 (optional)</label>
    {w.second&&<div className="form-split"><Time label="Session 2 start" value={w.start2} set={start2=>patch({start2})}/><Time label="Session 2 end" value={w.end2} set={end2=>patch({end2})}/></div>}
    <small className="cb-muted">1–2 PM lunch and gaps between sessions are excluded.</small>
    <b>{preview.jcbText}</b>
   </>}
  </section>
  <section className="work-part">
   <label className="choice-line"><input type="checkbox" checked={w.tractor} onChange={e=>patch({tractor:e.target.checked})}/><b>Tractor Attendance</b></label>
   {w.tractor&&<>
     {choose('Tractor')}
     <div className="row-top"><b>Tractor count *</b><Stepper label="Tractor count" value={w.count} min={1} change={count=>patch({count})}/></div>
     <details><summary>Vehicle reference (optional)</summary><Field label="Tractor reference / group"><input className="cb-input" maxLength={80} value={w.tractorRef} onChange={e=>patch({tractorRef:e.target.value})}/></Field></details>
     <b>{preview.tractorText}</b>
   </>}
  </section>
  {preview.issue&&<p className="cb-muted">{preview.issue}</p>}
 </>
}

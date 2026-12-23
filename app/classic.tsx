import {useEffect,useRef,useState} from 'react'
import {ChevronDown,Minus,Plus} from 'lucide-react'
import {classicShifts,labourLine} from '@/google/classic.js'
import {formatDays,rupees,type Entry,type Vendor} from '@/lib/model'
import {Field} from './shell'

export function Select({label,value,change,required=true,emptyLabel,options,disabled=false}:{label:string;value:string;change:(v:string)=>void;required?:boolean;emptyLabel?:string;options:(string|string[])[];disabled?:boolean}){
 return <Field label={label}><div className="relative min-w-0">
   <select aria-label={label} className="cb-input appearance-none pr-10! cursor-pointer" required={required} disabled={disabled} value={value} onChange={e=>change(e.target.value)}>
    {emptyLabel&&<option value="">{emptyLabel}</option>}
    {options.map(o=>{const [id,text]=Array.isArray(o)?o:[o,o];return <option key={id} value={id}>{text}</option>})}
   </select><ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none cb-muted" size={16}/>
 </div></Field>
}
export function Stepper({label,value,change,min=0,max=10000,step=1,jump=1}:{
 label:string;value:number;change:(v:number)=>void;min?:number;max?:number;step?:number;jump?:number
}){
 const timer=useRef(0),latest=useRef(change),[cleared,clear]=useState(false)
 latest.current=change
 const stop=()=>window.clearTimeout(timer.current)
 useEffect(()=>{
   window.addEventListener('blur',stop)
   document.addEventListener('visibilitychange',stop)
   return ()=>{stop();window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop)}
 },[])
 const clamp=(n:number)=>Math.min(max,Math.max(min,Math.round(n/step)*step))
 const button=(direction:number)=><button type="button" aria-label={(direction===1?'Increase ':'Decrease ')+label}
   onPointerDown={e=>{
     if(e.button!==0)return
     e.preventDefault();stop();clear(false);e.currentTarget.setPointerCapture(e.pointerId)
     let n=value,i=0
     const tick=()=>{n=clamp(n+direction*jump);latest.current(n);timer.current=window.setTimeout(tick,Math.max(85,300-18*i++))}
     tick()
   }} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
   onContextMenu={e=>e.preventDefault()} onClick={e=>{if(!e.detail){clear(false);change(clamp(value+direction*jump))}}}>
   {direction===1?<Plus size={17}/>:<Minus size={17}/>}
 </button>
 return <div className="counter">{button(-1)}
   <input type="number" min={min} max={max} step={step} inputMode={step===1?'numeric':'decimal'} aria-label={label} onFocus={e=>e.target.select()}
    value={cleared?'':value} placeholder="0" onChange={e=>{clear(e.target.value==='');change(Math.min(max,Math.max(0,Number(e.target.value))))}}
    onBlur={()=>{clear(false);const n=clamp(value);if(value!==n)change(n)}}/>
   {button(1)}</div>
}

export const empty=()=>[0,0,0,0,0,0]
export type Group={numbers:number[];hourly:boolean}
export const getGroup=(numbers=empty()):Group=>({numbers,hourly:!!numbers[4]})
const names=['Karigar','Majur']
export function attendanceValues(groups:Group[],vendor:Vendor|undefined,old?:Entry){
 const allowed=[vendor?.hasKarigar,vendor?.hasMajur].map((flag,i)=>flag!==false||!!(old&&(i?old.detail.majur:old.detail.karigar)?.some(Boolean)))
 const values=groups.map((g,i)=>!allowed[i]?empty():g.hourly?g.numbers:[...g.numbers.slice(0,4),0,0])
 const rates=old?.detail.rates||[vendor?.karigar||0,vendor?.majur||0]
 const lines=values.map((v,i)=>labourLine(v,rates[i]))
 const invalid=groups.some((g,i)=>allowed[i]&&(g.hourly&&(!g.numbers[4]||!g.numbers[5])||lines[i].count>10000||lines[i].hours>100000))
 return {values,allowed,lines,rates,invalid,workers:lines[0].workers+lines[1].workers}
}
export function LabourTabs({groups,set,data,admin,chosen}:{groups:Group[];set:(groups:Group[])=>void;data:ReturnType<typeof attendanceValues>;admin:boolean;chosen:boolean}){
 const [tab,select]=useState(0)
 const {allowed,lines}=data
 const active=allowed[tab]?tab:allowed.findIndex(Boolean)
 const enabled=[0,1].filter(i=>allowed[i])
 const buttonRefs=useRef<(HTMLButtonElement|null)[]>([])
 if(active<0)return <div className="field-notice">This vendor has no enabled labour types.</div>
 const g=groups[active]
 function patch(p:Partial<Group>){set(groups.map((group,index)=>index===active?{...group,...p}:group))}
 const row=(index:number,title:string,hint:string,step:number,max=10000)=>
  <div key={active+'-'+index} className="classic-shift"><div><b>{title}</b>{hint&&<small>{hint}</small>}</div>
   <Stepper label={names[active]+' '+title} value={g.numbers[index]} step={step} jump={index===5?.5:1} max={max}
    change={n=>patch({numbers:g.numbers.map((value,i)=>i===index?n:value)})}/></div>
 return <section className="labour-tabs">
  <div role="tablist" aria-label="Labour type">{enabled.map(i=>
    <button type="button" role="tab" id={'labour-tab-'+i} ref={el=>{buttonRefs.current[i]=el}}
      aria-controls={'labour-panel-'+i} key={i} aria-selected={active===i} tabIndex={i===active?0:-1}
      onClick={()=>select(i)} onKeyDown={e=>{
       if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
       e.preventDefault()
       const next=e.key==='Home'?enabled[0]:e.key==='End'?enabled[enabled.length-1]:enabled[(enabled.indexOf(active)+1)%enabled.length]
       select(next);buttonRefs.current[next]?.focus()
      }}>
     {names[i]}<small>{formatDays(lines[i].days)} {lines[i].days===1?'paid day':'paid days'}{admin?' · '+rupees(lines[i].amount):''}</small>
    </button>)}</div>
  {enabled.map(i=><div role="tabpanel" key={i} id={'labour-panel-'+i} aria-labelledby={'labour-tab-'+i} className="classic-crew" hidden={active!==i}>
   {active===i&&(chosen?<>
    {classicShifts.map(s=>row(s.index,s.label,s.hours+' hours',.5))}
    <label className="hourly-toggle">Hourly work<input aria-label={names[i]+' hourly work'} role="switch" type="checkbox" checked={g.hourly} onChange={e=>patch({hourly:e.target.checked})}/></label>
    {g.hourly&&<>
     {row(4,'Hourly workers','',1)}
     {row(5,'Hours per worker','',.5,24)}
     <small className="cb-muted">{formatDays(lines[i].hours)} worker-hours</small>
    </>}
    <div className="classic-subtotal"><span>Subtotal</span><b>{admin?rupees(lines[i].amount):formatDays(lines[i].days)+' days'}</b></div>
   </>:<p className="cb-muted py-4 text-center">Select a site and vendor to enter attendance.</p>)}
  </div>)}
 </section>
}

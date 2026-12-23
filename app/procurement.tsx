import {LocationPanel} from './location'
import {useMemo,useRef,useState,type FormEvent} from 'react'
import {Boxes,Wrench,Zap,Droplets,Hammer,HardHat,Settings,LayoutGrid,Minus,Check,Plus,Trash2,Truck} from 'lucide-react'
import {categories,dayIST,remaining,requestStage,openOrder,supplierLine,units} from '@/google/operations.js'
import {siteName,vendorName,dayLabel} from '@/lib/field'
import {type Supply,type Data,type Draft,type Entry,type Launch} from '@/lib/model'
import {Field,ErrorLine,time} from './shell'
import {EntryForm} from './entry'
import {Select} from './classic'
import {defaultSite} from '@/lib/smart-form'
import {saveOperation} from '@/lib/sync'

import {itemUnit,itemVariants,materials,requestItems,requestRules} from '@/lib/request-items'
export {materials}
export function unitFor(title:string){
 const item=materials.find(m=>m.toLowerCase()===title.trim().toLowerCase())
 return !item?'':item==='Cement'?'Bags':item==='Bricks'?'Nos.':'Ton'
}
export const blankSupply=():Supply=>({material:'',variant:'',unit:'Ton',since:dayIST(),rate:null})
export function Catalog({lines,set,locked}:{lines:Supply[];set:(s:Supply[])=>void;locked:boolean}){
 function patch(i:number,value:Partial<Supply>){set(lines.map((l,n)=>n===i?{...l,...value}:l))}
 return <section className="grid gap-3">
  <h3 className="font-bold text-base">Materials and rates</h3>
  <datalist id="supply-items">{materials.map(m=><option key={m}>{m}</option>)}</datalist>
  {lines.map((l,i)=><div key={i} className="supply-line">
   <div className="form-split">
    <Field label="Material *"><input list="supply-items" className="cb-input" value={l.material} disabled={locked} required maxLength={90} onChange={e=>patch(i,{material:e.target.value,unit:unitFor(e.target.value)||l.unit})}/></Field>
    <Field label="Variant"><input className="cb-input" maxLength={80} disabled={locked} value={l.variant} placeholder="Plain item" onChange={e=>patch(i,{variant:e.target.value})}/></Field>
   </div>
   <div className="price-line">
    <Select label="Unit" options={units} value={l.unit} disabled={locked} change={unit=>patch(i,{unit})}/>
    <Field label="Effective from"><input type="date" className="cb-input" value={l.since} max={locked?lines[0].since:undefined} disabled={locked} required onChange={e=>patch(i,{since:e.target.value})}/></Field>
    <Field label="Unit rate (₹)"><input className="cb-input" type="number" min="0" step=".01" placeholder="Optional" value={l.rate??''} onChange={e=>patch(i,{rate:e.target.value===''?null:+e.target.value})}/></Field>
    {!locked&&lines.length>1&&<button type="button" aria-label={'Remove item '+(i+1)} className="cb-btn iconround" onClick={()=>set(lines.filter((_,n)=>n!==i))}><Trash2 size={17}/></button>}
   </div>
  </div>)}
  {!locked&&lines.length<30&&<button type="button" className="cb-btn justify-self-start" onClick={()=>set([...lines,blankSupply()])}><Plus size={16}/>Add material or dated rate</button>}
  <small className="cb-muted">A blank variant matches only a plain item. Earlier deliveries keep their saved rates.</small>
 </section>
}
const phases=['Requested','Acknowledged','Ordered','Dispatched','Received','Complete']
export function StepBar({steps,step}:{steps:string[];step:number}){
 return <div className="step-bar" role="progressbar" aria-label={steps[step]} aria-valuenow={step+1} aria-valuemin={1} aria-valuemax={steps.length} aria-valuetext={steps[step]}>
  <span>{steps[step]}</span><small>Step {step+1} of {steps.length}</small>
  <div>{steps.map((s,i)=><i key={s} data-active={i<=step}/>)}</div>
 </div>
}
type Props={d:Data;dirty:(b:boolean)=>void;saving:(b:boolean)=>void;refresh:()=>Promise<void>;close:()=>void;launch:Launch}
const categoryIcons=[Boxes,Wrench,Zap,Droplets,Hammer,HardHat,Settings,Truck,LayoutGrid]
export function QuickRequest({d,dirty,saving,refresh,close,launch,draft,done}:Props&{draft:Draft;done:(id:string,site:string)=>void}){
 const [step,move]=useState(0),[site,pick]=useState(()=>defaultSite(d,draft))
 const [date,setDate]=useState(dayIST()),[category,choose]=useState('Materials'),[title,name]=useState(''),[variant,sub]=useState('')
 const [unit,unitSet]=useState('Bags'),[qty,quantity]=useState(''),[note,notes]=useState('')
 const [custom,setCustom]=useState(false),[choosing,setChoosing]=useState(true)
 const [error,warn]=useState(''),[busy,set]=useState(false),[op,renew]=useState(()=>crypto.randomUUID()),lock=useRef(false)
 const rules=requestRules(category,title,unit,qty)
 const active=d.sites.filter(s=>s.status==='active')
 const [adding,add]=useState(false),[confirmed,confirmId]=useState('')
 const items=useMemo(()=>requestItems(d,site,category),[d,site,category])
 const variants=useMemo(()=>itemVariants(d,site,title,date,unit),[d,site,title,date,unit])
 const ready=active.some(s=>s.id===site)&&!!date&&date<=dayIST()&&(step===0||!choosing&&rules.valid)
 function changed(){renew(crypto.randomUUID());warn('');dirty(true)}
 function scroll(){document.querySelector('dialog .cb-scroll')?.scrollTo(0,0)}
 function go(n:number){move(n);warn('');scroll()}
 function back(){
  if(step===1&&!choosing){setChoosing(true);scroll()}
  else if(step)go(step-1)
  else close()
 }
 function selectItem(item:string,nextUnit:string){
  if(item ? item!==title||custom : !custom){
   name(item);sub('');unitSet(nextUnit);quantity(requestRules(category,item,nextUnit,'').load?'1':'')
  }
  setCustom(!item);setChoosing(false);changed();scroll()
 }
 function changeCategory(c:string){
  if(c===category)return
  choose(c);name('');sub('');quantity('');setCustom(false);setChoosing(true);changed()
 }
 function typeItem(value:string){
  name(value);sub('');unitSet(itemUnit(value));quantity('')
 }
 function adjust(by:number){
  quantity(String(Math.max(0,Math.min(1e8,Number((Number(qty)+by).toFixed(3))))));changed()
 }
 async function submit(e:FormEvent){
  e.preventDefault()
  if(lock.current||!confirmed&&!ready)return
  if(step<2){go(step+1);return}
  lock.current=true;set(true);saving(true)
  try{
   const result=confirmed?{id:confirmed}:await saveOperation('record',{op,kind:'request',site,date,category,title:title.trim(),variant:variant.trim(),unit,inwardUnit:unit,quantity:+qty,note})
   confirmId(result.id);dirty(false)
   await refresh()
   dirty(false);saving(false);done(result.id,site)
  }catch(e){warn((e as Error).message)}finally{set(false);saving(false);lock.current=false}
 }
 if(adding)return <EntryForm {...{d,dirty,saving,refresh,launch}} close={()=>add(false)} draft={{kind:'newSite'}} done={id=>{pick(id);add(false);changed()}}/>
 return <form className="field-entry classic-entry" data-entry="request" onSubmit={submit} onChange={changed}>
  <StepBar steps={['Site and category',choosing?'Choose an item':'Item and quantity','Review request']} step={step}/>
  <fieldset disabled={busy} className="grid gap-4 min-w-0" key={step}>
   {step===0?<><div className="form-split">
    <Select label="Site *" options={active.map(s=>[s.id,s.name])} emptyLabel="Choose site" value={site} change={v=>{pick(v);setChoosing(true)}}/>
    <Field label="Request date"><input className="cb-input" type="date" required min="2000-01-01" max={dayIST()} value={date} onChange={e=>setDate(e.target.value)}/></Field></div>
    {!active.length&&(d.person.role==='admin'?<button type="button" className="link" onClick={()=>add(true)}>Add site</button>:<p>Ask your admin to assign an active site.</p>)}
    <h3 className="font-semibold">Category</h3>
    <div className="request-options request-categories" role="group" aria-label="Category">{categories.map((c,i)=>{
     const Icon=categoryIcons[i]
     return <button key={c} type="button" aria-pressed={c===category} onClick={()=>changeCategory(c)}><Icon size={19} aria-hidden/>{c}</button>
    })}</div>
   </>:step===1&&choosing?<>
    <p className="request-context"><b>{category}</b> · {siteName(d,site)}</p>
    <div className="request-options item-options" role="group" aria-label={category+' items'}>
     {items.map(item=><button type="button" key={item.title} aria-pressed={!custom&&title===item.title} onClick={()=>selectItem(item.title,item.unit)}>{item.title}</button>)}
     <button type="button" className="custom-item" aria-pressed={custom} onClick={()=>selectItem('','Nos.')}><Plus size={15}/>Custom item</button>
    </div>
   </>:step===1?<>
    <div className="chosen-item"><div><small>{category} · {siteName(d,site)}</small><b>{custom?'Custom item':title}</b></div>
     <button type="button" className="link" onClick={back}>Change item</button></div>
    {custom&&<Field label="Item name *"><input autoFocus className="cb-input" required maxLength={90} value={title} placeholder="Enter the item name" onChange={e=>typeItem(e.target.value)}/></Field>}
    {!!title.trim()&&<>
     <div className="request-quantity">
      <div className="mx-field"><label htmlFor="request-qty">{rules.load?'Loads *':'Quantity *'}</label><div className="counter">
       <button type="button" aria-label="Decrease quantity" disabled={+qty<=1} onClick={()=>adjust(-1)}><Minus size={16}/></button>
       <input id="request-qty" aria-label={rules.load?'Loads':'Quantity'} required type="number" min={rules.whole?1:.001} max={1e8} step={rules.whole?1:.001} inputMode={rules.whole?'numeric':'decimal'} placeholder="0" value={qty} aria-invalid={!!rules.issue} onFocus={e=>e.target.select()} onChange={e=>quantity(e.target.value)}/>
       <button type="button" aria-label="Increase quantity" disabled={+qty>=1e8} onClick={()=>adjust(1)}><Plus size={16}/></button>
      </div></div>
      <Select label={rules.load?'Delivery unit':'Unit'} value={unit} options={units} change={unitSet} disabled={rules.cement}/>
     </div>
     {rules.issue&&<small role="alert" className="form-issue">{rules.issue}</small>}
     {rules.load&&<small className="cb-muted">Enter each load’s actual quantity at delivery.</small>}
     <Field label="Variant (optional)"><input className="cb-input" maxLength={80} value={variant} placeholder="Size, grade or type" onChange={e=>sub(e.target.value)}/></Field>
     {!!variants.length&&<div className="variant-choices" role="group" aria-label="Suggested variants">{variants.map(v=><button type="button" key={v} aria-pressed={v===variant} onClick={()=>{sub(v===variant?'':v);changed()}}>{v}</button>)}</div>}
     <details className="optional-notes" open={note?true:undefined}><summary>{note?'Notes added':'Add notes'}</summary><Field label="Request notes"><textarea className="cb-input" maxLength={250} value={note} onChange={e=>notes(e.target.value)}/></Field></details>
    </>}
   </>:<dl className="entry-details">{[['Site',siteName(d,site)],['Date',dayLabel(date,true)],['Category',category],['Item',[title,variant].filter(Boolean).join(' · ')],['Requested',qty+' '+(rules.load?(+qty===1?'load':'loads')+' · '+unit+' per delivery':unit)],['Notes',note]].map(([k,v])=>v&&<div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
  </fieldset>
  <div className="entry-actions"><ErrorLine error={error}/><div className="row-buttons justify-end">
   <button type="button" className="cb-btn" disabled={busy||!!confirmed} onClick={back}>{step?'Back':'Cancel'}</button>
   {!(step===1&&choosing)&&<button className="cb-btn cb-btn-ink" key={step} disabled={busy||!confirmed&&!ready}>{busy?'Saving…':confirmed?'Refresh saved request':step===0?'Continue':step===1?'Review request':'Create request'}</button>}
  </div></div>
 </form>
}
export function OrderFlow({order,d,dirty,saving,refresh,close,launch}:Props&{order:Entry}){
 const stage=requestStage(order,d.entries),left=remaining(order,d.entries),unit=order.detail.inwardUnit||order.unit
 const destination=d.sites.find(site=>site.id===order.site)
 const admin=d.person.role==='admin',editable=admin&&openOrder(order,d.entries)&&d.sites.some(s=>s.id===order.site&&s.status==='active')
 const [expected,expect]=useState(dayIST()),[vendor,select]=useState(''),[vehicle,reg]=useState(''),[reason,explain]=useState('')
 const [confirmed,mark]=useState(false)
 const [stop,end]=useState(''),[child,enter]=useState<Draft>(),[receipt,link]=useState('')
 const [error,warn]=useState(''),[busy,set]=useState(false),[op,renew]=useState(()=>crypto.randomUUID()),lock=useRef(false)
 const supply={material:order.title,variant:order.detail.variant||'',unit,since:expected,rate:null}
 const candidates=d.vendors.filter(v=>supplierLine(v,order.site,order.title,supply.variant,unit,expected))
 const selected=candidates.find(v=>v.id===vendor)
 const clean=(s='')=>s.trim().replace(/\s+/g,' ').toLowerCase()
 const deliveries=d.entries.filter(e=>e.kind==='receipt'&&e.site===order.site&&e.vendor===order.vendor)
 const possible=deliveries.filter(e=>!e.link&&e.detail.vehicle&&e.date>=order.date&&clean(e.title)===clean(order.title)&&clean(e.detail.variant)===clean(order.detail.variant)&&e.unit===unit&&(order.unit==='Loads'||e.quantity<=left))
 const target=possible.find(e=>e.id===receipt)
 const index=phases.indexOf(stage)
 function changed(){renew(crypto.randomUUID());dirty(true);warn('')}
 async function save(e:FormEvent){
  e.preventDefault()
  if(lock.current)return
  if(!confirmed&&!stop&&stage==='Dispatched'&&!target){launch({kind:'receipt',order,site:order.site,vendor:order.vendor});return}
  set(true);lock.current=true;saving(true);warn('')
  try{
   if(!confirmed)await saveOperation('record',{kind:target&&!stop?'linkDelivery':'flow',id:order.id,site:order.site,version:order.version,stage:stop||phases[index+1],expected,vendor,vehicle,reason,op,receipt,receiptVersion:target?.version})
   mark(true);dirty(false);await refresh()
  }catch(e){
   const message=(e as Error).message
   warn(stage==='Ordered'&&!vehicle.trim()&&message==='Check the vehicle number.'?'This Google Sheets installation requires a vehicle number. Update the company script to allow dispatch without one.':message)
  }finally{lock.current=false;set(false);saving(false)}
 }
 if(child)return <><h3 className="text-xl font-bold">Add supplier</h3><EntryForm {...{d,dirty,saving,refresh,launch}} close={()=>enter(undefined)} draft={child} done={id=>{select(id);enter(undefined);changed()}}/></>
 const received=Number((order.quantity-left).toFixed(3))
 return <form className="field-entry classic-entry" data-entry="order" onSubmit={save} onChange={changed}>
  {index>=0?<StepBar steps={phases} step={stage==='Dispatched'&&received>0?4:index}/>:<strong>{stage} · {order.detail.reason}</strong>}
  <div className="order-summary">
   <b>{order.title}{supply.variant?' · '+supply.variant:''}</b>
   <small>{siteName(d,order.site)} · {order.detail.category} · {dayLabel(order.date,true)}</small>
   {order.note&&<p>{order.note}</p>}
   <div className="inline-stats">{[['Requested',order.quantity],['Received',received],['Remaining',left]].map(([k,n])=><span key={k}>{k}<b>{Number(Number(n).toFixed(3))} {n===1&&order.unit==='Loads'?'Load':order.unit}</b></span>)}</div>
   <progress aria-label="Received" className="mx-meter" value={received} max={order.quantity}/>
   {order.vendor&&<p>{vendorName(d,order.vendor)} · Due {dayLabel(order.detail.expected!,true)} {order.detail.vehicle&&' · '+order.detail.vehicle}</p>}
  </div>
  {destination&&(stage==='Ordered'||stage==='Dispatched')&&<details className="dispatch-location">
   <summary className="link">Share location</summary>
   <LocationPanel key={destination.id+'-'+destination.version} site={destination}/>
  </details>}
  <fieldset disabled={busy||confirmed} className="grid gap-3 min-w-0">
   {editable&&(stop?<Field label={'Reason for marking '+stop.toLowerCase()}><input className="cb-input" value={reason} onChange={e=>explain(e.target.value)} maxLength={250} required/></Field>:
    stage==='Acknowledged'?<>
     <Field label="Expected delivery"><input type="date" className="cb-input" required min={order.date} value={expected} onChange={e=>{select('');expect(e.target.value)}}/></Field>
     <div className="row-top"><b>Eligible suppliers</b><button type="button" className="link" disabled={!expected} onClick={()=>enter({kind:'vendor',title:'Supplier',site:order.site,supply})}>+ Add supplier</button></div>
     <div className="supplier-options">{candidates.map(v=><label key={v.id} className="choice-line"><input type="radio" name="supplier" checked={vendor===v.id} onChange={()=>select(v.id)}/>{v.name}</label>)}</div>
     {!candidates.length&&<p className="cb-muted">No active supplier matches this site, item, variant, unit and date.</p>}
    </>:stage==='Ordered'?<Field label="Vehicle number (optional)"><input className="cb-input" value={vehicle} maxLength={22} placeholder="Can be added when receiving stock" onChange={e=>reg(e.target.value)}/></Field>:
    stage==='Dispatched'&&possible.length>0?<Select label="Delivery" value={receipt} change={link} options={possible.map(e=>[e.id,e.reference+' · '+e.quantity+' '+unit])} required={false} emptyLabel="Record a new delivery"/>:null)}
   <details><summary className="link">Request history</summary>
    {order.detail.events?.map(event=><p className="py-1" key={event.stage}>{event.stage} · {event.by} · {time(event.at)}</p>)}
    {deliveries.filter(e=>e.link===order.id).map(e=><p key={e.id} className="py-1">{e.reference} · {e.quantity} {e.unit} · {dayLabel(e.date,true)}</p>)}
   </details>
  </fieldset>
  <div className="entry-actions"><ErrorLine error={error}/><div className="row-buttons justify-end">
   {editable&&!stop&&!confirmed&&<button type="button" className="link mr-auto" disabled={busy} onClick={()=>end(index<=1?'Rejected':'Cancelled')}>{index<=1?'Reject':'Cancel order'}</button>}
   <button className="cb-btn" type="button" disabled={busy} onClick={()=>stop&&!confirmed?end(''):close()}>{stop&&!confirmed?'Back':'Done'}</button>
   {editable&&<button className="cb-btn cb-btn-ink" disabled={busy||!stop&&stage==='Acknowledged'&&!selected}>{stage==='Dispatched'?<Truck size={16}/>:<Check size={16}/>}{busy?'Saving…':confirmed?'Refresh order':stop?'Confirm':target?'Link delivery':['Acknowledge','Confirm order','Dispatch','Receive'][index]}</button>}
  </div></div>
 </form>
}

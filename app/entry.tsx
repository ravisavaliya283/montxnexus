import {MapField} from './location'
import {validMaps} from '@/google/classic.js'
import {defaultSite,labourDefault,duplicateName,referenceIssue,suggestions,stockLimit} from '@/lib/smart-form'
import {useDecision} from './one-flow'
import {useState,useRef,useEffect,type FormEvent} from 'react'
import {Copy,Check,LoaderCircle,RotateCcw,ArrowLeft} from 'lucide-react'
import {units,trades,dayIST,workCharge,remaining,stockLines,balances} from '@/google/operations.js'
import {expenseTypes,incomeTypes,salaryModes,expenseModes} from '@/google/classic.js'
import {saveOperation} from '@/lib/sync'
import {supplierLine} from '@/google/operations.js'
import {Catalog,blankSupply,materials,unitFor} from './procurement'
import {rupees,formatDays,type Data,type Draft,type Operation,type Entry} from '@/lib/model'
import {formTitle,dayLabel} from '@/lib/field'
import {Field,ErrorLine} from './shell'
import {LabourTabs,getGroup,attendanceValues,Select} from './classic'
import {Equipment,equipmentDraft,machinePreview} from './equipment'
import {Inward,inwardDraft,inwardValues} from './inward'


const modalButtons:Record<Operation,string>={newSite:'Save site',vendor:'Save vendor',attendance:'Save attendance',receipt:'Save entry',request:'Create request',use:'Record usage',waste:'Record wastage',payment:'Record payment',salary:'Save',expense:'Save expense',income:'Save income',machine:'Save attendance'}
type Props={d:Data;draft:Draft;refresh:()=>Promise<void>;dirty:(v:boolean)=>void;saving:(v:boolean)=>void;done:(id:string,site:string,kind:Operation,date:string)=>void;close:()=>void;launch:(draft:Draft)=>void}

export function EntryForm(props:Props){
 const ask=useDecision()
 const {d,draft,done,dirty,refresh,saving,close,launch}=props
 const {editVendor:ev,entry:existing,order}=draft,admin=d.person.role==='admin'
 const [k,chooseKind]=useState(draft.kind)
 const finance=k==='expense'||k==='income',salary=k==='salary',payment=k==='payment',att=k==='attendance',machine=k==='machine',inward=k==='receipt'
 const consuming=k==='use'||k==='waste'
 const activeSites=d.sites.filter(s=>s.status==='active'||payment||salary||s.id===existing?.site)
 const [initialSite]=useState(()=>defaultSite(d,draft))
 const [site,setSite]=useState(initialSite),[date,setDate]=useState(draft.date||existing?.date||dayIST())
 const [vendor,setVendor]=useState(()=>existing?.vendor??(att&&initialSite?labourDefault(d,initialSite,draft.vendor):draft.vendor||''))
 const [name,setName]=useState(ev?.name||(k==='vendor'?'':draft.title)||order?.title||existing?.title||'')
 const [location,locate]=useState(''),[mapUrl,setMap]=useState(''),[phone,setPhone]=useState(ev?.phone||'')
 const [type,setType]=useState<string>(ev?.type||draft.title||'Labour'),[status,setStatus]=useState<string>(ev?.status||'active')
 const [description,setDescription]=useState(ev?.description||''),[payee,setPayee]=useState('')
 const [ids,assign]=useState<string[]>(ev?.sites||[initialSite].filter(Boolean))
 const [groups,setGroups]=useState(()=>[getGroup(existing?.detail.karigar),getGroup(existing?.detail.majur)])
 const [hasKarigar,offerK]=useState(ev?.hasKarigar??true),[hasMajur,offerM]=useState(ev?.hasMajur??true)
 const [kr,setKr]=useState(String(ev?.karigar??'')),[mr,setMr]=useState(String(ev?.majur??''))
 const [jr,setJr]=useState(String(ev?.jcbRate??'')),[tr,setTr]=useState(String(ev?.tractorRate??''))
 const [work,setWork]=useState(()=>equipmentDraft(d.vendors.find(v=>v.id===draft.vendor)))
 const [childMachine,setMachine]=useState('')
 const [tx,setTx]=useState<string>(existing?.detail.type||'withdrawal')
 const [category,setCategory]=useState(k==='expense'?expenseTypes[0]:k==='income'?incomeTypes[0]:'Materials')
 const [unit,choose]=useState(draft.unit||order?.detail.inwardUnit||order?.unit||existing?.unit||'Bags')
 const [quantity,setQty]=useState(existing?String(existing.quantity):''),[rate,setRate]=useState(''),[amount,setAmount]=useState(existing?.amount?String(existing.amount):'')
 const [mode,setMode]=useState(existing?.detail.mode||'Cash')
 const [reference,setRef]=useState(existing?.reference||''),[vehicle,setVehicle]=useState(existing?.detail.vehicle||order?.detail.vehicle||'')
 const [variant,setVariant]=useState(draft.variant||'')
 const [material,setMaterial]=useState(()=>inwardDraft(existing||order))
 const [catalog,setCatalog]=useState(()=>ev?.catalog?.length?ev.catalog:[draft.supply||blankSupply()])
 const [note,setNote]=useState(existing?.note||'')
 const [error,warn]=useState(''),[busy,pending]=useState(false),[child,enter]=useState<Draft>()
 const form=useRef<HTMLFormElement>(null)
 useEffect(()=>{form.current?.closest('.cb-scroll')?.scrollTo(0,0)},[child])
 const [op,renew]=useState(()=>crypto.randomUUID()),inFlight=useRef(false)
 const [confirmed,confirmId]=useState('')
 const changed=()=>{dirty(true);warn('');renew(crypto.randomUUID())}
 const siteOptions=activeSites.map(s=>[s.id,s.name])
 // A newly created site can be paused, so it may only be available for assignments.
 useEffect(()=>{
   if(site&&!activeSites.some(s=>s.id===site)){setSite('');setVendor('')}
 },[site,d.sites])
 const validIds=ids.filter(id=>d.sites.some(s=>s.id===id))
 const kindTrade=att||salary?'Labour':machine?'Machinery':inward?'Supplier':''
 const eligible=d.vendors.filter(v=>inward&&existing?v.id===existing.vendor:
    (!inward||(!order||v.id===order.vendor)&&supplierLine(v,site,name,material.variant,unit,date))&&(salary||v.sites.includes(site))&&(v.status==='active'||payment||salary||existing?.vendor===v.id)&&(!kindTrade||v.type===kindTrade))
 const selected=eligible.find(v=>v.id===vendor)
 const dateEntries=att&&selected?d.entries.filter(e=>e.kind==='attendance'&&e.site===site&&e.vendor===vendor):[]
 const recent=dateEntries.filter(e=>e.date<date).sort((a,b)=>b.date.localeCompare(a.date))[0]
 const duplicate=!existing&&vendor?dateEntries.find(e=>e.date===date):undefined
 const attendance=attendanceValues(groups,selected,existing)
 const machinery=machinePreview(work,eligible)
 const price=inward&&!existing?supplierLine(selected,site,name,material.variant,unit,date)?.rate:null
 const rateKey=JSON.stringify([vendor,name,material.variant,unit,date,site])
 const [manualRate,override]=useState('')
 const deliveryRate=manualRate===rateKey?rate:String(price??'')
 const delivery=inwardValues(material,name,unit,quantity,deliveryRate)

 const stock=consuming?stockLines(d.entries.filter(e=>e.site===site)).filter(s=>s.available>0):[]
 const due=admin&&payment?balances(d.entries).find(b=>b.site===site&&b.vendor===vendor)?.due||0:0
 const unpriced=payment&&d.entries.some(e=>e.site===site&&e.vendor===vendor&&e.kind==='receipt'&&e.detail.unpriced)
 const noVendor=k==='vendor'&&(type==='Labour'?!hasKarigar&&!hasMajur:!validIds.length||type==='Machinery'&&!jr&&!tr)
 const needsSite=!['vendor','newSite','salary','income','expense'].includes(k)
 const nameIssue=k==='vendor'&&duplicateName(d.vendors,name,ev?.id)?'This vendor already exists.':k==='newSite'&&duplicateName(d.sites,name)?'This site already exists.':''
 const refIssue=existing||inward&&!selected?'':referenceIssue(d.entries,k,vendor,reference)
 const limit=consuming&&name&&date?stockLimit(d.entries,site,name,variant,unit,date):undefined
 const qtyIssue=limit!==undefined&&Number(quantity)>limit?'Only '+limit+' '+unit+' can be used on this date.':''
 const amountIssue=payment&&selected&&Number(amount)>due?'Enter an amount within the outstanding balance.':''
 const hints=finance?suggestions(d.entries,k,site,category):undefined
 const needsStock=consuming&&!stock.some(s=>s.title===name&&s.unit===unit&&s.variant===variant)
 const disabled=busy||k==='newSite'&&!validMaps(mapUrl.trim())||needsStock||!!(nameIssue||refIssue||qtyIssue||amountIssue)||!!duplicate||noVendor||
   needsSite&&!site||!!kindTrade&&!machine&&!selected||att&&(!attendance.workers||attendance.invalid)||
   machine&&!machinery.valid||payment&&(!selected||due<=0||unpriced)
 function resetSite(value:string){
   setSite(value)
   const preferred=d.vendors.find(v=>v.id===draft.vendor&&v.sites.includes(value))?.id
   if(!salary)setVendor(att?labourDefault(d,value,preferred):inward?preferred||'':'')
   if(consuming){setName('');setVariant('');setQty('')}
   if(machine)setWork({...work,jcbId:preferred&&work.jcb?preferred:'',tractorId:preferred&&work.tractor?preferred:''})
   changed()
 }
 function openChild(sub:Draft){enter(sub);dirty(true)}
 function copy(e:Entry){setGroups([getGroup(e.detail.karigar),getGroup(e.detail.majur)]);changed()}
 function payload(){
   if(k==='newSite')return {name,location,mapUrl,status,op}
   if(k==='vendor')return {kind:k,id:ev?.id,version:ev?.version,name,phone,type,hasKarigar,hasMajur,
    karigar:hasKarigar?Number(kr):0,majur:hasMajur?Number(mr):0,jcbRate:jr===''?null:Number(jr),tractorRate:tr===''?null:Number(tr),sites:validIds,status,description,catalog:type==='Supplier'?catalog:undefined,op}
   const common={kind:k,site,date,op,id:existing?.id,version:existing?.version,note}
   if(att)return {...common,vendor,karigar:attendance.values[0],majur:attendance.values[1]}
   if(machine)return {...common,equipment:machinery.payload}
   if(salary)return {...common,vendor,type:tx,amount:Number(amount),mode}
   if(inward)return {...common,title:name,vendor,unit,link:order?.id,reference,vehicle,...delivery.payload}
   if(finance||payment)return {...common,title:name,vendor:k==='income'?'':vendor,amount:Number(amount),mode,category,reference,payee}
   return {...common,title:name,quantity:Number(quantity),unit,variant}
 }
 async function submit(e:FormEvent){
   e.preventDefault()
   if(inFlight.current||disabled&&!confirmed)return
   inFlight.current=true;pending(true);saving(true);warn('')
   try{
    const result=confirmed?{id:confirmed}:await saveOperation(k==='newSite'?'newSite':'record',payload())
    confirmId(result.id);dirty(false)
    try{await refresh()}catch{throw Error('Saved. Refresh failed. Retry without changing the form to reload this entry safely.')}
    dirty(false);done(result.id,k==='newSite'?result.id:site,k,date)
   }catch(e){warn((e as Error).message)}finally{inFlight.current=false;pending(false);saving(false)}
 }
 const input=(label:string,value:string,set:(s:string)=>void,placeholder='',length=90,required=true)=>{
  const issue=set===setName?nameIssue:set===setRef?refIssue:''
  const options=set===setName?hints?.titles:set===setPayee?hints?.names:undefined
  const list=options?.length?(set===setName?'recent-titles':'recent-names'):undefined
  return <Field label={label}><input className="cb-input" value={value} onChange={e=>set(e.target.value)} placeholder={placeholder} required={required} maxLength={length} list={list} aria-invalid={!!issue} pattern={required?'.*\\S.*':undefined}/>
   {list&&<datalist id={list}>{options?.map(o=><option key={o} value={o}/>)}</datalist>}
   {issue&&<small className="form-issue" role="alert">{issue}</small>}
  </Field>
 }
 const numeric=(label:string,value:string,set:(s:string)=>void,step='.01',required=true,zero=false)=>{
  const issue=set===setAmount?amountIssue:set===setQty?qtyIssue:''
  return <Field label={label}><input className="cb-input" type="number" required={required} min={zero?'0':step} step={step} inputMode="decimal" value={value} onChange={e=>set(e.target.value)} aria-invalid={!!issue} placeholder={set===setQty?'Enter quantity':zero?'0.00':'Enter amount'}/>
   {issue&&<small className="form-issue" role="alert">{issue}</small>}
  </Field>
 }
 const addSite=admin&&<button type="button" className="link justify-self-start" onClick={()=>openChild({kind:'newSite'})}>+ Add site</button>
 const addVendor=admin&&!existing&&!order&&<button type="button" className="link" disabled={inward&&!name.trim()} onClick={()=>switchContext(()=>openChild({kind:'vendor',site,title:kindTrade||'General',supply:inward?{material:name,variant:material.variant,unit,since:date,rate:null}:undefined}))}>+ Add {inward?'supplier':'vendor'}</button>
 const dateField=<Field label="Date *"><input className="cb-input" type="date" value={date} required max={dayIST()} disabled={!!existing&&!salary} onChange={e=>setDate(e.target.value)}/></Field>
 function switchContext(apply:()=>void){
  if(att&&(groups.some(g=>g.numbers.some(Boolean))||note)){
   ask({prompt:'Clear the shift counts and notes before switching site or vendor?',apply:()=>{
    setGroups([getGroup(),getGroup()]);setNote('');apply()
   }})
  }else if(payment&&(amount||reference||note)){
   ask({prompt:'Clear these payment details before switching site or vendor?',apply:()=>{
    setAmount('');setRef('');setNote('');apply()
   }})
  }else apply()
 }
 const siteField=<Select label={finance?'Site / Project':salary?'Site':'Site *'} value={site} change={value=>switchContext(()=>resetSite(value))} required={!finance&&!salary}
    options={salary&&vendor?siteOptions.filter(([id])=>selected?.sites.includes(id)):siteOptions}
    emptyLabel={finance?'General / Office':salary?'Not site-specific':siteOptions.length?'Select site':'No active sites'} disabled={!!existing||!!order}/>
 const vendorField=<Select label={inward?'Supplier *':finance?'Linked vendor':'Vendor *'} value={selected?.id||''} change={v=>switchContext(()=>{setVendor(v);if(salary&&!d.vendors.find(x=>x.id===v)?.sites.includes(site))setSite('')})}
     options={eligible.map(v=>[v.id,v.name])} required={!finance} emptyLabel={finance?'Paid directly':inward?'Select supplier':'Select vendor'} disabled={!!existing||!!order||!salary&&!site}/>
 const notes=<details className="optional-notes" open={existing?.note?true:undefined}><summary>{note?'Notes added':'Add notes'}</summary>{input(salary?'Notes / reference':inward?'Remarks (optional)':'Notes (optional)',note,setNote,att?'Work details or attendance note':'',250,false)}</details>
 const statusField=<Select label="Status" options={k==='newSite'?[['active','Active'],['paused','Paused']]:[['active','Active'],['inactive','Inactive']]} value={status} change={setStatus}/>
 const cancel=child?()=>{enter(undefined);setMachine('');dirty(true)}:close
 if(child)return <>
   <button className="link inline-flex gap-2 items-center justify-self-start" type="button" onClick={cancel}><ArrowLeft size={16}/>Back to {formTitle(draft).toLowerCase()}</button>
   <h3 className="text-xl font-bold">{formTitle(child)}</h3>
   <EntryForm key={child.kind} {...props} close={cancel} draft={child} dirty={()=>dirty(true)} done={(id,_,kind)=>{
     if(kind==='newSite'){resetSite(id);assign(old=>[...old,id])}
     else if(childMachine){setWork(childMachine==='JCB'?{...work,jcbId:id}:{...work,tractorId:id});setMachine('')}
     else setVendor(id)
     enter(undefined);changed()
   }}/>
 </>
 const updateLabel=draft.supply?'Save supplier':existing?(att?'Update attendance':inward?'Save rates':'Update transaction'):ev?'Update vendor':modalButtons[k]
 return <form ref={form} data-entry={k} onSubmit={submit} onChange={changed} className="field-entry classic-entry">
  <fieldset disabled={busy||!!confirmed} className="grid gap-4 min-w-0">
   {k==='newSite'?<>
    {input('Site name *',name,setName,'e.g. Vinzol Heights',150)}
    {input('Location *',location,locate,'City, area or full address',200)}
    <MapField value={mapUrl} set={setMap} address={location}/>
    {statusField}
   </>:k==='vendor'?<>
    <div className="form-split">{input('Vendor name *',name,setName,'Company or contractor name',150)}
     <Select label="Vendor type" options={trades} disabled={!!draft.supply} value={type} change={setType}/></div>
    <div className="form-split"><Field label="Mobile number (optional)"><input type="tel" autoComplete="tel" inputMode="tel" maxLength={22} className="cb-input" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+91"/></Field>
     {draft.supply?<span className="state-pill good">Active</span>:statusField}</div>
    {type==='Supplier'&&<Catalog lines={catalog} set={lines=>{setCatalog(lines);changed()}} locked={!!draft.supply}/>}
    {type==='Labour'&&<fieldset className="label-block"><legend>Labour types *</legend>
     <div className="form-split">
      <div><label className="choice-line"><input type="checkbox" checked={hasKarigar} onChange={e=>offerK(e.target.checked)}/>Karigar</label>
       {hasKarigar&&numeric('Karigar rate (₹ / day) *',kr,setKr,'.01',true,true)}</div>
      <div><label className="choice-line"><input type="checkbox" checked={hasMajur} onChange={e=>offerM(e.target.checked)}/>Majur</label>
       {hasMajur&&numeric('Majur rate (₹ / day) *',mr,setMr,'.01',true,true)}</div>
     </div>{!hasKarigar&&!hasMajur&&<small role="alert">Select at least one labour type.</small>}
    </fieldset>}
    {type==='Machinery'&&<>
     <div className="form-split">{numeric('JCB hourly rate (₹)',jr,setJr,'.01',false,true)}{numeric('Tractor daily rate (₹)',tr,setTr,'.01',false,true)}</div>
     <small className="cb-muted">Leave a rate blank for equipment the vendor does not offer. Enter 0 for a free rate.</small>
    </>}
    <fieldset className="label-block"><legend>Assign sites</legend>
     <div className="site-choices">{d.sites.map(s=><label className="choice-line" key={s.id}><input type="checkbox" disabled={!!draft.supply&&draft.site===s.id} checked={ids.includes(s.id)} onChange={e=>assign(e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/><span>{s.name}{s.status==='paused'?' · Paused':''}</span></label>)}</div>
     {!d.sites.length&&<p>Add your first site to assign this vendor.</p>}{!draft.supply&&addSite}
    </fieldset>
    <details className="optional-notes" open={ev?.description?true:undefined}><summary>{description?"Description added":"Add description or notes"}</summary><Field label="Description / notes"><textarea className="cb-input h-auto! py-3!" rows={2} maxLength={500} value={description} onChange={e=>setDescription(e.target.value)}/></Field></details>
    {type==='Labour'&&<small className="cb-muted">Rates are saved with each attendance entry. Earlier wages stay unchanged.</small>}
   </>:salary?<>
     <div className="form-split">{dateField}<Select label="Type" options={[[ 'withdrawal','Withdrawal / Advance'],['payment','Salary payment']]} value={tx} change={setTx}/></div>
     <div className="form-split">{vendorField}{siteField}</div>
     {!eligible.length&&addVendor}
     <div className="form-split">{numeric('Amount ₹',amount,setAmount)}<Select label="Mode" value={mode} options={salaryModes} change={setMode}/></div>
     {notes}
   </>:finance?<>
    <div className="entry-three">
     <Select label="Entry type *" options={[[ 'expense','Expense'],['income','Income']]} value={k} change={value=>{
       chooseKind(value as Operation);setCategory(value==='expense'?expenseTypes[0]:incomeTypes[0]);setVendor('');setMode('Cash')
     }}/>{dateField}{siteField}</div>
    <div className="form-split"><Select label="Category *" value={category} change={setCategory} options={k==='expense'?expenseTypes:incomeTypes}/>{input('Description *',name,setName)}</div>
    <div className="form-split">{numeric('Amount (₹) *',amount,setAmount)}{input(k==='expense'?'Payee / Supplier':'Received from',payee,setPayee,'',150,false)}</div>
    <div className="form-split"><Select label="Payment mode" value={mode} options={k==='expense'?expenseModes:salaryModes} change={v=>{setMode(v);setVendor('')}}/>
     {input('Bill / Receipt reference (optional)',reference,setRef,'',45,false)}</div>
    {mode==='Credit / Due'&&(site?<div className="machine-vendor">{vendorField}{addVendor}</div>:<p className="cb-muted">Select a site to link a vendor balance.</p>)}
    {notes}
   </>:<>
    <div className={att?'entry-three':'form-split'}>{dateField}{siteField}{att&&vendorField}</div>
    {!siteOptions.length&&<div className="field-notice">Choose an active site to get started. {addSite}</div>}
    {att&&!site&&siteOptions.length>0&&<small className="cb-muted">Choose a site to see its labour vendors.</small>}
    {att&&!existing&&<div className="mini-actions">
      {site&&addVendor}
      {site&&!eligible.length&&!admin&&<span>Ask your admin to assign a vendor to this site.</span>}
      {att&&!duplicate&&recent&&<button type="button" className="link" onClick={()=>copy(recent)}><Copy size={14}/>Copy crew from {dayLabel(recent.date)}</button>}
    </div>}
    {att&&!!selected&&<>
      {duplicate&&<div className="field-notice" role="alert">Attendance already exists for {dayLabel(date)}. <button className="link" type="button" onClick={()=>{
        const apply=()=>{dirty(false);launch({kind:'attendance',site,vendor,entry:duplicate})}
        if(!attendance.workers&&!note)apply();else ask({prompt:'Discard this draft and open the existing entry?',apply})
      }}>Edit existing attendance</button></div>}
      {!duplicate&&<LabourTabs data={attendance} admin={admin} groups={groups} chosen={!!selected} set={next=>{setGroups(next);changed()}}/>}
      {attendance.invalid&&<small role="alert" className="cb-muted">Check the shift counts. For hourly work enter both workers and hours.</small>}
    </>}
    {machine&&<Equipment w={work} set={next=>{setWork(next);changed()}} preview={machinery} vendors={eligible} add={t=>{setMachine(t);openChild({kind:'vendor',site,title:'Machinery'})}}/>}
    {inward&&<>

      {existing?<div className="field-notice">{name} · {quantity} {unit} · {reference}</div>:order?<div className="field-notice"><b>{order.title}</b><p>{remaining(order,d.entries)} {order.unit==='Loads'&&remaining(order,d.entries)===1?'Load':order.unit} outstanding{order.unit==='Loads'?' · Record one load at a time':''}</p></div>:<>
       <div className="form-split">
        <Field label={inward?'Material type *':'Item or material'}><input className="cb-input" list="mx-items" maxLength={90} required value={name} placeholder="Choose or type an item" onChange={e=>{
         const val=e.target.value;setName(val);setMaterial(inwardDraft());if(unitFor(val))choose(unitFor(val))
        }}/></Field>
        <datalist id="mx-items">{materials.map(m=><option key={m} value={m}/>)}</datalist>
        <Select label="Unit" value={unit} options={units} change={choose}/>
       </div>
      </>}
      <>
       {!existing&&<div className="form-split">{input('Vehicle number *',vehicle,setVehicle,'e.g. GJ 01 AB 1234',22)}{input('Challan number *',reference,setRef,'e.g. CH-012',45)}</div>}
       <Inward data={material} set={next=>{setMaterial(next);changed()}} values={delivery} name={name} unit={unit} quantity={quantity} setQty={setQty} rate={deliveryRate} setRate={value=>{override(rateKey);setRate(value)}} existing={existing} locked={!!order}
        supplier={<>{vendorField}{!existing&&site&&<div className="row-buttons">{addVendor}{!!name.trim()&&!eligible.length&&<small role="status">No eligible supplier. Check the date and variant.</small>}</div>}</>}/>
      </>
    </>}
    {consuming&&<>
     <Select label="Stock on hand" value={name?JSON.stringify([name,unit,variant]):''} emptyLabel={stock.length?'Choose stock':'No stock at this site'} options={stock.map(x=>[JSON.stringify([x.title,x.unit,x.variant]),[x.title,x.variant].filter(Boolean).join(' · ')+' · '+x.available+' '+x.unit])} change={v=>{const [title,u,vtype]=v?JSON.parse(v):['','',''];setName(title);setVariant(vtype);choose(u);setQty('')}}/>
     {numeric(unit&&name?'Quantity ('+unit+')':'Quantity',quantity,setQty,'.001')}
     {limit!==undefined&&!qtyIssue&&<small className="cb-muted" role="status">Available for this date · {limit} {unit}{Number(quantity)>0?' · Remaining '+Number((limit-Number(quantity)).toFixed(3))+' '+unit:''}</small>}
    </>}
    {payment&&<>
     {vendorField}
     {vendor&&<div className="field-notice row-top"><b>Due {rupees(due)}</b>{due>0&&<button type="button" className="link" onClick={()=>{setAmount(String(due));changed()}}>Use full balance</button>}</div>}
     {selected&&due<=0&&<small role="status">No outstanding balance for this vendor at this site.</small>}
     {selected&&Number(amount)>0&&!amountIssue&&<small role="status" className="cb-muted">Balance after payment · {rupees(due-Number(amount))}</small>}
     {unpriced&&<p role="alert">Enter missing delivery rates before settling this balance.</p>}
     <div className="form-split">{numeric('Payment amount (₹)',amount,setAmount)}<Select label="Mode" value={mode} options={salaryModes} change={setMode}/></div>
     {input('Transaction reference / note',reference,setRef,'',45,false)}
    </>}
    {!(inward&&existing)&&(!att||selected&&!duplicate)&&notes}
   </>}
  </fieldset>
  <div className="entry-actions">
   <ErrorLine error={error}/>
   <div className="classic-footer">
    {att&&selected&&!duplicate&&<div className="classic-summary" aria-live="polite">
     <div><small>Paid days</small><b>{formatDays(attendance.lines[0].days+attendance.lines[1].days)}</b></div>
     {admin&&<div><small>Combined payout</small><b>{rupees(workCharge(attendance.values,attendance.rates))}</b></div>}
    </div>}
    {machine&&<div className="classic-summary" aria-live="polite"><div><small>Total Amount</small><b>{machinery.valid?rupees(machinery.amount):'Complete equipment details'}</b></div></div>}
    {inward&&<div className="classic-summary" aria-live="polite">
     <div><small>Total received</small><b>{delivery.totals.quantity} {unit}</b></div>
     <div><small>Purchase amount</small><b>{delivery.totals.unpriced?'Rate required':rupees(delivery.totals.amount)}</b></div>
    </div>}
    <div className="row-buttons"><button className="cb-btn" type="button" onClick={close} disabled={busy}>Cancel</button>
     <button className="cb-btn cb-btn-ink" disabled={busy||disabled&&!confirmed} aria-busy={busy}>{busy?<LoaderCircle className="animate-spin" size={16}/>:error?<RotateCcw size={16}/>:<Check size={17}/>}{busy?'Saving…':confirmed?'Refresh saved record':error?'Retry save':updateLabel}</button>
    </div>
   </div>
  </div>
 </form>
}

// MontX Nexus | Field workspace | Paste this whole file into Code.gs in a NEW, private Google Sheet.
// Save, reload the Sheet, then open MontX Nexus > Setup and site access. Use only test information.

// MontX V23 business rules, shared by the entry preview and the bound Sheet.
// Existing field records store half before full. The form presents full first.
const classicShifts=[
  {index:1,label:'Full Day',hours:9,multiplier:1},
  {index:0,label:'Half Day',hours:4.5,multiplier:.5},
  {index:2,label:'Full & Half',hours:12,multiplier:1.5},
  {index:3,label:'Double',hours:15,multiplier:2}
]
const salaryModes=['Cash','UPI / GPay','Bank Transfer','Cheque','Other']
const expenseModes=['Cash','UPI / GPay','Bank Transfer','Cheque','Credit / Due','Other']
const expenseTypes=['Materials','Transport','Equipment / Rent','Fuel','Food / Accommodation','Repairs / Maintenance','Utilities','Office / Admin','Safety / PPE','Other']
const incomeTypes=['Client Payment','Project Advance','Milestone Payment','Reimbursement','Material Sale','Other Income','Office Transfer']
function validMaps(url){
 return !url||/^https:\/\/(?:(?:www\.)?google\.com\/maps(?:[/?#]|$)|maps\.google\.com(?:[/?#]|$)|maps\.app\.goo\.gl\/|goo\.gl\/maps\/)[^\s\\<>]*$/i.test(url)
}
function labourLine(group,rate=0){
 const count=group[0]+group[1]+group[2]+group[3]
 const shiftDays=classicShifts.reduce((sum,s)=>sum+group[s.index]*s.multiplier,0)
 const hours=group[4]*group[5]
 const shift=count?shiftDays/count:1
 return {count,shift,shiftDays,hours,workers:count+group[4],days:shiftDays+hours/9,amount:count*shift*rate+hours*rate/9}
}
function payroll(entries,labourIds,period){
 const rows=new Map()
 for(const e of entries){
  const month=e.date.slice(0,7)
  if(month>period||!labourIds.includes(e.vendor)||!['attendance','salary','payment'].includes(e.kind))continue
  const key=JSON.stringify([e.site,e.vendor])
  if(!rows.has(key))rows.set(key,{site:e.site,vendor:e.vendor,opening:0,karigar:0,majur:0,hours:0,earned:0,withdrawn:0,paid:0,balance:0})
  const r=rows.get(key),amount=Math.round(e.amount*100)
  if(month<period)r.opening+=e.kind==='attendance'?amount:-amount
  else if(e.kind==='attendance'){
    const a=labourLine(e.detail.karigar),b=labourLine(e.detail.majur)
    r.karigar+=a.shiftDays;r.majur+=b.shiftDays;r.hours+=a.hours+b.hours
    r.earned+=amount
  }else if(e.detail.type==='withdrawal')r.withdrawn+=amount
  else r.paid+=amount
 }
 return Array.from(rows.values()).filter(r=>r.opening||r.earned||r.withdrawn||r.paid||r.karigar||r.majur||r.hours).map(r=>{
   r.balance=r.opening+r.earned-r.withdrawn-r.paid
   for(const k of ['opening','earned','withdrawn','paid','balance'])r[k]/=100
   return r
 })
}
// Original V23 equipmentCost formula. A second interval contributes its own working minutes.
function equipmentCost(type,rate,start='',end='',start2='',end2='',quantity=1){
 if(!Number.isFinite(rate)||rate<0||rate>1e8)throw Error('Set a valid equipment rate in Vendors.')
 if(type==='Tractor'){
  if(start||end||start2||end2)throw Error('Tractor uses a daily rate.')
  if(!Number.isInteger(quantity)||quantity<1||quantity>10000)throw Error('Enter a whole tractor count from 1 to 10,000.')
  return {minutes:0,amount:Math.round(rate*quantity*100)/100}
 }
 if(type!=='JCB'||quantity!==1)throw Error('Choose one JCB.')
 function mins(t){
  if(typeof t!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Enter valid start and end times.')
  return Number(t.slice(0,2))*60+Number(t.slice(3))
 }
 function session(from,to){
  const a=mins(from),b=mins(to)
  if(b<=a)throw Error('End time must be after start time.')
  return [a,b]
 }
 const sessions=[session(start,end)]
 if(start2||end2){
  if(!start2||!end2)throw Error('Enter both times for session 2.')
  const second=session(start2,end2)
  if(second[0]<sessions[0][1])throw Error('Session 2 overlaps or precedes session 1.')
  sessions.push(second)
 }
 const minutes=sessions.reduce((n,[a,b])=>n+b-a-Math.max(0,Math.min(b,840)-Math.max(a,780)),0)
 if(minutes<=0)throw Error('No billable work time.')
 return {minutes,amount:Math.round(minutes*rate/60*100)/100}
}
function netWeight(gross,tare){return Math.round((gross-tare)*1000)/1000}
function materialCost(lines){
 const quantity=Math.round(lines.reduce((s,l)=>s+l.qty,0)*1000)/1000
 const unpriced=lines.some(l=>l.rate==null)
 const amount=lines.reduce((s,l)=>s+(l.rate==null?0:Math.round(l.qty*l.rate*100)),0)/100
 return {quantity,unpriced,amount}
}


// Shared calculations for the browser preview, the forms, and the Google web app.
// All checks governing writes run again in Apps Script, under the spreadsheet lock.
const operationsColumns={
  Vendors:['company','id','version','name','phone','type','sites','karigar','majur','status','author','created','operation','fingerprint','options'],
  Register:['company','id','version','kind','date','site','vendor','title','quantity','unit','rate','amount','link','reference','note','detail','author','created','operation','fingerprint']
}
const trades=['Labour','Supplier','Machinery','General']
const categories=['Materials','Hardware','Electrical','Plumbing','Tools','Safety','Spare parts','Equipment','Other']
const units=['Bags','Ton','Kg','Nos.','m','m²','m³','L','Box','Set']
const loadItems=['sand','grit','kapachi','metal','rubble','bricks']
const shifts=['Half Day','Full Day','Full & Half','Double']
function dayIST(millis=Date.now()){return new Date(millis+19800000).toISOString().slice(0,10)}
function check(ok,message,code='input'){
  if(!ok)throw Object.assign(new Error(message),{code,status:code==='denied'?403:code==='conflict'?409:400})
}
function textField(v,n,label,optional=false){
  const s=typeof v==='string'?v.trim():''
  check((optional||s)&&s.length<=n&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s),'Check '+label+'.')
  return s
}
function numberField(v,n,label,allowZero=false,precision=2){
  check(typeof v==='number'&&Number.isFinite(v)&&v>=0&&(v>0||allowZero)&&v<=n&&Number(v.toFixed(precision))===v,'Check '+label+'.')
  return v
}
function memberOf(v,list,label){
  check(list.includes(v),'Choose '+label+'.')
  return v
}
function normal(v){return v.trim().toLowerCase().replace(/\s+/g,' ')}
function latest(rows){
  const dict=new Map()
  for(const r of rows)if(!dict.has(r.id)||r.version>dict.get(r.id).version)dict.set(r.id,r)
  return Array.from(dict.values())
}
function roundMoney(n){return Math.round((n+Number.EPSILON)*100)/100}
function qty(n){return Math.round(n*1000)/1000}
function crew(group){return labourLine(group)}
function validateCrew(v){
  check(Array.isArray(v)&&v.length===6,'Enter the crew for each shift.')
  check(v.slice(0,4).every(n=>Number.isFinite(n)&&n>=0&&Number.isInteger(n*2)),'Enter shift counts in multiples of 0.5.')
  check(Number.isInteger(v[4])&&v[4]>=0&&v[4]<=10000,'Check the hourly worker count.')
  check(Number.isFinite(v[5])&&v[5]>=0&&v[5]<=24&&Number.isInteger(v[5]*2),'Hours must be in half-hour steps, up to 24.')
  check((v[4]>0)===(v[5]>0),'Enter both the number of hourly workers and their hours.')
  const line=crew(v)
  check(line.count<=10000&&line.hours<=100000,'Check attendance counts and worker-hours.')
  return line
}
function workCharge(groups,rates){
  return roundMoney(labourLine(groups[0],rates[0]).amount+labourLine(groups[1],rates[1]).amount)
}
// Match whole canonical names. Blank variant means the plain item, never a wildcard.
function supplierLine(v,site,title,variant,unit,date){
  if(!v||v.type!=='Supplier'||v.status!=='active'||!v.sites.includes(site))return
  return (v.catalog||[]).filter(l=>normal(l.material)===normal(title)&&normal(l.variant||'')===normal(variant||'')&&
    l.unit===unit&&l.since<=date).sort((a,b)=>b.since.localeCompare(a.since))[0]
}
function calendarDate(day){
  return typeof day==='string'&&/^20\d\d-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day
}
function readCatalog(lines){
  check(Array.isArray(lines)&&lines.length>0&&lines.length<=30,'Add between 1 and 30 supplier items.')
  const seen=new Set()
  return lines.map(line=>{
    const material=textField(line?.material,90,'the material'),variant=textField(line.variant,80,'the variant',true)
    const unit=memberOf(line.unit,units,'a supplier unit'),since=line.since
    check(calendarDate(since),'Check the effective date.')
    const key=JSON.stringify([normal(material),normal(variant),unit,since])
    check(!seen.has(key),'Duplicate material, variant, unit and effective date.')
    seen.add(key)
    return {material,variant,unit,since,rate:line.rate==null?null:numberField(line.rate,1e8,'the supplier rate',true)}
  })
}
function requestStage(order,entries){
  if(['Cancelled','Rejected'].includes(order.detail.stage))return order.detail.stage
  if(remaining(order,entries)<=0)return 'Complete'
  // Previously posted v3 requests with no stage enter the new workflow before their next delivery.
  return order.detail.stage||'Requested'
}
function openOrder(order,entries){
  return !['Complete','Cancelled','Rejected'].includes(requestStage(order,entries))
}
function changeOrder(store,record,p,entries,vendors){
  const order=entries.find(e=>e.kind==='request'&&e.id===p.id&&e.site===p.site)
  check(order&&order.version===p.version&&openOrder(order,entries),'This request changed or closed. Refresh and review it.','conflict')
  const step=requestStage(order,entries)
  const next={Requested:'Acknowledged',Acknowledged:'Ordered',Ordered:'Dispatched'}[step]
  const ending=['Rejected','Cancelled'].includes(p.stage)
  check(ending||next&&p.stage===next,'This action is out of sequence.','conflict')
  const detail={...order.detail,stage:p.stage}
  let vendor=order.vendor
  if(ending){
    check(p.stage!=='Rejected'||step==='Requested'||step==='Acknowledged','Cancel a confirmed order instead.')
    detail.reason=textField(p.reason,250,'a reason')
  }else if(next==='Ordered'){
    check(calendarDate(p.expected)&&p.expected>=order.date,'Choose an expected date on or after the request date.')
    const supplier=vendors.find(v=>v.id===p.vendor)
    check(supplierLine(supplier,p.site,order.title,detail.variant,detail.inwardUnit||order.unit,p.expected),'Select an eligible supplier for the material, variant, unit and date.')
    vendor=supplier.id
    detail.expected=p.expected
  }else if(next==='Dispatched'){
    detail.vehicle=textField(p.vehicle,22,'the vehicle number',true)
    check(supplierLine(vendors.find(v=>v.id===vendor),p.site,order.title,detail.variant,detail.inwardUnit||order.unit,detail.expected),'This supplier is no longer eligible.')
  }
  detail.events=[...(detail.events||[]),{stage:p.stage,by:record.author,at:store.now}]
  return append(store,'Register',{...order,...record,id:order.id,version:order.version+1,detail:JSON.stringify(detail),vendor})
}
function matchOrder(order,vendor,variant,date,unitsReceived,entries){
  check(order&&date>=order.date,'Check the request and delivery date.')
  check(requestStage(order,entries)==='Dispatched','Dispatch this order before receiving it.','conflict')
  check(order.vendor===vendor&&normal(order.detail.variant||'')===normal(variant||''),'Supplier or variant does not match this order.')
  check(remaining(order,entries)>=(order.unit==='Loads'?1:unitsReceived),'This exceeds the remaining order.')
}
function remaining(r,entries){
  const received=entries.filter(e=>e.kind==='receipt'&&e.link===r.id)
  return qty(r.quantity-received.reduce((n,e)=>n+(r.unit==='Loads'?1:e.quantity),0))
}
function stockLines(entries){
  const stock=new Map()
  for(const e of entries){
    if(!['receipt','use','waste'].includes(e.kind))continue
    // Older receipts had subtypes but consumption was pooled. Preserve those historical balances.
    const variant=e.detail?.stockVariant||''
    const key=JSON.stringify([e.site,normal(e.title),normal(variant),e.unit])
    if(!stock.has(key))stock.set(key,{site:e.site,title:e.title,variant,unit:e.unit,inward:0,used:0,waste:0,available:0})
    const item=stock.get(key),field=e.kind==='receipt'?'inward':e.kind==='use'?'used':'waste'
    item[field]=qty(item[field]+e.quantity)
    item.available=qty(item.inward-item.used-item.waste)
  }
  return Array.from(stock.values())
}
const chargeKinds=['attendance','receipt','machine','expense']
function balances(entries){
  const map=new Map()
  for(const e of entries){
    if(!e.vendor||(!chargeKinds.includes(e.kind)&&!['payment','salary'].includes(e.kind)))continue
    const key=JSON.stringify([e.site,e.vendor])
    if(!map.has(key))map.set(key,{site:e.site,vendor:e.vendor,billed:0,paid:0,due:0})
    const row=map.get(key)
    if(['payment','salary'].includes(e.kind))row.paid=roundMoney(row.paid+e.amount)
    else row.billed=roundMoney(row.billed+e.amount)
    row.due=roundMoney(row.billed-row.paid)
  }
  return Array.from(map.values())
}
function validDate(date,now){
  check(typeof date==='string'&&/^20\d\d-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&
    new Date(date).toISOString().slice(0,10)===date&&date<=dayIST(now*1000),'Choose a valid date up to today.')
  return date
}
function operation(store,actor,p,table,visible){
  const {uid,company}=actor.member
  check(typeof p.op==='string'&&/^[a-f0-9-]{36}$/.test(p.op),'Missing operation ID.')
  const fingerprint=store.hash(JSON.stringify([uid,company,table,p]))
  const prior=visible.find(v=>v.operation===p.op)
  if(prior){
    check(prior.fingerprint===fingerprint,'This change ID was used for a different entry.','conflict')
    return {result:{id:prior.id,version:prior.version,replayed:true}}
  }
  const record={company,id:store.id(),version:1,author:actor.user.name,created:store.now,operation:p.op,fingerprint}
  return {record}
}
function append(store,table,row){
  store.append(table,row)
  return {id:row.id,version:row.version,replayed:false}
}
function createSite(store,actor,p,current,versions){
  const m=actor.member
  check(m.role==='admin'&&m.sites==='*','Only a company admin can create sites.','denied')
  const name=textField(p.name,150,'the site name')
  check(typeof p.op==='string'&&/^[0-9a-f-]{36}$/.test(p.op),'Missing operation ID.')
  const location=textField(p.location,200,'the site location')
  const mapUrl=textField(p.mapUrl,1500,'the Google Maps link',true)
  check(validMaps(mapUrl),'Enter a valid Google Maps HTTPS link.')
  const status=memberOf(p.status??'active',['active','paused'],'a site status')
  const previous=versions.find(x=>x.operation===p.op)
  if(previous){
    check(previous.version===1&&previous.updatedBy===m.uid&&name===previous.name&&location===previous.location&&status===previous.status&&mapUrl===(previous.mapUrl||''),'Change already used.','conflict')
    return {id:previous.id,version:1,replayed:true}
  }
  check(!Array.from(current.values()).some(s=>normal(s.name)===normal(name)),'This site name already exists. Choose a different name.')
  return append(store,'Sites',{company:m.company,id:store.id(),name,location,progress:0,prior:0,note:'',mapUrl,status,version:1,
    updatedAt:store.now,updatedBy:m.uid,author:actor.user.name,previous:'',operation:p.op,changeId:store.id()})
}
function fieldRecords(store,actor,current){
  const {company,role}=actor.member
  const vendorRows=store.rows('Vendors').filter(x=>x.company===company)
  const entryRows=store.rows('Register').filter(x=>x.company===company&&(current.has(x.site)||x.site===''&&role==='admin'&&actor.member.sites==='*'))
  const vendors=latest(vendorRows).map(x=>{
    const options=JSON.parse(x.options||'{}')
    return {hasKarigar:options.hasKarigar??(x.karigar>0),hasMajur:options.hasMajur??(x.majur>0),id:x.id,name:x.name,version:x.version,phone:x.phone,type:x.type,status:x.status,
    created:x.created,author:x.author,sites:JSON.parse(x.sites).filter(id=>current.has(id)),
    ...(role==='admin'?{...options,karigar:x.karigar,majur:x.majur}:{})}}).filter(v=>v.sites.length||role==='admin'&&actor.member.sites==='*')
  const entries=latest(entryRows).filter(x=>role==='admin'||!['payment','salary','income','expense','machine'].includes(x.kind)).map(x=>{
    const {fingerprint,operation,company,...e}=x
    e.detail=JSON.parse(e.detail)
    if(role!=='admin'){delete e.detail.rates;delete e.detail.amounts;delete e.amount;delete e.rate;if(e.detail.lines)e.detail.lines=e.detail.lines.map(l=>({qty:l.qty,size:l.size}))}
    return e
  }).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
  return {vendorRows,entryRows,entries,vendors}
}
function saveField(store,actor,current,p,fields){
  const {role,sites}=actor.member,admin=role==='admin'
  const {vendorRows,entryRows,entries,vendors}=fields
  const kind=p.kind
  check((admin||role==='supervisor'&&['request','attendance','use','waste'].includes(kind)),'This action needs additional permissions.','denied')
  const vendorWrite=kind==='vendor'
  const {result,record:r}=operation(store,actor,p,vendorWrite?'Vendors':'Register',vendorWrite?vendorRows:entryRows)
  if(result)return result
  if(vendorWrite){
    check(sites==='*','A company admin is required.','denied')
    const old=vendors.find(v=>v.id===p.id)
    if(p.id){
      check(old&&old.version===p.version,'The vendor changed. Reopen the vendor to see the latest version.','conflict')
      r.id=old.id;r.version=old.version+1
    }
    const name=textField(p.name,150,'the vendor name')
    check(!vendors.some(v=>v.id!==r.id&&normal(v.name)===normal(name)),'A vendor with this name already exists.')
    const phone=textField(p.phone,22,'the phone number',true)
    check(!phone||/^\+?[0-9 ()-]+$/.test(phone)&&/^\d{7,15}$/.test(phone.replace(/\D/g,'')),'Enter a valid phone number.')
    const type=memberOf(p.type,trades,'the vendor type')
    check(!old||type===old.type||!entries.some(e=>e.vendor===r.id),'This vendor has entries. Keep the original type.')
    check(Array.isArray(p.sites)&&(type==='Labour'||p.sites.length)&&p.sites.every(x=>current.has(x)),'Select at least one permitted site.')
    const labour=type==='Labour'
    const karigar=labour?numberField(p.karigar,1e6,'the Karigar rate',true):0
    const majur=labour?numberField(p.majur,1e6,'the Majur rate',true):0
    const options={description:textField(p.description,500,'the description',true)}
    if(labour){
      options.hasKarigar=p.hasKarigar??(karigar>0)
      options.hasMajur=p.hasMajur??(majur>0)
      check(typeof options.hasKarigar==='boolean'&&typeof options.hasMajur==='boolean'&&(options.hasKarigar||options.hasMajur),'Select at least one labour type.')
      check((options.hasKarigar||karigar===0)&&(options.hasMajur||majur===0),'Enter rates for the selected labour types only.')
    }
    if(type==='Supplier')options.catalog=readCatalog(p.catalog)
    if(type==='Machinery'){
      for(const k of ['jcbRate','tractorRate'])if(p[k]!=null)options[k]=numberField(p[k],1e8,'the equipment rate',true)
      check(options.jcbRate!=null||options.tractorRate!=null,'Set at least one equipment rate.')
    }
    const selected=[...new Set(p.sites)]
    if(old&&type==='Supplier'){
      const next={type,status:p.status,sites:selected,catalog:options.catalog}
      for(const order of entries.filter(e=>e.kind==='request'&&e.vendor===old.id&&openOrder(e,entries))){
        check(supplierLine(next,order.site,order.title,order.detail.variant,order.detail.inwardUnit||order.unit,order.detail.expected),
          'Keep this supplier eligible until its open orders are received or cancelled.')
      }
    }
    if(old)check(!balances(entries).some(b=>b.vendor===r.id&&b.site&&b.due!==0&&!selected.includes(b.site)),'Settle this site’s balance before removing it.')
    return append(store,'Vendors',Object.assign(r,{name,phone,type,options:JSON.stringify(options),sites:JSON.stringify(selected),karigar,majur,status:memberOf(p.status,['active','inactive'],'the vendor status')}))
  }
  const general=admin&&sites==='*'&&p.site===''&&['salary','expense','income'].includes(kind)
  const site=general?{status:'active'}:current.get(p.site)
  check(site,'Choose a site you can access.','denied')
  check(site.status!=='paused'||kind==='payment'||kind==='salary','This site is paused. Resume the site first.')
  if(kind==='flow')return changeOrder(store,r,p,entries,vendors)
  if(kind==='linkDelivery'){
    const order=entries.find(e=>e.kind==='request'&&e.site===p.site&&e.id===p.id)
    const delivery=entries.find(e=>e.kind==='receipt'&&e.site===p.site&&e.id===p.receipt)
    check(order&&order.version===p.version&&delivery&&!delivery.link&&delivery.version===p.receiptVersion,'Request or delivery changed.','conflict')
    matchOrder(order,delivery.vendor,delivery.detail.variant,delivery.date,delivery.quantity,entries)
    check(normal(delivery.title)===normal(order.title)&&delivery.unit===(order.detail.inwardUnit||order.unit)&&delivery.detail.vehicle,'Check the material, unit and vehicle.')
    return append(store,'Register',{...delivery,...r,id:delivery.id,version:delivery.version+1,link:order.id,detail:JSON.stringify(delivery.detail)})
  }
  const date=validDate(p.date,store.now)
  const title=()=>textField(p.title,90,'the description')
  const quantity=()=>numberField(p.quantity,1e8,'the quantity',false,3)
  const ref=textField(p.reference,45,'the reference',true)
  const detail={}
  Object.assign(r,{kind,date,site:p.site,vendor:'',title:'',quantity:0,unit:'',rate:0,amount:0,link:'',reference:ref,note:textField(p.note,250,'the note',true)})
  const vendor=vendors.find(v=>v.id===p.vendor&&(general&&kind==='salary'||v.sites.includes(r.site)))
  function assign(type){
    check(vendor&&(kind==='payment'||kind==='salary'||vendor.status==='active'||kind==='attendance'&&!!p.id)&&(!type||vendor.type===type),'Choose an eligible vendor for this site.')
    r.vendor=vendor.id
  }
  if(kind==='attendance'){
    assign('Labour')
    const prior=entries.find(e=>e.kind===kind&&e.date===date&&e.site===r.site&&e.vendor===r.vendor)
    if(p.id){
      check(prior&&prior.id===p.id&&prior.version===p.version,'This attendance changed. Reopen the register first.','conflict')
      r.id=prior.id;r.version=prior.version+1
    }else check(!prior,'Attendance already exists for this vendor, site and date. Edit that entry instead.','conflict')
    const a=validateCrew(p.karigar),b=validateCrew(p.majur)
    check(a.workers+b.workers>0,'Enter at least one worker.')
    // The original wages remain in force when correcting a prior attendance entry.
    const original=prior&&entryRows.find(e=>e.id===prior.id&&e.version===prior.version)
    const raw=vendorRows.find(v=>v.id===vendor.id&&v.version===vendor.version)
    const rates=original?JSON.parse(original.detail).rates:[raw.karigar,raw.majur]
    check(!a.workers||vendor.hasKarigar||prior&&crew(prior.detail.karigar).workers,'This vendor does not offer Karigar labour.')
    check(!b.workers||vendor.hasMajur||prior&&crew(prior.detail.majur).workers,'This vendor does not offer Majur labour.')
    Object.assign(detail,{karigar:p.karigar,majur:p.majur,rates,amounts:[labourLine(p.karigar,rates[0]).amount,labourLine(p.majur,rates[1]).amount]})
    Object.assign(r,{title:'Attendance',quantity:a.workers+b.workers,unit:'workers',amount:workCharge([p.karigar,p.majur],rates)})
    const account=balances(latest(entryRows).filter(e=>e.kind!=='salary')).find(x=>x.site===r.site&&x.vendor===r.vendor)
    if(original&&account)check(roundMoney(account.due-original.amount+r.amount)>=0,'This change would reduce charges below payments already made.')
  }else if(kind==='request'){
    r.title=title()
    detail.category=memberOf(p.category,categories,'a category')
    detail.stage='Requested'
    detail.events=[{stage:'Requested',at:store.now,by:r.author}]
    detail.variant=textField(p.variant,80,'the material variant',true)
    const load=detail.category==='Materials'&&loadItems.includes(normal(r.title))
    r.unit=load?'Loads':memberOf(p.unit,units,'a unit')
    check(load||normal(r.title)!=='cement'||r.unit==='Bags','Use bags for cement.')
    if(load)detail.inwardUnit=memberOf(p.inwardUnit,units,'a delivery unit')
    r.quantity=quantity()
    check(!['Loads','Nos.','Bags','Box','Set'].includes(r.unit)||Number.isInteger(r.quantity),'Use a whole number of units.')
  }else if(kind==='receipt'){
    if(p.id){
      // A historical receipt can still be priced after an assignment or rate changes.
      check(vendors.some(v=>v.id===p.vendor&&v.type==='Supplier'),'Unknown supplier.')
      r.vendor=p.vendor
    }else assign('Supplier')
    detail.vehicle=textField(p.vehicle,22,'the vehicle number',!!p.id)
    detail.variant=textField(p.variant,80,'the material subtype',true)
    if(!p.id)detail.stockVariant=detail.variant
    detail.brand=textField(p.brand,80,'the cement brand',true)
    const original=p.id&&entries.find(x=>x.kind==='receipt'&&x.id===p.id)
    if(p.id){
      check(original&&original.detail.unpriced&&original.version===p.version&&original.site===r.site&&original.vendor===r.vendor,'This delivery changed. Reopen the register.','conflict')
      Object.assign(r,{id:original.id,version:original.version+1,site:original.site,vendor:original.vendor,title:original.title,date:original.date,
        quantity:original.quantity,unit:original.unit,reference:original.reference,note:original.note,link:original.link})
      Object.assign(detail,original.detail)
    }
    if(!original&&p.gross!=null){
      detail.gross=numberField(p.gross,1e8,'the gross weight',false,3)
      detail.tare=numberField(p.tare,1e8,'the empty vehicle weight',true,3)
      check(detail.gross>detail.tare,'Gross weight must be higher than empty vehicle weight.')
    }
    if(!original&&p.lines!=null||original&&original.detail.lines){
      check(Array.isArray(p.lines)&&p.lines.length>0&&p.lines.length<=40,'Enter the steel sizes and weights.')
      if(original)check(original.detail.lines.length===p.lines.length,'Keep the original steel sizes.')
      detail.lines=p.lines.map((l,i)=>{
        const old=original&&original.detail.lines[i]
        const size=textField(old?old.size:l.size,40,'the steel size')
        const weight=numberField(old?old.qty:l.qty,1e8,'the steel weight',false,3)
        const rate=old&&old.rate!=null?old.rate:l.rate==null?null:numberField(l.rate,1e8,'the steel rate',true)
        return {size,qty:weight,rate}
      })
      const totals=materialCost(detail.lines)
      check(!detail.gross&&totals.quantity<=1e8,'Check the steel quantity.')
      r.quantity=totals.quantity
    }else if(!original)r.quantity=detail.gross?netWeight(detail.gross,detail.tare):quantity()
    if(!original&&p.link){
      const order=entries.find(x=>x.id===p.link&&x.site===r.site&&x.kind==='request')
      matchOrder(order,r.vendor,detail.variant,date,r.quantity,entries)
      const load=order.unit==='Loads'
      r.link=order.id;r.title=order.title;r.unit=load?order.detail.inwardUnit:order.unit
    }else if(!original){r.title=title();r.unit=memberOf(p.unit,units,'a unit')}
    if(!original)check(supplierLine(vendor,r.site,r.title,detail.variant,r.unit,date),'Supplier is not eligible for this site, item, variant, unit or date.')
    check(!detail.gross||r.unit==='Ton','Weighbridge entries use Ton.')
    check(!detail.lines||r.unit==='Ton'&&normal(r.title)==='steel','Steel lines must use Ton.')
    check(!['Nos.','Bags','Box','Set'].includes(r.unit)||Number.isInteger(r.quantity),'Use whole units.')
    check(r.reference,'Enter the challan or invoice number.')
    check(!entries.some(e=>e.kind==='receipt'&&e.id!==r.id&&e.vendor===r.vendor&&normal(e.reference)===normal(r.reference)),'That supplier challan is already recorded.')
    r.rate=detail.lines||p.rate==null?0:numberField(p.rate,1e8,'the unit price',true)
    const totals=materialCost(detail.lines||[{qty:r.quantity,rate:p.rate==null?null:r.rate}])
    detail.unpriced=totals.unpriced
    check(!original||!totals.unpriced,'Set all missing purchase rates.')
    r.amount=totals.amount
  }else if(kind==='use'||kind==='waste'){
    r.title=title();r.unit=memberOf(p.unit,units,'a unit');r.quantity=quantity()
    detail.variant=textField(p.variant,80,'the material variant',true)
    detail.stockVariant=detail.variant
    const starts=entries.filter(e=>e.site===r.site&&normal(e.title)===normal(r.title)&&normal(e.detail.stockVariant||'')===normal(detail.variant)&&e.unit===r.unit&&['receipt','use','waste'].includes(e.kind))
    const days=new Map()
    for(const row of [...starts,r])days.set(row.date,qty((days.get(row.date)||0)+(row.kind==='receipt'?row.quantity:-row.quantity)))
    let available=0
    for(const day of [...days.keys()].sort()){
      available=qty(available+days.get(day))
      check(available>=0,'Insufficient stock on '+day+'. Check the date and quantity.')
    }
  }else if(kind==='salary'){
    assign('Labour')
    detail.type=memberOf(p.type,['withdrawal','payment'],'a transaction type')
    detail.mode=memberOf(p.mode,salaryModes,'a payment mode')
    r.title=detail.type==='withdrawal'?'Withdrawal / Advance':'Salary payment'
    r.amount=numberField(p.amount,1e10,'the amount')
    if(p.id){
      const old=entries.find(e=>e.kind==='salary'&&e.id===p.id)
      check(old&&old.version===p.version&&old.site===p.site&&old.vendor===p.vendor,'This transaction changed. Reopen it.','conflict')
      r.id=old.id;r.version=old.version+1
    }
  }else if(kind==='machine'){
    return machineryRows(store,r,p,entries,vendors)
  }else if(kind==='income'||kind==='expense'||kind==='payment'){
    if(kind==='payment'||kind==='expense'&&p.vendor)assign()
    r.amount=numberField(p.amount,1e10,'the amount')
    r.title=kind==='payment'?'Vendor payment':title()
    if(kind==='expense')detail.category=memberOf(p.category,[...expenseTypes,'Tools','Meals','Rent','Repairs'],'an expense category')
    if(kind==='income')detail.category=memberOf(p.category||'Client Payment',incomeTypes,'an income category')
    if(kind!=='payment')detail.payee=textField(p.payee,150,'the payee',true)
    if(kind==='payment'){
      check(!entries.some(e=>e.site===r.site&&e.vendor===r.vendor&&e.kind==='receipt'&&e.detail.unpriced),'Enter the missing delivery rates before settlement.')
      const due=balances(entries).find(b=>b.vendor===r.vendor&&b.site===r.site)?.due||0
      check(r.amount<=due,'This payment exceeds the outstanding balance for this site.')
    }
    detail.mode=r.vendor&&kind==='expense'?'Credit':memberOf(p.mode,[...(kind==='expense'?expenseModes:salaryModes),'UPI','Bank'],'a payment mode')
    if(ref)check(!entries.some(e=>e.kind===kind&&e.vendor===r.vendor&&e.reference&&normal(e.reference)===normal(ref)),'That payment reference has already been recorded.')
  }else check(false,'Unknown entry type.')
  check(r.amount<=1e10&&(!chargeKinds.includes(kind)||r.amount>0||kind==='attendance'||kind==='receipt'),'Check the total amount.')
  r.detail=JSON.stringify(detail)
  return append(store,'Register',r)
}

// Validate the complete group before appending both lines in one range update.
function machineryRows(store,base,p,entries,vendors){
  const work=p.equipment
  check(work&&(work.jcb||work.tractor),'Select JCB or Tractor.')
  const rows=[]
  for(const type of ['JCB','Tractor']){
    const jcb=type==='JCB',input=jcb?work.jcb:work.tractor
    if(!input)continue
    const vendor=vendors.find(v=>v.id===input.vendor&&v.status==='active'&&v.type==='Machinery'&&v.sites.includes(base.site))
    check(vendor,'Select an active '+type+' vendor assigned to this site.')
    const rate=jcb?vendor.jcbRate:vendor.tractorRate
    const reference=textField(input.reference,80,'the vehicle reference',true)
    check(!entries.some(e=>e.kind==='machine'&&e.title===type&&e.site===base.site&&e.date===base.date&&e.vendor===vendor.id&&normal(e.reference)===normal(reference)),
      'Duplicate '+type+' attendance. Give each different vehicle its own reference.','conflict')
    const times=jcb?[input.start,input.end,input.start2||'',input.end2||'']:['','','','']
    const count=jcb?1:input.count
    let cost
    try{cost=equipmentCost(type,rate,times[0],times[1],times[2],times[3],count)}catch(err){check(false,err.message)}
    check(cost.amount<=1e10,'Check the machinery charge.')
    const detail={minutes:cost.minutes,groupId:base.id}
    if(jcb)Object.assign(detail,{start:times[0],end:times[1],start2:times[2],end2:times[3]})
    rows.push({...base,id:rows.length?store.id():base.id,vendor:vendor.id,title:type,reference,quantity:jcb?cost.minutes/60:count,unit:jcb?'Hours':'Tractors',
      amount:cost.amount,rate,detail:JSON.stringify(detail)})
  }
  store.appendMany('Register',rows)
  return {id:base.id,version:1,replayed:false}
}



// The installer and the temporary preview share the same record shapes and access checks.
// The Apps Script adapter below this file is the only persistent implementation.
const mxProtocol = 'montx-sheets-field-v4'
const mxColumns = {
  Companies: ['id','name'],
  Users: ['uid','login','name','verifier','recovery','generation','attempts','retryAt'],
  Memberships: ['company','uid','role','sites'],
  Devices: ['company','uid','id','browserHash','label','state','created','generation'],
  Sessions: ['company','uid','device','digest','expires','accountGeneration','deviceGeneration'],
  Sites: ['company','id','name','location','progress','prior','note','version','updatedAt','updatedBy','author','previous','operation','changeId','status','mapUrl'],
  ...operationsColumns
}
function mxSeed(){
  const tables = {
    Companies:[{id:'a',name:'Aarav Projects'},{id:'b',name:'Saffron Infra'}],
    Users:[['admin','Ravi Shah'],['supervisor','Mehul Patel'],['viewer','Nisha Desai']].map(([login,name])=>
      ({login,uid:login,name,verifier:'',recovery:'',generation:1,attempts:0,retryAt:0})),
    Memberships:[{company:'a',uid:'admin',role:'admin',sites:'*'},{company:'b',uid:'admin',role:'admin',sites:'*'},
      {company:'a',uid:'supervisor',role:'supervisor',sites:'vinzol'},{company:'a',uid:'viewer',role:'viewer',sites:'*'}],
    Devices:[],Sessions:[],Sites:[],Vendors:[],Register:[]
  }
  const sites=[
    ['a','vinzol','Vinzol','Ahmedabad, Gujarat',82,74,'The slab for level eight is complete. Staircase shuttering is next.'],
    ['a','khambhat','Khambhat','Anand, Gujarat',64,56,'The east wing is ready for brickwork.'],
    ['b','petlad','Petlad','Anand, Gujarat',52,47,'The site team has started plinth work.'],
    ['b','kalika','Kalika Bhavani','Kheda, Gujarat',91,88,'Final plaster inspection is under way.']
  ]
  sites.forEach(([company,site,name,location,progress,prior,note],j)=>{
    tables.Sites.push({company,id:site,name,location,progress,prior,note,version:1,updatedAt:0,updatedBy:'',author:'',previous:'',operation:'',changeId:'',status:'active',mapUrl:''})
  })
  return tables
}

function mxFail(status,code,message){throw Object.assign(new Error(message),{status,code})}
function mxAssert(valid,message){if(!valid)mxFail(400,'input',message)}
function mxEqual(a,b){
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length||!a)return false
  let diff=0
  for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
function mxText(value,max,title,empty){
  const text=typeof value==='string'?value.trim():''
  mxAssert((empty||text.length>0)&&text.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),'Check '+title+' and try again.')
  return text
}
function mxFields(s){return {name:s.name,location:s.location,progress:s.progress,note:s.note,status:s.status,mapUrl:s.mapUrl||''}}
function mxSite(row){return Object.assign({id:row.id,company:row.company,prior:row.prior,version:row.version},mxFields(row))}
function mxHistory(row){
  return {id:row.changeId,site:row.id,name:row.author,version:row.version,created:row.updatedAt,previous:JSON.parse(row.previous),payload:mxFields(row)}
}
function mxMember(store,company,uid){
  const m=store.rows('Memberships').find(x=>x.company===company&&x.uid===uid)
  if(!m||!['admin','supervisor','viewer'].includes(m.role)||!store.rows('Companies').some(c=>c.id===company))
    mxFail(403,'membership','This account cannot open this company.')
  return m
}
function mxPassword(store,uid,proof){
  mxAssert(typeof proof==='string'&&/^[a-f0-9]{64}$/.test(proof),'Enter a valid password.')
  return store.hash('password/'+uid+'/'+proof)
}
function mxVerify(store,user,ok){
  if(!user)mxFail(401,'login','Check your username and credentials.')
  if(user.retryAt>store.now)mxFail(429,'locked','Too many attempts. Try again in five minutes.')
  if(!ok){
    const attempts=user.attempts+1
    store.update('Users',user,{attempts:attempts>=6?0:attempts,retryAt:attempts>=6?store.now+300:0})
    mxFail(401,'login','Check your username and credentials.')
  }
  if(user.attempts||user.retryAt)store.update('Users',user,{attempts:0,retryAt:0})
}
function mxSignIn(store,action,p,browserHash) {
  const login=mxText(p.login,60,'your username').toLowerCase()
  const user=store.rows('Users').find(u=>u.login===login)
  if(action==='recover'){
    const code=mxText(p.code,128,'your activation or recovery key')
    mxVerify(store,user,user&&mxEqual(user.recovery,store.hash('recovery/'+code)))
    store.update('Users',user,{verifier:mxPassword(store,user.uid,p.password),recovery:'',generation:user.generation+1})
    return {changed:true}
  }
  mxVerify(store,user,user&&mxEqual(user.verifier,mxPassword(store,user.uid,p.password)))
  const uid=user.uid,company=p.company
  mxMember(store,company,uid)
  const devices=store.rows('Devices').filter(d=>d.uid===uid&&d.company===company&&d.state!=='retired')
  let device=devices.find(d=>d.browserHash===browserHash)
  if(!device){
    const state=devices.length?'pending':'active'
    device={company,uid,id:store.id(),browserHash,label:mxText(p.label,80,'the device name'),state,created:store.now,generation:1}
    store.append('Devices',device)
  }
  if(device.state!=='active')mxFail(403,'device',device.state==='pending'?'This browser is waiting for admin approval.':'An admin has blocked this browser.')
  const token=store.secret()
  const row={uid,company,device:device.id,digest:store.hash('session/'+token),expires:store.now+(p.remember===true?604800:28800),
    accountGeneration:user.generation,deviceGeneration:device.generation}
  const expired=store.rows('Sessions').find(s=>s.expires<=store.now)
  if(expired)store.update('Sessions',expired,row)
  else store.append('Sessions',row)
  return {token,expires:row.expires}
}
function mxAuthenticate(store,token,browserHash){
  const invalid=()=>mxFail(401,'session','Your session has ended. Sign in again.')
  if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))invalid()
  const digest=store.hash('session/'+token)
  const session=store.rows('Sessions').find(s=>mxEqual(s.digest,digest))
  if(!session||session.expires<=store.now)invalid()
  const {uid,company}=session
  const user=store.rows('Users').find(u=>u.uid===uid)
  const device=store.rows('Devices').find(d=>d.company===company&&d.uid===uid&&d.id===session.device)
  if(!user||!device||device.state!=='active'||device.browserHash!==browserHash||
    user.generation!==session.accountGeneration||device.generation!==session.deviceGeneration)invalid()
  return {user,session,member:mxMember(store,company,uid)}
}
function mxRecords(store,member){
  const ids=String(member.sites).split(',').map(s=>s.trim())
  const allowed=(id)=>ids.includes('*')||ids.includes(id)
  const versions=store.rows('Sites').filter(row=>row.company===member.company&&allowed(row.id))
  const current=new Map()
  versions.forEach(row=>{
    const old=current.get(row.id)
    if(!old||row.version>old.version)current.set(row.id,row)
  })
  return {versions,current}
}
function mxSave(store,actor,p,current,versions){
  if(!['admin','supervisor'].includes(actor.member.role))mxFail(403,'write','You have read-only access.')
  const base=current.get(p.id)
  if(!base)mxFail(403,'site','This site is unavailable.')
  mxAssert(typeof p.op==='string'&&/^[0-9a-f-]{36}$/.test(p.op)&&Number.isInteger(p.version),'Invalid change ID or version.')
  const v=p.edit||{}
  mxAssert(Number.isInteger(v.progress)&&v.progress>=0&&v.progress<=100,'Choose progress between 0 and 100.')
  const status=v.status??base.status
  mxAssert(['active','paused'].includes(status),'Choose an active or paused site.')
  if(actor.member.role!=='admin'&&status!==base.status)mxFail(403,'site','Only an admin can pause or resume a site.')
  const mapUrl=mxText(v.mapUrl??base.mapUrl??'',1500,'the Google Maps link',true)
  mxAssert(validMaps(mapUrl),'Enter a valid Google Maps HTTPS link.')
  const edit={name:mxText(v.name,150,'the site name'),location:mxText(v.location,200,'the location'),progress:v.progress,note:mxText(v.note,300,'the note',true),status,mapUrl}
  const saved=versions.find(s=>s.operation===p.op)
  if(saved){
    if(saved.id!==base.id||saved.updatedBy!==actor.user.uid||saved.version!==p.version+1||JSON.stringify(mxFields(saved))!==JSON.stringify(edit))
      mxFail(409,'reused','That change ID has already been used. Review the latest site.')
    return {historyId:saved.changeId,version:saved.version,replayed:true}
  }
  mxAssert(!Array.from(current.values()).some(x=>x.id!==base.id&&x.name.trim().toLowerCase().replace(/\s+/g,' ')===edit.name.toLowerCase().replace(/\s+/g,' ')),'This site name is already in use.')
  if(base.version!==p.version)mxFail(409,'stale','Someone updated this site. Review the latest changes.')
  // One appended row is both the new version and the history entry.
  const row=Object.assign({},base,edit,{version:base.version+1,updatedAt:store.now,updatedBy:actor.user.uid,
    author:actor.user.name,previous:JSON.stringify(mxFields(base)),operation:p.op,changeId:store.id()})
  store.append('Sites',row)
  return {historyId:row.changeId,version:row.version,replayed:false}
}
function mxDevices(store,member){
  const users=store.rows('Users'), sessions=store.rows('Sessions')
  return store.rows('Devices').filter(d=>d.state!=='retired'&&d.company===member.company&&(member.role==='admin'||d.uid===member.uid)).map(d=>{
    const u=users.find(x=>x.uid===d.uid)
    const active=sessions.filter(s=>u&&s.company===d.company&&s.uid===d.uid&&s.device===d.id&&s.expires>store.now&&
      s.accountGeneration===u.generation&&s.deviceGeneration===d.generation).length
    return {id:d.id,uid:d.uid,name:u?u.name:'Former member',label:d.label,state:d.state,created:d.created,active}
  })
}
function mxAction(store,req){
  mxAssert(req&&req.protocol===mxProtocol,'This client needs the matching MontX Apps Script.')
  const action=req.action,p=req.payload||{}
  if(action==='ping')return {protocol:mxProtocol,installation:store.installation}
  mxAssert(req.installation===store.installation,'The connection has changed. Connect Google Sheets again.')
  mxAssert(typeof req.device==='string'&&/^[a-f0-9-]{36}$/.test(req.device),'This browser needs a valid device ID.')
  const browserHash=store.hash('browser/'+req.device)
  if(action==='login'||action==='recover')return mxSignIn(store,action,p,browserHash)
  const actor=mxAuthenticate(store,req.token,browserHash)
  const {session,user,member}=actor
  const {uid,company,role}=member
  if(action==='logout'){
    store.update('Sessions',session,{expires:0,digest:''})
    return {signedOut:true}
  }
  if(action==='release')return store.release?store.release():{target:''}
  if(action==='profile'){
    store.update('Users',user,{name:mxText(p.name,58,'your display name')})
    return {changed:true}
  }
  if(action==='password'){
    mxVerify(store,user,mxEqual(user.verifier,mxPassword(store,uid,p.current)))
    if(p.keyOnly===true){
      const key=store.secret()
      store.update('Users',user,{recovery:store.hash('recovery/'+key)})
      return {key}
    }
    store.update('Users',user,{verifier:mxPassword(store,uid,p.password),recovery:'',generation:user.generation+1})
    return {changed:true}
  }
  if(action==='device'){
    const d=store.rows('Devices').find(row=>row.state!=='retired'&&row.company===company&&row.id===p.id)
    if(!d||d.id===session.device||(role!=='admin'&&(d.uid!==uid||p.action==='approve')))
      mxFail(403,'device','You cannot change this device.')
    mxAssert(['approve','block','revoke'].includes(p.action),'Unknown device action.')
    store.update('Devices',d,{state:p.action==='block'?'blocked':p.action==='approve'?'active':d.state,generation:d.generation+1})
    return {changed:true}
  }
  if(!['resume','workspace','readSite','site','newSite','record','backup'].includes(action))mxFail(404,'action','Unknown request.')
  if(action==='backup'&&(role!=='admin'||member.sites!=='*'))mxFail(403,'backup','A company admin is required.')
  const {versions,current}=mxRecords(store,member)
  if(action==='resume')return {protocol:mxProtocol,person:{uid,company,role,device:session.device,expires:session.expires},sites:Array.from(current.keys())}
  if(action==='readSite'){
    if(!current.has(p.id))mxFail(403,'site','This site is unavailable.')
    return mxSite(current.get(p.id))
  }
  if(action==='site')return mxSave(store,actor,p,current,versions)
  if(action==='newSite')return createSite(store,actor,p,current,versions)
  const field=fieldRecords(store,actor,current)
  if(action==='record')return saveField(store,actor,current,p,field)
  const {entries,vendors}=field
  const sites=Array.from(current.values()).map(mxSite)
  const history=versions.filter(r=>r.version>1).sort((a,b)=>b.updatedAt-a.updatedAt||b.version-a.version).map(mxHistory)
  if(action==='backup')return store.backup({format:mxProtocol,created:store.now,company:store.rows('Companies').find(c=>c.id===company),sites,history,vendors,entries})
  const person={uid,company,login:user.login,name:user.name,role,device:session.device,expires:session.expires}
  return {protocol:mxProtocol,person,companyName:store.rows('Companies').find(c=>c.id===company).name,sites,entries,vendors,history:history.slice(0,50),devices:mxDevices(store,member)}
}
function mxServe(store,request){
  try{return {ok:true,data:mxAction(store,request)}}
  catch(err){
    if(err.status&&err.code)return {ok:false,status:err.status,code:err.code,error:err.message}
    throw err
  }
}

// Company owner controls. Pairing is optional. Only this Sheet can issue or revoke a key.
const mxRelease='1.0.0'
function montxPairMaster(){
  const ui=SpreadsheetApp.getUi(),cfg=mxConfig_()
  if(!cfg||cfg.book!==SpreadsheetApp.getActiveSpreadsheet().getId())throw Error('Set up this company first.')
  const key=mxSecret_()
  const result=mxLocked_(function(){
    const props=PropertiesService.getScriptProperties()
    props.setProperty('MX_MASTER',mxHash_('master/'+key))
    props.setProperty('MX_TARGET','')
    return {ok:true}
  })
  if(!result.ok)throw Error(result.error)
  ui.alert('Pair with a master Sheet','Copy this private key into the owner’s master Sheet pairing prompt. It replaces the previous key.\n\n'+key,ui.ButtonSet.OK)
}
function montxUnpairMaster(){
  const result=mxLocked_(function(){
    const props=PropertiesService.getScriptProperties()
    props.setProperty('MX_MASTER','')
    props.setProperty('MX_TARGET','')
    return {ok:true}
  })
  if(!result.ok)throw Error(result.error)
}
function mxReleaseStatus_(){
  const props=PropertiesService.getScriptProperties()
  return {backend:mxRelease,target:props.getProperty('MX_TARGET')||'',paired:!!props.getProperty('MX_MASTER')}
}
function mxReleaseControl_(req,cfg){
  const props=PropertiesService.getScriptProperties()
  if(!/^[0-9a-f]{64}$/.test(req.key||'')||!mxEqual(props.getProperty('MX_MASTER'),mxHash_('master/'+req.key))){
    return {ok:false,status:403,code:'master',error:'Pair this company first.'}
  }
  if(req.action==='setRelease'){
    if(req.installation!==cfg.installation||typeof req.target!=='string'||(req.target!==''&&!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(req.target))){
      return {ok:false,status:400,code:'release',error:'Check installation and release.'}
    }
    props.setProperty('MX_TARGET',req.target)
  }
  return {ok:true,data:{...mxReleaseStatus_(),protocol:mxProtocol,installation:cfg.installation,seen:props.getProperty('MX_LAST_CLIENT')||''}}
}

// Google Apps Script V8. Only setup and owner recovery use the spreadsheet UI.
// The web endpoint exposes only the operations in mxAction, never arbitrary sheet or Drive access.
function onOpen(){
  SpreadsheetApp.getUi().createMenu('MontX Nexus')
    .addItem('Setup and site access','montxSetupPanel')
    .addItem('Create company','setupMontX')
    .addItem('Check deployment','montxCheckDeployment')
    .addItem('Reset an account','resetMontXAccount')
    .addItem('Pair with master Sheet','montxPairMaster')
    .addItem('Revoke master access','montxUnpairMaster')
    .addToUi()
}
function montxCheckDeployment(){
  const cfg=mxConfig_(),ui=SpreadsheetApp.getUi()
  if(!cfg||cfg.book!==SpreadsheetApp.getActiveSpreadsheet().getId())return ui.alert('Use Create company in this sheet first.')
  const url=ScriptApp.getService().getUrl()
  if(!url)return ui.alert('In Apps Script, select Deploy → New deployment → Web app. Return here after deploying.')
  DriveApp.getFolderById(cfg.folder).getId()
  ui.alert('Deployment found','Copy this URL into Connect Google Sheets in MontX.\n\n'+url,ui.ButtonSet.OK)
}
function mxId_(){return Utilities.getUuid().toLowerCase()}
function mxSecret_(){return (mxId_()+mxId_()).replace(/-/g,'')}
function mxHash_(value){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('')
}
function mxLocked_(fn){
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(10000))return {ok:false,status:503,code:'busy',error:'The sheet is busy. Retry in a moment.'}
  try{return fn()}
  finally{try{SpreadsheetApp.flush()}finally{lock.releaseLock()}}
}
function mxConfig_(){
  const raw=PropertiesService.getScriptProperties().getProperty('MONTX_P01')
  if(!raw)return null
  return JSON.parse(raw)
}
function mxCell_(value){
  // Guard spreadsheet formula prefixes and protect leading apostrophes on round trips.
  if(typeof value==='string'&&/^[=+@'~\-\s]/.test(value))return '~'+value
  return value
}
function mxRead_(v){
  return typeof v==='string'&&v[0]==='~'?v.slice(1):v
}
function mxPut_(sheet,headers,first,rows){
  if(!rows.length)return
  const end=first+rows.length-1
  const limit=sheet.getMaxRows()
  if(end>limit)sheet.insertRowsAfter(limit,Math.max(100,end-limit))
  const range=sheet.getRange(first,1,rows.length,headers.length)
  // Keep periods, identifiers and tokens as plain text. Numeric input stays numeric.
  range.setNumberFormats(rows.map(row=>headers.map(key=>typeof row[key]==='number'?(Number.isInteger(row[key])?'0':'0.00#'):'@')))
  range.setValues(rows.map(row=>headers.map(key=>mxCell_(row[key]))))
}
function mxStore_(cfg,book){
  const cache={},sheets={}
  function rows(name){
    if(!cache[name]){
      const headers=mxColumns[name]
      const sheet=book.getSheetByName(name)
      if(!headers||!sheet)throw new Error('Missing sheet')
      const values=sheet.getDataRange().getValues()
      const actual=values.shift()
      // Earlier field workbooks lack only these trailing columns. Refuse every other mismatch.
      if(JSON.stringify(actual)!==JSON.stringify(headers)){
        if(!['Sites','Vendors'].includes(name)||JSON.stringify(actual)!==JSON.stringify(headers.slice(0,-1)))throw new Error('Wrong headers')
        sheet.getRange(1,1,1,headers.length).setValues([headers]).setBackground('#25282D').setFontColor('#ffffff').setFontWeight('bold')
      }
      sheets[name]=sheet
      cache[name]=values.map(cells=>{
        const obj={}
        headers.forEach((key,i)=>{obj[key]=mxRead_(cells[i]??'')})
        return obj
      })
    }
    return cache[name]
  }
  function update(name,row,patch){
    const list=rows(name),i=list.indexOf(row)
    if(i<0)throw new Error('Invalid row')
    const next=Object.assign({},row,patch)
    mxPut_(sheets[name],mxColumns[name],i+2,[next])
    Object.assign(row,patch)
  }
  function append(name,row){
    const list=rows(name)
    mxPut_(sheets[name],mxColumns[name],list.length+2,[row])
    list.push(row)
  }
  function appendMany(name,items){
    const list=rows(name)
    mxPut_(sheets[name],mxColumns[name],list.length+2,items)
    list.push(...items)
  }
  function backup(payload){
    const folder=DriveApp.getFolderById(cfg.folder)
    const name='MontX-'+payload.company.id+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+mxId_().slice(0,8)+'.json'
    const blob=Utilities.newBlob(JSON.stringify(payload,null,2),'application/json',name)
    const file=folder.createFile(blob)
    return {name,url:file.getUrl()}
  }
  return {rows,update,append,appendMany,backup,release:mxReleaseStatus_,installation:cfg.installation,now:Math.floor(Date.now()/1000),id:mxId_,secret:mxSecret_,hash:mxHash_}
}
function setupMontX(){
  const ui=SpreadsheetApp.getUi()
  if(mxConfig_())return mxInstall_('',false)
  const result=ui.prompt('Create your company','Company name for this private Google Sheet',ui.ButtonSet.OK_CANCEL)
  if(result.getSelectedButton()!==ui.Button.OK)return
  const name=mxText(result.getResponseText(),70,'your company name')
  return mxInstall_(name,false)
}
function mxInstall_(name,fixture,silent){
  const book=SpreadsheetApp.getActiveSpreadsheet()
  const ui=SpreadsheetApp.getUi()
  const result=mxLocked_(function(){
    const installed=mxConfig_()
    if(installed){
      if(installed.book!==book.getId())throw new Error('Use a fresh spreadsheet and a new bound script.')
      return 'Already set up. Your existing records and keys are unchanged. Use the MontX Nexus menu to reset an account if needed.'
    }
    const tabs=book.getSheets()
    if(tabs.length!==1||tabs[0].getLastRow()!==0||tabs[0].getLastColumn()!==0)
      throw new Error('Start with a NEW blank spreadsheet. Existing records will not be changed.')
    const seed=mxSeed()
    if(!fixture){
      seed.Companies=[{id:'a',name}]
      seed.Memberships=seed.Memberships.filter(m=>m.company==='a').map(m=>Object.assign({},m,{sites:'*'}))
      seed.Users.forEach(u=>{u.name={admin:'Administrator',supervisor:'Site supervisor',viewer:'Viewer'}[u.uid]})
      seed.Sites=[]
    }
    const activation=[]
    seed.Users.forEach(user=>{
      const key=mxSecret_()
      user.recovery=mxHash_('recovery/'+key)
      activation.push(user.login+'\n'+key)
    })
    Object.keys(mxColumns).forEach((name,index)=>{
      const tab=index===0?tabs[0].setName(name):book.insertSheet(name)
      const headers=mxColumns[name]
      tab.getRange(1,1,1,headers.length).setValues([headers]).setBackground('#25282D').setFontColor('#ffffff').setFontWeight('bold')
      tab.setFrozenRows(1)
      tab.setColumnWidths(1,headers.length,145)
      if(name==='Sites')tab.setColumnWidth(7,380)
      mxPut_(tab,headers,2,seed[name])
    })
    const folder=DriveApp.createFolder('MontX Nexus · '+name+' · '+book.getId().slice(-6))
    const cfg={book:book.getId(),folder:folder.getId(),installation:mxId_()}
    SpreadsheetApp.flush()
    PropertiesService.getScriptProperties().setProperty('MONTX_P01',JSON.stringify(cfg))
    return 'Save these single-use keys privately. Each key sets one password.\n\n'+activation.join('\n\n')+
      '\n\nIn MontX, connect your web app URL, then use Set or reset password. Keep this sheet and Drive folder private.'
  })
  if(silent){if(typeof result!=='string')throw Error(result.error);return result}
  onOpen()
  ui.alert('MontX Nexus',typeof result==='string'?result:result.error,ui.ButtonSet.OK)
}
function resetMontXAccount(){
  // Only the spreadsheet owner should have editor access to this review workbook.
  const ui=SpreadsheetApp.getUi(),book=SpreadsheetApp.getActiveSpreadsheet()
  const response=ui.prompt('Reset an account','Enter admin, supervisor or viewer. This revokes the account’s password, sessions and device approvals.',ui.ButtonSet.OK_CANCEL)
  if(response.getSelectedButton()!==ui.Button.OK)return
  const login=response.getResponseText().trim().toLowerCase()
  const result=mxLocked_(function(){
    const cfg=mxConfig_()
    if(!cfg||cfg.book!==book.getId())throw new Error('Wrong workbook')
    const store=mxStore_(cfg,book)
    const user=store.rows('Users').find(u=>u.login===login)
    if(!user)return 'No such account. Nothing changed.'
    const key=mxSecret_()
    store.update('Users',user,{verifier:'',recovery:mxHash_('recovery/'+key),generation:user.generation+1,attempts:0,retryAt:0})
    store.rows('Devices').filter(d=>d.uid===user.uid&&d.state!=='retired').forEach(d=>store.update('Devices',d,{state:'retired',generation:d.generation+1}))
    return 'New single-use activation key for '+login+'\n\n'+key+'\n\nUse Set or reset password on the sign-in page.'
  })
  ui.alert('MontX Nexus',typeof result==='string'?result:result.error,ui.ButtonSet.OK)
}
function mxOutput_(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}
function doPost(event){
  let request
  try{
    const body=event.postData.contents
    if(typeof body!=='string'||body.length>12000)throw new Error('Invalid body')
    request=JSON.parse(body)
  }catch(e){return mxOutput_({ok:false,status:400,code:'request',error:'Invalid request.'})}
  try{
    const response=mxLocked_(function(){
      const cfg=mxConfig_()
      if(!cfg)return {ok:false,status:503,code:'setup',error:'Run setupMontX in a fresh Google Sheet first.'}
      const book=SpreadsheetApp.openById(cfg.book)
      const store=mxStore_(cfg,book)
      if(request&&['releaseStatus','setRelease'].includes(request.action)){
        store.rows('Companies')
        DriveApp.getFolderById(cfg.folder).getId()
        return mxReleaseControl_(request,cfg)
      }
      if(request&&request.action==='ping'){
        store.rows('Companies')
        DriveApp.getFolderById(cfg.folder).getId()
      }
      const result=mxServe(store,request)
      if(result.ok&&request.action==='workspace'){
        result.data.release=mxReleaseStatus_()
        const props=PropertiesService.getScriptProperties()
        if(result.data.release.paired&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(request.client||'')&&props.getProperty('MX_LAST_CLIENT')!==request.client)
          props.setProperty('MX_LAST_CLIENT',request.client)
      }
      return result
    })
    return mxOutput_(response)
  }catch(e){
    return mxOutput_({ok:false,status:503,code:'google',error:'The Google workspace is unavailable. Check its permissions, sheet headers and Drive folder.'})
  }
}

// Only the bound Sheet shows this sidebar. The web endpoint does not route to owner functions.
function montxSetupPanel(){
  const html=HtmlService.createHtmlOutput(mxSetupMarkup_).setTitle('Company setup')
  SpreadsheetApp.getUi().showSidebar(html)
}
function montxCreateCompany(name){
  return mxInstall_(mxText(name,70,'your company name'),false,true)
}
function mxOwnerStore_(){
  const cfg=mxConfig_(),book=SpreadsheetApp.getActiveSpreadsheet()
  if(!cfg||!book||book.getId()!==cfg.book)throw Error('Open the original company Sheet.')
  return mxStore_(cfg,book)
}
function montxSetupState(){
  const cfg=mxConfig_()
  if(!cfg)return {ready:false}
  const store=mxOwnerStore_()
  const name=store.rows('Companies').find(c=>c.id==='a').name
  const sites=Array.from(mxRecords(store,{company:'a',sites:'*'}).current.values()).map(s=>({id:s.id,name:s.name}))
  const access={}
  for(const uid of ['supervisor','viewer'])access[uid]=String(mxMember(store,'a',uid).sites)
  const url=ScriptApp.getService().getUrl()||''
  return {ready:true,name,access,sites,folder:DriveApp.getFolderById(cfg.folder).getId(),
    script:ScriptApp.getScriptId(),url:url.endsWith('/exec')?url:''}
}
function montxAssignSites(uid,all,ids){
  const result=mxLocked_(function(){
    const store=mxOwnerStore_()
    if(!['supervisor','viewer'].includes(uid)||typeof all!=='boolean'||!Array.isArray(ids))throw Error('Check the account and site selection.')
    const member=mxMember(store,'a',uid)
    const {current}=mxRecords(store,{company:'a',sites:'*'})
    if(!all&&(!ids.length||!ids.every(id=>current.has(id))))throw Error('Choose at least one site or allow all sites.')
    store.update('Memberships',member,{sites:all?'*':[...new Set(ids)].join(',')})
    return true
  })
  if(result!==true)throw Error(result.error)
  return true
}

const mxSetupMarkup_="<!doctype html>\n<html lang=\"en\">\n<head><base target=\"_blank\"><meta charset=\"utf-8\">\n<style>\n*{box-sizing:border-box}body{font:14px/1.52 Arial,sans-serif;color:#222;background:#f4f4f2;margin:12px}\nh1{font-size:21px;margin:8px 2px 16px;letter-spacing:-.7px}h1 span{color:#bd5800}\nsection{background:white;margin:10px 0;border-radius:16px;padding:14px}\nh2{font-size:15px;margin:0 0 8px}p{margin:7px 0;color:#545454;overflow-wrap:anywhere}\nbutton,a,input:not([type=checkbox]),select,textarea{display:block;width:100%;font:inherit;padding:10px;border-radius:12px;border:1px solid #ddd;margin:8px 0;background:white;color:inherit}\nbutton,a{text-align:center;cursor:pointer;border-radius:24px;font-weight:bold;text-decoration:none}\nbutton{background:#242628;color:white;border:none}button:disabled{opacity:.5;cursor:wait}label{display:block;padding:4px 0}\npre,textarea{white-space:pre-wrap;overflow-wrap:anywhere;font-family:monospace;font-size:13px}\npre{padding:12px;background:#fff1ce;border-radius:10px}\n#feedback{position:sticky;top:0;border-radius:10px;background:#fff1ce;color:#562200;padding:9px}\n[hidden],:empty#feedback{display:none}\n</style></head>\n<body>\n<h1>Mont<span>X</span> Nexus</h1>\n<div role=\"status\" id=\"feedback\">Checking your Sheet…</div>\n<section>\n<h2>1 · Prepare this company</h2>\n<p id=\"owner\">Use a new, private Sheet in the company’s own Google account. Keep each company in a separate workbook.</p>\n<form id=\"start\" hidden><label>Company name<input id=\"company\" maxlength=\"70\" required></label>\n<button>Create company and Drive folder</button></form>\n<pre hidden id=\"keys\"></pre>\n<button hidden id=\"hide\">I saved the keys privately</button>\n<a hidden id=\"drive\" rel=\"noopener\">Open backup folder</a>\n</section>\n<section id=\"deploy\" hidden>\n<h2>2 · Deploy on Google</h2>\n<p>Open the editor and select Deploy → New deployment → Web app. Only use test data. Executing as yourself with access set to Anyone makes the endpoint public. Keep the Sheet and folder private.</p>\n<a id=\"editor\" rel=\"noopener\">Open Apps Script</a>\n<button id=\"check\">Check deployment</button>\n<div id=\"connect\" hidden>\n<h2>3 · Connect MontX</h2>\n<p>Copy this address into Connect Google Sheets on the MontX sign-in page, then select Test and connect. Set your password using the one-time admin key.</p>\n<textarea id=\"url\" aria-label=\"Deployment URL\" readonly rows=\"4\"></textarea>\n<button id=\"copy\">Copy URL</button>\n</div>\n</section>\n<section id=\"permissions\" hidden>\n<h2>Site access</h2>\n<p>Choose which sites this account can see. Refresh this panel after creating new sites.</p>\n<label>Account<select id=\"account\"><option value=\"supervisor\">Supervisor</option><option value=\"viewer\">Viewer</option></select></label>\n<label><input type=\"checkbox\" id=\"all\"> All current and future sites</label>\n<div id=\"sites\"></div>\n<button id=\"save\">Save site access</button>\n<button id=\"refresh\">Refresh list</button>\n</section>\n<script>\nconst el=id=>document.getElementById(id)\nlet state\nfunction message(text,busy=false){\n el('feedback').textContent=text\n for(const b of document.querySelectorAll('button'))b.disabled=busy\n}\nfunction run(done){\n message('Working…',true)\n return google.script.run.withFailureHandler(e=>message(e.message||'Try again from the Sheet.')).withSuccessHandler(done)\n}\nfunction access(){\n const value=state.access[el('account').value]\n el('all').checked=value==='*'\n const list=el('sites')\n list.replaceChildren()\n for(const s of state.sites){\n   const label=document.createElement('label'),box=document.createElement('input')\n   box.type='checkbox';box.value=s.id;box.checked=value.split(',').includes(s.id)\n   label.append(box,' '+s.name);list.append(label)\n }\n list.hidden=el('all').checked\n}\nfunction refresh(feedback){\n run(data=>{\n  state=data\n  el('start').hidden=data.ready\n  el('deploy').hidden=el('permissions').hidden=el('drive').hidden=!data.ready\n  if(data.ready){\n    el('owner').textContent=data.name+' · Sheet and folder ready'\n    el('drive').href='https://drive.google.com/drive/folders/'+encodeURIComponent(data.folder)\n    el('editor').href='https://script.google.com/home/projects/'+encodeURIComponent(data.script)+'/edit'\n    el('url').value=data.url\n    el('connect').hidden=!data.url\n    access()\n  }\n  message(feedback==='check'?(data.url?'Deployment found. Test the address in MontX.':'No deployment found yet. Deploy the web app first.'):feedback||'')\n }).montxSetupState()\n}\nel('start').onsubmit=e=>{\n e.preventDefault()\n run(value=>{\n   el('keys').textContent=value\n   el('keys').hidden=el('hide').hidden=false\n   el('start').hidden=true\n   refresh('Save the activation keys before closing this panel.')\n }).montxCreateCompany(el('company').value)\n}\nel('hide').onclick=()=>{el('keys').textContent='';el('keys').hidden=el('hide').hidden=true;message('')}\nel('check').onclick=()=>refresh('check')\nel('refresh').onclick=()=>refresh('')\nel('copy').onclick=async()=>{\n el('url').select()\n try{await navigator.clipboard.writeText(el('url').value);message('Address copied.')}\n catch{message('Address selected. Use Copy on your device.')}\n}\nel('all').onchange=()=>el('sites').hidden=el('all').checked\nel('account').onchange=access\nel('save').onclick=()=>{\n const ids=Array.from(document.querySelectorAll('#sites input:checked'),n=>n.value)\n run(()=>refresh('Site access saved. Refresh MontX to see the selection.')).montxAssignSites(el('account').value,el('all').checked,ids)\n}\nrefresh('')\n</script>\n</body>\n</html>\n";

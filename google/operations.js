import {validMaps,labourLine,equipmentCost,expenseModes,expenseTypes,incomeTypes,salaryModes,netWeight,materialCost} from './classic.js'
// Shared calculations for the browser preview, the forms, and the Google web app.
// All checks governing writes run again in Apps Script, under the spreadsheet lock.
export const operationsColumns={
  Vendors:['company','id','version','name','phone','type','sites','karigar','majur','status','author','created','operation','fingerprint','options'],
  Register:['company','id','version','kind','date','site','vendor','title','quantity','unit','rate','amount','link','reference','note','detail','author','created','operation','fingerprint']
}
export const trades=['Labour','Supplier','Machinery','General']
export const categories=['Materials','Hardware','Electrical','Plumbing','Tools','Safety','Spare parts','Equipment','Other']
export const units=['Bags','Ton','Kg','Nos.','m','m²','m³','L','Box','Set']
export const loadItems=['sand','grit','kapachi','metal','rubble','bricks']
export const shifts=['Half Day','Full Day','Full & Half','Double']
export function dayIST(millis=Date.now()){return new Date(millis+19800000).toISOString().slice(0,10)}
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
export function roundMoney(n){return Math.round((n+Number.EPSILON)*100)/100}
function qty(n){return Math.round(n*1000)/1000}
export function crew(group){return labourLine(group)}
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
export function workCharge(groups,rates){
  return roundMoney(labourLine(groups[0],rates[0]).amount+labourLine(groups[1],rates[1]).amount)
}
// Match whole canonical names. Blank variant means the plain item, never a wildcard.
export function supplierLine(v,site,title,variant,unit,date){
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
export function requestStage(order,entries){
  if(['Cancelled','Rejected'].includes(order.detail.stage))return order.detail.stage
  if(remaining(order,entries)<=0)return 'Complete'
  // Previously posted v3 requests with no stage enter the new workflow before their next delivery.
  return order.detail.stage||'Requested'
}
export function openOrder(order,entries){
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
export function remaining(r,entries){
  const received=entries.filter(e=>e.kind==='receipt'&&e.link===r.id)
  return qty(r.quantity-received.reduce((n,e)=>n+(r.unit==='Loads'?1:e.quantity),0))
}
export function stockLines(entries){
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
export const chargeKinds=['attendance','receipt','machine','expense']
export function balances(entries){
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
export function createSite(store,actor,p,current,versions){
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
export function fieldRecords(store,actor,current){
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
export function saveField(store,actor,current,p,fields){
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

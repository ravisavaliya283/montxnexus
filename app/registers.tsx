import {monthName,offsetMonth} from '@/lib/month-review'
import {AttendanceDetails,AttendanceRow} from './attendance-details'
import {SiteAddress} from './location'
import {payroll} from '@/google/classic.js'
import {formatDays,rupees} from '@/lib/model'
import {SectionMenu,FilterTabs} from './section-controls'
import {useEffect,useState,type ReactNode} from 'react'
import {Plus,ChevronRight,ChevronLeft,Phone,Check,Download,Search,Share2,CalendarDays,ClipboardList,SquarePen,HardHat,Building2,Printer,UsersRound,Box} from 'lucide-react'
import {Land,Avatar,initialsOf} from '@/components/ui/corbel-sales-dashboard'
import {type Data,type ViewProps,type Kind,type Operation,type Entry,type Tab,money} from '@/lib/model'
import {moveDate,scoped,actions,dayLabel,entryName,entryTitles,siteName,vendorName,sum,exportEntries,csv} from '@/lib/field'
import {openOrder,requestStage,chargeKinds,dayIST,stockLines,remaining,balances,roundMoney,crew} from '@/google/operations.js'
import {Activity} from './records'
export function Empty({children}:{children:ReactNode}){
 return <div className="blank-state" role="status"><span className="tile-icon"><ClipboardList size={21} strokeWidth={1.6} aria-hidden/></span><span>{children}</span></div>
}
export function IconButton({title,onClick,children}:{title:string;onClick:()=>void;children:ReactNode}){
 return <button className="cb-btn iconround" type="button" onClick={onClick} aria-label={title} title={title}>{children}</button>
}
function SearchBox({q,set,label}:{q:string;set:(s:string)=>void;label:string}){
 return <label className="field-search"><Search size={17}/><input type="search" className="cb-input pl-11!" value={q} onChange={e=>set(e.target.value)} placeholder={label} aria-label={label}/></label>
}
export function Stats({values}:{values:[string,string|number][]}){
 return <div className={'small-stats cb-pane'+(values.length===6?' material-stats':'')}>{values.map(([name,value])=><div key={name}><span className="cb-muted">{name}</span><b key={String(value)} className="stat-value">{value}</b></div>)}</div>
}
export function Shortcut({kind,launch,site,secondary=false,label}:{kind:Operation;launch:ViewProps['launch'];site?:string;secondary?:boolean;label?:string}){
 return <button aria-label={kind==='income'?'Record income':undefined} className={'cb-btn '+(secondary?'':'cb-btn-ink')} onClick={()=>launch({kind,site})}><Plus size={16}/>{label||actions[kind].title}</button>
}
export function Sites({d,launch,edit,filter,shareSite}:ViewProps){
 const [q,change]=useState('')
 const list=d.sites.filter(s=>(s.name+' '+s.location+' '+s.status).toLowerCase().includes(q.trim().toLowerCase()))
 return <div className="view-stack">
 <div className="register-tools"><SearchBox label="Search sites or locations" q={q} set={change}/>{d.person.role==='admin'&&<Shortcut kind="newSite" launch={launch}/>}</div>
 <div className="site-grid">{list.map((s,i)=>{
  const records=scoped(d,s.id),active=s.status==='active'
  const count=records.filter(r=>r.kind==='attendance'&&r.date===dayIST()).reduce((n,r)=>n+r.quantity,0)
  return <Land key={s.id} i={Math.min(i,5)} className="cb-pane data-card site-tile">
   <header className="row-top"><div className="min-w-0"><h2 className="card-title"><button className="site-name" aria-label={s.name+' overview'} onClick={()=>filter(s.id)}>{s.name}<ChevronRight size={17}/></button></h2>
    <SiteAddress site={s}/></div>
    <span className={'state-pill'+(active?' good':'')}>{active?'Active':'Paused'}</span>
   </header>
   <div className="inline-stats">
    <span>Crew today <b>{count}</b></span><span>Vendors <b>{d.vendors.filter(v=>v.sites.includes(s.id)&&v.status==='active').length}</b></span>
    {d.person.role==='admin'&&<span>Total cost <b>{money(sum(records))}</b></span>}
   </div>
   <div className="row-buttons"><button className="cb-btn" onClick={()=>edit(s)}><SquarePen size={16}/>{d.person.role==='viewer'?'Details':'Edit site'}</button>
    <button className="cb-btn" aria-label={'Share location for '+s.name} aria-haspopup="dialog" onClick={()=>shareSite(s.id)}><Share2 size={16}/>Share location</button>
    {active&&d.person.role!=='viewer'&&<button className="cb-btn cb-btn-ink" onClick={()=>launch({kind:'attendance',site:s.id})}><HardHat size={16}/>Attendance</button>}</div>
  </Land>
 })}</div>
 {!list.length&&<Empty>{q?'No matching sites.':'Create your first site to get started.'}</Empty>}
 </div>
}
export function Vendors({d,launch,scope,initialQuery}:ViewProps&{initialQuery:string}){
 const [q,change]=useState(initialQuery),[type,setType]=useState('')
 const admin=d.person.role==='admin'
 const list=d.vendors.filter(v=>(scope==='all'||v.sites.includes(scope))&&(!type||v.type===type)&&(v.name+' '+v.phone+' '+(v.description||'')+' '+v.type+' '+v.sites.map(id=>siteName(d,id)).join(' ')).toLowerCase().includes(q.trim().toLowerCase()))
 const due=admin?balances(scoped(d,scope)):[]
 function download(){
   csv('Vendors',[['Name','Type','Phone','Sites','Status',...(admin?['Karigar INR','Majur INR']:[])],...list.map(v=>[v.name,v.type,v.phone,v.sites.map(id=>siteName(d,id)).join(', '),v.status,...(admin?[v.karigar||0,v.majur||0]:[])])])
 }
 return <div className="view-stack">
 <div className="register-tools vendor-tools"><SearchBox q={q} set={change} label="Search name, phone or site"/>
 <FilterTabs label="Vendor type filter" options={['All types','Labour','Supplier','Machinery','General']} value={type||'All types'} select={t=>setType(t==='All types'?'':t)}/>
 <div className="row-buttons"><IconButton title="Export vendors" onClick={download}><Download size={16}/></IconButton>{admin&&<Shortcut kind="vendor" launch={launch}/>}</div></div>
 <Land className="cb-pane register-card">
 <header className="row-top"><h2>Vendor directory</h2><span className="cb-muted">{list.length} {list.length===1?'vendor':'vendors'}</span></header>
 {list.map((v,i)=>{
  const amt=due.filter(b=>b.vendor===v.id).reduce((n,b)=>n+b.due,0)
  const active=v.status==='active'
  const site=scope
  return <div className="vendor-row" key={v.id}>
   <div className="row-identity"><Avatar m={{name:v.name,initials:initialsOf(v.name),hue:[218,28,135,267][i%4]}} size={43}/>
    <div className="min-w-0"><h3>{v.name}</h3><small>{v.type}{!active?' · Inactive':''} · {v.sites.map(id=>siteName(d,id)).join(', ')}</small>
    {v.description&&<small>{v.description}</small>}{v.phone&&<a className="inline-flex items-center gap-2 text-sm mt-1" href={'tel:'+v.phone.replace(/[^+\d]/g,'')}><Phone size={13}/>{v.phone}</a>}</div></div>
   {admin&&<div className="vendor-amount"><b>{money(amt)}</b><small>Outstanding</small></div>}
   <div className="row-buttons">{active&&d.person.role!=='viewer'&&v.type==='Labour'&&<button className="cb-btn" onClick={()=>launch({kind:'attendance',site,vendor:v.id})}>Attendance</button>}
   {admin&&active&&v.type==='Supplier'&&<button className="cb-btn" onClick={()=>launch({kind:'receipt',site,vendor:v.id})}>Receive</button>}
   {admin&&active&&v.type==='Machinery'&&<button className="cb-btn" onClick={()=>launch({kind:'machine',site,vendor:v.id})}>Log work</button>}
   {admin&&<IconButton title={'Edit '+v.name} onClick={()=>launch({kind:'vendor',editVendor:v})}><SquarePen size={17}/></IconButton>}</div>
  </div>
 })}
 {!list.length&&<Empty>{d.vendors.length?'No vendors match these filters.':'Add a vendor and assign their sites.'}</Empty>}
 </Land></div>
}
export function Row({d,e,onOpen}:{d:Data;e:Entry;onOpen:(e:Entry)=>void}){
 const Icon=actions[e.kind].icon
 const shiftDays=(n:number,type:string)=>formatDays(n)+' '+type+(n===1?' day':' days')
 const attendance=e.kind==='attendance'
 const a=attendance?crew(e.detail.karigar!).days:0,b=attendance?crew(e.detail.majur!).days:0
 const text=attendance?shiftDays(a,'Karigar')+' · '+shiftDays(b,'Majur'):e.kind==='salary'||e.kind==='machine'?vendorName(d,e.vendor):e.kind==='request'?requestStage(e,d.entries):entryTitles[e.kind]
 return <button className="entry-row cb-row" onClick={()=>onOpen(e)}>
  <span className="tile-icon"><Icon size={19} strokeWidth={1.8}/></span>
  <span className="min-w-0 flex-1"><b>{entryName(d,e)}</b><small>{siteName(d,e.site)} · {text}</small></span>
  <span className="entry-value">{attendance&&(d.person.role!=='admin'||e.amount==null)?<b>{shiftDays(a+b,'paid')}</b>:e.detail.unpriced?<b>Rate required</b>:e.amount!=null&&chargeKinds.concat(['salary','income','payment']).includes(e.kind)?<b>{rupees(e.amount)}</b>:<b>{e.quantity} {e.unit}</b>}<small>{dayLabel(e.date,true)}</small></span>
  <ChevronRight size={16} className="cb-faint max-sm:hidden"/>
 </button>
}
type RegisterProps=ViewProps&{menuHost?:HTMLElement|null;inspect:(e:Entry)=>void;initialDate:string;tab:Tab;initialGroup:string;initialQuery?:string;initialVendor?:string}
function List({d,entries,inspect,title,children,attendance=false,reset}:{reset?:()=>void;attendance?:boolean;d:Data;entries:Entry[];inspect:(e:Entry)=>void;title:string;children?:ReactNode}){
 return <Land className="cb-pane register-card"><header className="row-top"><h2>{title}</h2><span className="cb-muted">{entries.length} {entries.length===1?'entry':'entries'}</span></header>
 {entries.map(e=>attendance?<AttendanceRow key={e.id} d={d} e={e} onOpen={inspect}/>:<Row e={e} d={d} key={e.id} onOpen={inspect}/>)}
 {!entries.length&&<Empty>No entries for this selection.{reset&&<button className="link clear-register" onClick={reset}>Show all attendance</button>}</Empty>}{children}</Land>
}
function Exports({d,entries,page}:{d:Data;entries:Entry[];page:string}){
 return <div className="row-buttons"><IconButton title="Download CSV" onClick={()=>exportEntries(d,entries,page)}><Download size={17}/></IconButton>
 <IconButton title="Print or save PDF" onClick={()=>window.print()}><Printer size={17}/></IconButton></div>
}
function MonthFilter({period,clear}:{period:string;clear:()=>void}){
 const label=new Date(period+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})
 return <button className="cb-btn" onClick={clear} aria-label={'Show all dates, currently '+label}><CalendarDays size={16}/>{label} · Show all dates</button>
}
// A vendor can still have historical entries after its site assignment changes.
function useRegisterVendor(d:Data,scope:string,type:'Labour'|'Supplier',initial=''){
 const [selected,select]=useState(initial)
 const history=new Set(scope==='all'?[]:scoped(d,scope).map(e=>e.vendor))
 const options=d.vendors.filter(v=>v.type===type&&(scope==='all'||v.sites.includes(scope)||history.has(v.id)))
 const vendor=selected&&options.some(v=>v.id===selected)?selected:''
 useEffect(()=>{if(selected&&!vendor)select('')},[selected,vendor])
 return {vendor,select,options}
}

export function Attendance({d,scope,initialDate,launch,inspect,go}:RegisterProps){
 const today=dayIST()
 const [mode,switchMode]=useState(initialDate.length===7?'Month':'Day')
 const [selectedDate,change]=useState(initialDate.length===10?initialDate:today)
 const [month,setMonth]=useState((initialDate||today).slice(0,7))
 const period=mode==='Month'?month:''
 const date=mode==='Day'?selectedDate:''
 function chooseMode(next:string){
  if(next==='Month'&&date)setMonth(date.slice(0,7))
  if(next==='Day'&&period)change(today.startsWith(period)?today:selectedDate.startsWith(period)?selectedDate:period+'-01')
  switchMode(next)
 }
 const {vendor,select,options:vendors}=useRegisterVendor(d,scope,'Labour')
 const list=scoped(d,scope).filter(e=>e.kind==='attendance'&&e.date.startsWith(period)&&(!date||e.date===date)&&(!vendor||e.vendor===vendor))
 const counts=(t:'karigar'|'majur')=>list.reduce((n,e)=>n+crew(e.detail[t]!).days,0)
 const a=counts('karigar'),b=counts('majur'),admin=d.person.role==='admin'
 return <div className="view-stack">
  <div className="register-tools attendance-tools">
   <FilterTabs label="Attendance period" options={['Day','Month','All dates']} value={mode} select={chooseMode}/>
   {!!period&&<div className="date-step">
    <button aria-label="Previous month" disabled={period<='2000-01'} onClick={()=>setMonth(offsetMonth(period,-1))}><ChevronLeft size={16}/></button>
    <input type="month" aria-label="Attendance month" min="2000-01" max={today.slice(0,7)} value={period} onChange={e=>{
     const m=e.target.value
     if(m&&e.target.validity.valid)setMonth(m)
    }}/>
    <button aria-label="Next month" disabled={period>=today.slice(0,7)} onClick={()=>setMonth(offsetMonth(period,1))}><ChevronRight size={16}/></button>
   </div>}
   {!!date&&<div className="date-step">
    <button aria-label="Previous day" disabled={date<='2000-01-01'} onClick={()=>change(moveDate(date,-1))}><ChevronLeft size={16}/></button>
    <input type="date" aria-label="Attendance date" min="2000-01-01" max={today} value={date} onChange={e=>{if(e.target.value&&e.target.validity.valid)change(e.target.value)}}/>
    <button aria-label="Next day" disabled={date>=today} onClick={()=>change(moveDate(date,1))}><ChevronRight size={16}/></button>
   </div>}
   {date&&date!==today&&<button className="cb-btn" onClick={()=>{change(today);switchMode('Day')}}>Today</button>}
   <select className="select-small" aria-label="Filter by labour vendor" value={vendor} onChange={e=>select(e.target.value)}><option value="">All contractors</option>
     {vendors.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
   {admin&&<button className="cb-btn" onClick={()=>go('finance','Salary',period||date||dayIST(),vendor)}>Salary</button>}
   <div className="flex gap-2 items-center ml-auto flex-wrap"><Exports d={d} entries={list} page="Attendance"/>
   {d.person.role!=='viewer'&&<button className="cb-btn cb-btn-ink" onClick={()=>launch({kind:'attendance',date:date||dayIST(),vendor,site:scope})}><Plus size={16}/>Mark attendance</button>}</div>
  </div>
  <Stats values={[[ 'Attendance entries',list.length],['Karigar days',formatDays(a)],['Majur days',formatDays(b)],admin?['Total wages',rupees(sum(list))]:['Total paid days',formatDays(a+b)]]}/>
  <List attendance reset={mode!=='All dates'||vendor?()=>{switchMode('All dates');select('')}:undefined} title={period?'Attendance · '+monthName(period):date?'Attendance · '+dayLabel(date,true):'All attendance'} entries={list} d={d} inspect={inspect}/>
 </div>
}
export function Materials({menuHost,d,scope,launch,inspect,initialGroup,initialDate,initialQuery=''}:RegisterProps){
 const [period,setPeriod]=useState(initialDate.length===7?initialDate:'')
 const tabs=['Requests','Deliveries','Stock','Usage',...(d.person.role==='admin'?['Ledger']:[])]
 const [group,switchTo]=useState(tabs.includes(initialGroup)?initialGroup:'Requests'),[q,set]=useState(initialQuery)
 const {vendor,select,options:suppliers}=useRegisterVendor(d,scope,'Supplier')
 const rows=scoped(d,scope),admin=d.person.role==='admin',edit=d.person.role!=='viewer'
 const matches=(s:string)=>s.toLowerCase().includes(q.trim().toLowerCase())
 const matching=rows.filter(e=>matches(e.title+' '+(e.detail.variant||'')+' '+(e.detail.vehicle||'')+' '+e.reference+' '+vendorName(d,e.vendor)+' '+siteName(d,e.site)))
 const search=matching.filter(e=>e.date.startsWith(period)&&(!vendor||e.vendor===vendor))
 const items=search.filter(e=>group==='Requests'?e.kind==='request':group==='Ledger'?['receipt','expense','payment'].includes(e.kind)&&d.vendors.some(v=>v.id===e.vendor&&v.type==='Supplier'):group==='Deliveries'?e.kind==='receipt':['waste','use'].includes(e.kind))
 const deliveries=search.filter(e=>e.kind==='receipt')
 const requests=matching.filter(e=>e.kind==='request'&&openOrder(e,rows))
 const open=requests.filter(e=>e.date.startsWith(period)&&(!vendor||e.vendor===vendor))
 const pending=group==='Requests'?open.length:requests.length
 const stock=stockLines(rows).filter(x=>matches(x.title+' '+x.variant+' '+siteName(d,x.site)))
 return <div className="view-stack">
  <SectionMenu host={menuHost} label="Materials sections" value={group}
   items={tabs.map(id=>id==='Requests'?{id,label:id,count:pending,sr:pending?' open':undefined}:{id,label:id})}
   select={g=>{if(g!==group){switchTo(g);select('');setPeriod('')}}}/>
  {group==='Ledger'?<Stats values={[['Purchases + credit',rupees(sum(items,['receipt','expense']))],['Payments',rupees(sum(items,['payment']))],['Net charges',rupees(sum(items,['receipt','expense'])-sum(items,['payment']))],['Awaiting rate',deliveries.filter(e=>e.detail.unpriced).length]]}/>:
   <Stats values={[['Open requests',open.length],['Dispatched',open.filter(e=>e.detail.stage==='Dispatched').length],['Deliveries',deliveries.length],
    ['Suppliers',new Set(deliveries.map(e=>e.vendor)).size],admin?['Awaiting rate',deliveries.filter(e=>e.detail.unpriced).length]:['Items in stock',stock.filter(s=>s.available>0).length],
    admin?['Purchase value',money(sum(deliveries))]:['Usage entries',search.filter(e=>['use','waste'].includes(e.kind)).length]]}/>}
  <div className="register-tools">
   {group==='Ledger'&&<select aria-label="Supplier ledger" className="select-small" value={vendor} onChange={e=>select(e.target.value)}><option value="">All suppliers</option>{suppliers.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>}
   {period&&<MonthFilter period={period} clear={()=>setPeriod('')}/>}
   <SearchBox label="Search item, site or challan"  q={q} set={set}/>
   {group==='Stock'?<IconButton title="Export stock" onClick={()=>csv('Stock',[['Site','Item','Variant','Unit','Received','Used','Wasted','Available'],...stock.map(s=>[siteName(d,s.site),s.title,s.variant,s.unit,s.inward,s.used,s.waste,s.available])])}><Download size={17}/></IconButton>:<Exports d={d} entries={items} page={group}/>}
   {edit&&<div className="row-buttons material-actions">
    {['Stock','Usage'].includes(group)&&<><Shortcut kind="waste" launch={launch} secondary/><Shortcut kind="use" launch={launch}/></>}
    {admin&&<Shortcut kind="receipt" launch={launch} secondary/>}
    <Shortcut kind="request" launch={launch}/>
   </div>}</div>
  {group==='Stock'?<Land className="cb-pane register-card"><header><h2>Stock by site</h2></header>
   {stock.map(s=><div key={JSON.stringify([s.site,s.title,s.variant,s.unit])} className="vendor-row"><div className="row-identity"><span className="tile-icon"><Box size={19}/></span><div><h3>{[s.title,s.variant].filter(Boolean).join(' · ')} · {siteName(d,s.site)}</h3><small>{s.inward} received · {s.used} used · {s.waste} wasted</small></div></div><b>{s.available} {s.unit}</b>
   {edit&&s.available>0&&<button className="cb-btn" onClick={()=>launch({kind:'use',...s})}>Use stock</button>}</div>)}
   {!stock.length&&<Empty>No stock received for this selection.</Empty>}</Land>:
   group==='Requests'?<Land className="cb-pane register-card"><header className="row-top"><h2>Material requests</h2><small>{open.length} open</small></header>
   {items.map(o=>{const left=remaining(o,rows),stage=requestStage(o,rows);return <div className="request-row" key={o.id}>
   <button className="grid gap-1 text-left min-w-0" onClick={()=>inspect(o)}><b>{[o.title,o.detail.variant].filter(Boolean).join(' · ')}</b><small>{stage} · {siteName(d,o.site)} · {dayLabel(o.date)}</small></button>
   <div className="grid gap-2"><small>{Number((o.quantity-left).toFixed(3))} of {o.quantity} {o.unit} received</small><progress className="mx-meter" aria-label={o.title+' delivered'} value={o.quantity-left} max={o.quantity}/></div>
   {openOrder(o,rows)&&admin&&d.sites.some(s=>s.id===o.site&&s.status==='active')?<button className="cb-btn" onClick={()=>inspect(o)}>{({Requested:'Acknowledge',Acknowledged:'Order',Ordered:'Dispatch',Dispatched:'Receive'} as Record<string,string>)[stage]}</button>:<span className="state-pill">{openOrder(o,rows)?left+' remaining':stage}</span>}</div>})}
   {!items.length&&<Empty>No requests for this selection.</Empty>}</Land>:<List title={group==='Usage'?'Consumption and wastage':group==='Ledger'?'Supplier ledger':'Delivery register'} entries={items} d={d} inspect={inspect}/>}
 </div>
}
function Salary({d,scope,launch,inspect,initialDate,initialVendor}:Pick<RegisterProps,'d'|'scope'|'launch'|'inspect'|'initialDate'|'initialVendor'>){
 const [month,period]=useState((initialDate||dayIST()).slice(0,7))
 const {vendor,select,options:labour}=useRegisterVendor(d,scope,'Labour',initialVendor)
 const ids=labour.map(v=>v.id)
 const records=scoped(d,scope).filter(e=>(!vendor||e.vendor===vendor)&&ids.includes(e.vendor)&&['salary','payment','attendance'].includes(e.kind))
 const rows=payroll(records,ids,month)
 const current=records.filter(e=>e.date.startsWith(month))
 const total=(key:'opening'|'earned'|'withdrawn'|'paid'|'balance')=>roundMoney(rows.reduce((sum,row)=>sum+row[key],0))
 const download=()=>csv('Salary-'+month,[['Month','Vendor','Site','Karigar days','Majur days','Worker-hours','Opening INR','Earned INR','Withdrawal INR','Paid INR','Balance INR'],
  ...rows.map(r=>[month,vendorName(d,r.vendor),siteName(d,r.site),r.karigar,r.majur,r.hours,r.opening,r.earned,r.withdrawn,r.paid,r.balance])])
 return <div className="view-stack">
  <div className="register-tools">
    <input aria-label="Salary month" className="select-small month-picker" type="month" value={month} max={dayIST().slice(0,7)} onChange={e=>period(e.target.value||dayIST().slice(0,7))}/>
    <select className="select-small" aria-label="Salary vendor" value={vendor} onChange={e=>select(e.target.value)}><option value="">All vendors</option>
     {labour.map(v=><option value={v.id} key={v.id}>{v.name}</option>)}</select>
    <div className="row-buttons ml-auto"><IconButton title="Download salary CSV" onClick={download}><Download size={16}/></IconButton>
    <IconButton title="Print salary statement or save PDF" onClick={()=>window.print()}><Printer size={16}/></IconButton>
    <button className="cb-btn cb-btn-ink" onClick={()=>launch({kind:'salary',vendor})}><Plus size={16}/>Withdrawal / payment</button></div>
  </div>
  <Stats values={[[ 'Opening balance',rupees(total('opening'))],['Gross earnings',rupees(total('earned'))],['Advances + payments',rupees(total('withdrawn')+total('paid'))],['Net payable',rupees(total('balance'))]]}/>
  <Land className="cb-pane register-card"><header><h2>Salary statement · {month}</h2></header>
   {rows.map(r=><div className="payrow" key={r.vendor+r.site}>
     <div className="row-top"><div><h3>{vendorName(d,r.vendor)}</h3><small>{siteName(d,r.site)} · {formatDays(r.karigar)} Karigar days · {formatDays(r.majur)} Majur days · {formatDays(r.hours)} worker-hours</small></div><strong>{rupees(r.balance)}</strong></div>
     <div className="pay-parts">{[['Opening',r.opening],['Earned',r.earned],['Withdrawal',r.withdrawn],['Salary paid',r.paid]].map(([label,n])=><div key={label}><small>{label}</small>{rupees(Number(n))}</div>)}</div>
   </div>)}
   {!rows.length&&<Empty>No earnings, transactions or opening balance for this selection.</Empty>}
  </Land>
  <List title="Withdrawals and payments" d={d} entries={current.filter(e=>e.kind!=='attendance')} inspect={inspect}/>
  <List title="Attendance earnings" d={d} entries={current.filter(e=>e.kind==='attendance')} inspect={inspect}/>
 </div>
}
export function Accounts({menuHost,d,scope,launch,inspect,initialGroup,initialDate,initialVendor,initialQuery=''}:RegisterProps){
 const [month,setMonth]=useState(initialDate.slice(0,7))
 const [group,set]=useState(initialGroup||'Outstanding'),[q,change]=useState(initialQuery)
 const rows=scoped(d,scope)
 const match=(s:string,v:string,t='')=>(siteName(d,s)+' '+vendorName(d,v)+' '+t).toLowerCase().includes(q.trim().toLowerCase())
 const accounts=balances(rows).filter(x=>match(x.site,x.vendor))
 const pending=accounts.filter(b=>b.due>0).length
 const switcher=<SectionMenu host={menuHost} label="Accounts sections" value={group} select={set}
  items={['Outstanding','Salary','Charges','Expenses','Payments','Income'].map(id=>id==='Outstanding'?{id,label:id,count:pending,sr:pending?(pending===1?' balance due':' balances due'):undefined}:{id,label:id})}/>
 if(group==='Salary')return <div className="view-stack">{switcher}<Salary {...{d,scope,launch,inspect,initialDate,initialVendor}}/></div>
 const visible=rows.filter(r=>group==='Outstanding'||!month||r.date.startsWith(month))
 const list=visible.filter(x=>match(x.site,x.vendor,x.title+' '+x.reference)&&(
    group==='Payments'?['payment','salary'].includes(x.kind):group==='Income'?x.kind==='income':group==='Expenses'?x.kind==='expense':chargeKinds.includes(x.kind)))
 const due=accounts.reduce((n,b)=>n+Math.max(0,b.due),0)
 const download=()=>csv('Balance',[['Site','Vendor','Booked INR','Paid INR','Due INR'],...accounts.map(b=>[siteName(d,b.site),vendorName(d,b.vendor),b.billed,b.paid,b.due])])
 return <div className="view-stack">
 {switcher}
 <div className="register-tools"><SearchBox label="Search site, vendor or entry" q={q} set={change}/>
  <div className="row-buttons"><Shortcut kind="income" label="Income" launch={launch} secondary/><Shortcut kind="expense" label="Expense" launch={launch} secondary/><Shortcut kind="payment" label="Payment" launch={launch}/></div>
 </div>
 <Stats values={[['Booked costs',money(sum(visible))],['Income',money(sum(visible,['income']))],['Vendor payments',money(sum(visible,['payment','salary']))],['Due · all dates',money(due)]]}/>
 {(group==='Expenses'||group==='Income')&&<div className="field-notice">Income less expenses · <b>{rupees(roundMoney(sum(visible,['income'])-sum(visible,['expense'])))}</b></div>}
 <div className="register-tools">
 {group!=='Outstanding'&&<div className="row-buttons"><input aria-label="Accounts month" className="select-small month-picker" type="month" value={month} max={dayIST().slice(0,7)} onChange={e=>setMonth(e.target.value)}/>{month&&<button className="cb-btn" onClick={()=>setMonth('')}>All dates</button>}</div>}
 {group==='Outstanding'?<div className="row-buttons"><IconButton title="Export balances" onClick={download}><Download size={16}/></IconButton><IconButton title="Print balances" onClick={()=>window.print()}><Printer size={16}/></IconButton></div>:<Exports d={d} entries={list} page={group}/>}</div>
 {group==='Outstanding'?<Land className="cb-pane register-card"><header><h2>Vendor balances</h2></header>
 {accounts.sort((a,b)=>b.due-a.due).map(b=><div className="vendor-row" key={b.site+b.vendor}><div className="row-identity"><div><h3>{vendorName(d,b.vendor)}</h3>
 <small>{siteName(d,b.site)} · {money(b.billed)} booked · {money(b.paid)} paid</small></div></div>
 <b>{money(Math.abs(b.due))}</b>{b.due<0?<span className="state-pill">Advance</span>:b.due>0?<button className="cb-btn" onClick={()=>launch({kind:'payment',vendor:b.vendor,site:b.site})}>Record payment</button>:<span className="state-pill good"><Check size={15}/>Settled</span>}</div>)}
 {!accounts.length&&<Empty>No vendor balances to show.</Empty>}</Land>:<List title={group+(month?' · '+month:'')} entries={list} inspect={inspect} d={d}/>}
 </div>
}
export function Log({menuHost,d,scope,inspect,launch,tab,filter,edit,initialDate}:RegisterProps){
 const [period,setPeriod]=useState(initialDate.length===7?initialDate:'')
 const [q,change]=useState(''),[group,set]=useState('Register')
 const machine=tab==='equipment'
 const list=scoped(d,scope).filter(e=>e.date.startsWith(period)&&(!machine||e.kind==='machine')&&(entryTitles[e.kind]+' '+siteName(d,e.site)+' '+vendorName(d,e.vendor)+' '+e.title+' '+e.note+' '+e.date+' '+e.reference).toLowerCase().includes(q.toLowerCase().trim()))
 return <div className="view-stack">
 {!machine&&<SectionMenu host={menuHost} label="Activity sections" items={['Register','Site edits'].map(id=>({id,label:id}))} value={group} select={set}/>}
 {group==='Site edits'?<Activity d={d} edit={edit} filter={filter} scope={scope}/>:<>
 <div className="register-tools">{period&&<MonthFilter period={period} clear={()=>setPeriod('')}/>}<SearchBox q={q} set={change} label={machine?'Search machinery or vendor':'Search by type, date or name'}/><Exports d={d} entries={list} page={tab}/>{machine&&<Shortcut kind="machine" launch={launch}/>}</div>
 {machine&&<Stats values={[[ 'Work entries',list.length],['Machine hours',roundMoney(list.filter(e=>e.unit==='Hours').reduce((a,e)=>a+e.quantity,0))],['Charges',money(sum(list))]]}/>}
 <List entries={list} d={d} inspect={inspect} title={machine?'Machinery register':'All entries'}/></>}
 </div>
}
export function EntryDetails({d,e,launch}:{d:Data;e:Entry;launch:ViewProps['launch']}){
 if(e.kind==='attendance')return <AttendanceDetails key={e.id} d={d} e={e} launch={launch}/>
 const lines=[['Site',siteName(d,e.site)],['Date',dayLabel(e.date,true)],['Vendor',e.vendor?vendorName(d,e.vendor):''],['Category',e.detail.category],['Quantity',e.quantity?String(Number(e.quantity.toFixed(3)))+' '+e.unit:''],['Payee / source',e.detail.payee],['Material subtype',e.detail.variant],['Brand',e.detail.brand],['Gross weight',e.detail.gross?e.detail.gross+' Ton':''],['Tare weight',e.detail.tare!=null?e.detail.tare+' Ton':''],['Session 1',e.detail.start?e.detail.start+' – '+e.detail.end:''],['Session 2',e.detail.start2?e.detail.start2+' – '+e.detail.end2:''],['Billable time',e.detail.minutes?Math.floor(e.detail.minutes/60)+' h '+e.detail.minutes%60+' min':''],['Unit rate',e.rate?money(e.rate):''],['Amount',e.detail.unpriced?'Rate required':e.amount!=null&&chargeKinds.concat(['salary','income','payment']).includes(e.kind)?rupees(e.amount):''],['Reference',e.reference],['Vehicle',e.detail.vehicle],['Mode',e.detail.mode],['Note',e.note],['Recorded by',e.author],['Version',String(e.version)]]
 return <>
  <h3 className="card-title">{e.title}</h3><dl className="entry-details">{lines.filter(([,v])=>v).map(([key,v])=><div key={key}><dt>{key}</dt><dd>{v}</dd></div>)}</dl>
  {e.detail.lines?.map((line,i)=><div className="field-notice" key={i}>{line.size} · {line.qty} Ton{d.person.role==='admin'&&(line.rate==null?' · Rate required':' × '+rupees(line.rate))}</div>)}
  {e.kind==='salary'&&d.person.role==='admin'&&<button className="cb-btn cb-btn-ink" onClick={()=>launch({kind:'salary',site:e.site,vendor:e.vendor,entry:e})}>Edit withdrawal / payment</button>}
  {e.kind==='receipt'&&e.detail.unpriced&&d.person.role==='admin'&&<button className="cb-btn cb-btn-ink" onClick={()=>launch({kind:'receipt',site:e.site,vendor:e.vendor,entry:e})}>Set purchase rates</button>}
 </>
}

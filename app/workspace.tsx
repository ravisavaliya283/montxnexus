import {OneFlow,useDecision} from './one-flow'
import {QuickRequest,OrderFlow} from './procurement'
import {PendingPanel,SyncButton} from './sync'
import {observeSync} from '@/lib/sync'
import {connected} from '@/lib/client'
import {useMemo,useState,useRef,useCallback,useEffect,type ReactNode} from 'react'
import {AnimatePresence,motion} from 'motion/react'
import {Bell,LayoutGrid,Building2,ChevronDown,History,Sun,Moon,Settings2,LogOut,Search,HardHat,MonitorSmartphone,CircleHelp,Truck,Wallet,Box,UsersRound,Plus,Menu,ChevronRight} from 'lucide-react'
import {PillTabs,Avatar,RiseTitle,EXPO,initialsOf} from '@/components/ui/corbel-sales-dashboard'
import {type Data,type Site,type Tab,type Draft,type Entry,type Operation,roles} from '@/lib/model'
import {actions,titles,available,formTitle,entryTitles,dayLabel} from '@/lib/field'
import {dayIST} from '@/google/operations.js'
import {Logo,type ThemeProps} from './shell'
import {LocationPanel} from './location'
import {SiteEditor,type Refresh} from './records'
import {Sites,Vendors,Attendance,Materials,Accounts,Log,EntryDetails,IconButton} from './registers'
import {EntryForm} from './entry'
import Dashboard from './dashboard'
import {dashboardData} from '@/lib/notifications'
import {Notifications,useInbox} from './notifications'
import {Account,Devices} from './access'

type Props=ThemeProps&{d:Data;refresh:Refresh;logout:(message?:string)=>Promise<void>;toast:(s:string)=>void}
type Panel={kind:'location';id:string}|{kind:'edit';site:Site}|{kind:'detail';id:string;entryKind:Entry['kind']}|{kind:'form';draft:Draft}|{kind:'notifications'|'pending'|'help'|'search'|'company'|'quick'|'menu'}
const primary:Tab[]=['overview','sites','attendance','vendors','materials']
const tools:Tab[]=['finance','equipment','activity','devices','account']
const icons={overview:LayoutGrid,sites:Building2,attendance:HardHat,vendors:UsersRound,materials:Box,equipment:Truck,finance:Wallet,activity:History,devices:MonitorSmartphone,account:Settings2}
const groups:Partial<Record<Operation,string>>={salary:'Salary',request:'Requests',receipt:'Deliveries',waste:'Usage',use:'Usage',payment:'Payments',income:'Income',expense:'Expenses'}
const sheets={location:'Share location',notifications:'Notifications',pending:'Save status',help:'Workspace guide',search:'Search workspace',company:'Your workspace',quick:'Quick add',menu:'Workspace menu'}
export default function Workspace({d,dark,toggle,refresh,logout,toast}:Props){
 const [tab,setTab]=useState<Tab>('overview'),[siteId,setScope]=useState('all'),[panel,show]=useState<Panel|null>(null)
 const [q,search]=useState('')
 const [menuHost,setMenuHost]=useState<HTMLDivElement|null>(null)
 const [page,setPage]=useState({initialDate:'',initialGroup:'',initialQuery:'',initialVendor:'',revision:0})
 const main=useRef<HTMLElement>(null),dirty=useRef(false),saving=useRef(false)
 const me=d.person,viewer=me.role==='viewer',admin=me.role==='admin'
 const scope=d.sites.some(s=>s.id===siteId)?siteId:'all'
 const today=dayIST()
 const summary=useMemo(()=>dashboardData(d,scope,today),[d,scope,today])
 const canFilter=!['sites','account','devices'].includes(tab)
 const allowedTools=tools.filter(t=>admin||!['equipment','finance'].includes(t))
 const count=d.devices.filter(x=>x.state==='pending').length
 const ask=useDecision()
 const dismiss=useCallback(()=>{
   dirty.current=false;show(null);search('')
 },[])
 const close=useCallback(()=>{
   if(saving.current)return
   if(dirty.current){ask({prompt:'Discard unsaved changes?',apply:dismiss});return}
   dismiss()
 },[ask,dismiss])
 useEffect(()=>observeSync(event=>{
  if(event==='queued'){saving.current=false;dirty.current=false;show({kind:'pending'})}
 }),[])
 const go=(next:Tab,initialGroup='',initialDate='',filterValue='')=>{
   const salary=next==='finance'&&initialGroup==='Salary'
   dismiss();setTab(next);setPage(p=>({initialGroup,initialDate,initialQuery:salary?'':filterValue,initialVendor:salary?filterValue:'',revision:p.revision+1}))
   main.current?.scrollTo(0,0);window.scrollTo(0,0)
 }
 const edit=(site:Site)=>show({kind:'edit',site})
 const inspect=(entry:Entry)=>show({kind:'detail',id:entry.id,entryKind:entry.kind})
 const filter=(id:string)=>{setScope(id);go('overview')}
 const quick=()=>show({kind:'quick'})
 const launch=(draft:Draft)=>show({kind:'form',draft:{...draft,site:draft.site||scope}})
 const openInbox=()=>show({kind:'notifications'})
 const inbox=useInbox(d,summary,item=>{
  switch(item.kind){
   case 'price':case 'request':inspect(item.entry);break
   case 'device':go('devices');break
   case 'attendance':
    if(viewer){setScope(item.site);go('attendance','',today)}
    else launch({kind:'attendance',site:item.site,date:today})
    break
   case 'stock':setScope(item.site);go('materials','Stock','',item.query);break
   case 'balance':setScope(item.site||'all');go('finance','Outstanding','',item.query);break
  }
 })
 const unread=inbox.unread.length
 function saved(id:string,site:string,kind:Operation,date:string){
   saving.current=false;dirty.current=false
   // The date, contractor and site cannot change on an attendance correction.
   // Keep the review list mounted so filters and scroll position survive the save.
   if(kind==='attendance'&&panel?.kind==='form'&&panel.draft.entry?.id===id){
    dismiss();toast('Attendance updated');return
   }
   if(kind==='newSite'||kind==='vendor'||!site)setScope('all')
   else if(scope!=='all')setScope(site)
   if(kind==='receipt'&&panel?.kind==='form'&&panel.draft.order){
    inspect(panel.draft.order);toast('Delivery saved');return
   }
   go(actions[kind].page,groups[kind],kind==='attendance'||kind==='salary'?date:'')
   toast((kind==='newSite'?'Site':kind==='vendor'?'Vendor':entryTitles[kind])+' saved')
 }
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!panel){e.preventDefault();show({kind:'search'})}}
  const leave=(e:BeforeUnloadEvent)=>{if(dirty.current){e.preventDefault();e.returnValue=true}}
  window.addEventListener('beforeunload',leave);window.addEventListener('keydown',key)
  if(panel){

   const t=window.setTimeout(()=>{
    const el=document.querySelector('dialog .cb-scroll');el?.scrollTo(0,0)
    if(panel.kind==='search')el?.querySelector('input')?.focus()
   },85)
   return ()=>{window.clearTimeout(t);window.removeEventListener('beforeunload',leave);window.removeEventListener('keydown',key)}
  }
  return ()=>{window.removeEventListener('beforeunload',leave);window.removeEventListener('keydown',key)}
 },[panel])
 const title=!panel?'':panel.kind==='edit'?viewer?'Site details':'Edit site':panel.kind==='detail'?entryTitles[panel.entryKind]:panel.kind==='form'?formTitle(panel.draft):sheets[panel.kind]
 const detail=panel?.kind==='detail'?d.entries.find(e=>e.id===panel.id):undefined
 const handlers={d,dirty:(v:boolean)=>dirty.current=v,saving:(v:boolean)=>saving.current=v,refresh,launch,close}
 const shareSite=(id:string)=>show({kind:'location',id})
 const sharing=panel?.kind==='location'?d.sites.find(s=>s.id===panel.id):undefined
 const view={d,scope,launch,go,filter,edit,shareSite}
 const register={...view,tab,inspect,menuHost,...page}
 let content:ReactNode
 if(tab==='overview')content=<Dashboard {...view} summary={summary} inbox={inbox} openInbox={openInbox} inspect={inspect} quick={quick}/>
 else if(tab==='sites')content=<Sites {...view}/>
 else if(tab==='vendors')content=<Vendors {...view} initialQuery={page.initialGroup}/>
 else if(tab==='attendance')content=<Attendance {...register}/>
 else if(tab==='materials')content=<Materials {...register}/>
 else if(tab==='finance'&&admin)content=<Accounts {...register}/>
 else if(tab==='activity'||tab==='equipment'&&admin)content=<Log {...register}/>
 else if(tab==='devices')content=<Devices d={d} refresh={refresh} toast={toast}/>
 else content=<Account d={d} refresh={refresh} toast={toast} logout={logout} devices={()=>go('devices')} help={()=>show({kind:'help'})}/>
 const nav=(t:Tab)=>({label:titles[t],icon:icons[t],run:()=>go(t),on:t===tab})
 const theme={label:dark?'Light theme':'Dark theme',icon:dark?Sun:Moon,run:toggle,on:false}
 const help={label:'Help',icon:CircleHelp,run:()=>show({kind:'help'}),on:false}
 const menu={label:'More',icon:Menu,run:()=>show({kind:'menu'}),on:false}
 const mobile=[nav('overview'),nav('sites'),viewer?nav('vendors'):{label:'Quick add',icon:Plus,run:quick,on:false},nav('attendance'),menu]
 const btn=(b:ReturnType<typeof nav>|typeof theme,small=false)=><button key={b.label} onClick={b.run} aria-current={b.on?'page':undefined} aria-label={b.label} className={'cb-dock-btn'+(b.icon===Plus?' primary-add':'')}>
  <b.icon size={small?20:18}/>{b.icon===MonitorSmartphone&&count>0&&<i className="pending"/>}<span className={small?'mobile-caption':'cb-tipr'}>{b.icon===Plus?'Add':b.label==='Dashboard'?'Home':b.label}</span></button>
 const query=q.toLowerCase().trim()
 const results=panel?.kind==='search'?[
  ...available(d).map(k=>({title:actions[k].title,note:'Quick add',run:()=>launch({kind:k})})),
  ...[...primary,...allowedTools].map(t=>({title:titles[t],note:'Page',run:()=>go(t)})),
  ...d.sites.map(s=>({title:s.name,note:'Site · '+s.location,run:()=>filter(s.id)})),
  ...d.vendors.map(v=>({title:v.name,note:v.type+' · '+v.phone,run:()=>{setScope('all');go('vendors',v.name)}}))
 ].filter(r=>(r.title+' '+r.note).toLowerCase().includes(query)):[]
 return <>
 <div inert={!!panel} className="workspace relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
  <div className="dock-holder">
   <motion.nav aria-label="Tools" className="mx-dock desktop-tools" initial={{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} transition={{duration:.4,ease:EXPO}}>
    {allowedTools.map(t=>btn(nav(t)))}<hr/>{btn(theme)}{btn(help)}
   </motion.nav>
   <nav aria-label="Mobile navigation" className="mx-dock mobile-tools">{mobile.map(b=>btn(b,true))}</nav>
  </div>
  <header className="workspace-head">
   <button className="w-fit rounded-lg" onClick={()=>filter('all')} aria-label="MontX Nexus dashboard"><Logo dark={dark}/></button>
   <div className="hidden min-w-0 justify-self-center lg:block"><PillTabs<Tab> variant="ink" value={tab} items={primary.map(id=>({id,label:titles[id]}))} onSelect={go} label="Primary"/></div>
   <div className="head-actions">
     <IconButton title="Search workspace (Ctrl K)" onClick={()=>show({kind:'search'})}><Search size={17}/></IconButton>
     {!viewer&&<button className="cb-btn cb-btn-ink quick-pill" aria-label="Quick add" onClick={quick}><Plus size={18} color="#f28c28" strokeWidth={3}/><span>Quick add</span></button>}
     <button className="cb-btn iconround workspace-bell" aria-label={'Notifications · '+unread+' unread'} aria-haspopup="dialog" title="Notifications" onClick={openInbox}>
      <Bell size={18}/>{unread>0&&<span aria-hidden="true">{unread>99?'99+':unread}</span>}
     </button>
    <button className="rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]" aria-label={'My account, '+me.name} onClick={()=>go('account')}><Avatar m={{name:me.name,initials:initialsOf(me.name),hue:206}} size={38}/></button>
   </div>
  </header>
  <main ref={main} className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7">
   <div className="workspace-title">
    <div className="page-heading">
     {tab==='overview'?<h1 className="welcome-heading">
      <button onClick={()=>show({kind:'company'})} aria-haspopup="dialog" title={d.companyName}>
       <span>Welcome, {d.companyName}</span><ChevronDown size={22}/>
      </button>
     </h1>:<RiseTitle key={tab} text={titles[tab]}/>}
     <p className="cb-muted">{tab!=='overview'&&<><button className="company-link" onClick={()=>show({kind:'company'})}>{d.companyName}<ChevronDown size={14}/></button> · </>}{dayLabel(today,true)} · {connected?'Google Sheets':'Sample data'} · {roles[me.role]}</p>
    </div>
    <div className="section-slot" ref={setMenuHost}/>
    <div className="page-controls">
     {canFilter&&<select aria-label="Current site" className="select-small scope-select" value={scope} onChange={e=>{setScope(e.target.value);setPage(p=>({...p,initialGroup:tab==='vendors'?'':p.initialGroup,initialQuery:''}))}}>
      <option value="all">All sites</option>{d.sites.map(s=><option value={s.id} key={s.id}>{s.name}{s.status==='paused'?' · Paused':''}</option>)}</select>}
     <SyncButton show={()=>show({kind:'pending'})}/>
    </div>
   </div>
   <div key={tab+':'+page.revision+((tab==='vendors'||tab==='overview')?':'+scope:'')}>{content}</div>
  </main>
 </div>
 <AnimatePresence>{panel&&<OneFlow key="workspace-panel" statusPanel={panel.kind==='pending'} title={title} close={close} wide={panel.kind==='form'||panel.kind==='edit'||detail?.kind==='request'} anchor={['company','quick','menu','pending','notifications'].includes(panel.kind)}>
  {panel.kind==='location'&&(sharing?<LocationPanel key={sharing.id+'-'+sharing.version} site={sharing}/>:<p>This site is no longer available.</p>)}
  {panel.kind==='notifications'&&<Notifications inbox={inbox} d={d} scope={scope}/>}
  {panel.kind==='pending'&&<PendingPanel d={d} refresh={refresh} toast={toast}/>}
  {panel.kind==='form'&&panel.draft.kind==='request'&&<QuickRequest {...handlers} draft={panel.draft} done={(id,site)=>{
   if(scope!=='all')setScope(site)
   show({kind:'detail',id,entryKind:'request'})
   toast('Request created')
  }}/>}
  {panel.kind==='form'&&panel.draft.kind!=='request'&&<EntryForm close={close} launch={launch} key={panel.draft.entry?.id||panel.draft.kind} d={d} draft={panel.draft} refresh={refresh} dirty={v=>dirty.current=v} saving={v=>saving.current=v} done={saved}/>}
  {panel?.kind==='edit'&&<SiteEditor key={panel.site.id} d={d} site={panel.site} onDirty={v=>dirty.current=v} onSaving={v=>saving.current=v} refresh={refresh} done={s=>{saving.current=false;close();toast(s)}}/>}
  {panel.kind==='detail'&&(!detail?<p>This record is unavailable. Refresh the workspace.</p>:detail.kind==='request'?
   <OrderFlow {...handlers} key={detail.id+':'+detail.version+':'+d.entries.filter(e=>e.link===detail.id).length} order={detail}/>:
   <EntryDetails d={d} e={detail} launch={launch}/>)}
  {panel?.kind==='search'&&<>
   <input type="search" className="cb-input" placeholder="Find sites, vendors or actions" aria-label="Search workspace" value={q} onChange={e=>search(e.target.value)}/>
   <div>{results.map((r,i)=><button className="mx-row w-full text-left cb-row" key={i} onClick={r.run}><span className="grid gap-1 min-w-0 break-words"><b className="text-base">{r.title}</b><span className="cb-muted">{r.note}</span></span><ChevronRight size={16}/></button>)}
   {!results.length&&<p className="cb-faint">No matches found.</p>}</div>
  </>}
  {panel?.kind==='quick'&&<div className="quick-grid">{available(d).map(k=>{const Icon=actions[k].icon;return <button key={k} onClick={()=>launch({kind:k})}><Icon size={22}/>{actions[k].title}</button>})}</div>}
  {panel?.kind==='menu'&&<div className="quick-grid">{[...primary.map(nav),...allowedTools.map(nav),theme,help].map(b=><button key={b.label} onClick={b.run} aria-current={b.on?'page':undefined}><b.icon size={22}/>{b.label}</button>)}</div>}
  {panel?.kind==='company'&&<>
   <div className="cb-well p-5 grid gap-1 rounded-2xl"><Building2 size={22}/><h3 className="text-xl font-bold mt-2">{d.companyName}</h3><p className="cb-muted">{me.name} · {roles[me.role]}</p></div>
   <p className="text-base">{connected?'This workspace is connected to your Google Sheets deployment.':'Sample changes reset when you reload.'} Sign out to change company or role.</p>
   <button className="cb-btn" onClick={()=>go('account')}>Account and password</button>
   <button className="cb-btn cb-btn-ink" onClick={()=>logout()}><LogOut size={16}/>Sign out</button>
  </>}
  {panel?.kind==='help'&&<div className="help-body">
   <h3>Start with a site</h3><p>Admins create a site and assign vendors. Select a site at the top to focus the dashboard and registers on that location.</p>
   <h3>Share a site</h3><p>Open Share location on a site card. Check the map, then copy its link or share the name, address and map with WhatsApp or another available app. Save a Google Maps pin in Edit site for an exact entrance.</p>
   <h3>Review notifications</h3><p>The bell counts unread items for the selected site and company approvals. Open a notification to act on it. Marking it as read keeps it in All until the work is complete.</p>
   <h3>Mark a shift</h3><p>Pick a labour vendor, add Karigar and Majur counts, then save. To correct a shift open its entry in Attendance. Counts can be copied from an earlier day.</p>
   <h3>Follow a delivery</h3><p>Add a request in Materials. Open it to acknowledge, order, dispatch and receive. Add eligible suppliers in the order dialog or in Vendors. Use Stock to record consumption or wastage by site.</p>
   <h3>Check salary</h3><p>Accounts → Salary shows opening balance, earnings, withdrawals and salary payments by month. Record an advance once using Withdrawal / payment.</p><h3>Check balances</h3><p>Admins can open Accounts to check wages, charges and payments. Recording a payment updates the balance and does not transfer funds.</p>
   <h3>Manage access</h3><p>Supervisors work on assigned sites. Viewers can read their sites. Admins approve new browsers in Devices. Create a recovery key in My account.</p>
  </div>}
 </OneFlow>}</AnimatePresence></>
}

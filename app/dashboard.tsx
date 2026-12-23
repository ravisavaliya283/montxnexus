import {MonthReview} from './month-review'
import {useMemo} from 'react'
import {Building2,ChevronRight,MapPin,Share2,ArrowUpRight} from 'lucide-react'
import {KpiTile,MiniBars,MiniRing,Equaliser,Land} from '@/components/ui/corbel-sales-dashboard'
import {CostChart,Spark} from '@/components/ui/montx-charts'
import {money,formatDays,type ViewProps,type Entry,type Operation} from '@/lib/model'
import {actions,available} from '@/lib/field'
import {figures} from '@/lib/figures'
import {Row,Empty} from './registers'
import type {dashboardData} from '@/lib/notifications'
import {NoticeRows,type Inbox} from './notifications'
type Props=ViewProps&{inspect:(e:Entry)=>void;quick:()=>void;summary:ReturnType<typeof dashboardData>;inbox:Inbox;openInbox:()=>void}
export default function Dashboard({d,scope,launch,go,filter,shareSite,inspect,quick,summary,inbox,openInbox}:Props){
 const admin=d.person.role==='admin',viewer=d.person.role==='viewer'
 const {list,sites,today,daily}=summary
 const {period,monthly,first,second,days,last,share,bars,ratesMissing}=useMemo(()=>figures(list,today,admin),[list,today,admin])
 const count=(n:number)=>Math.round(n).toLocaleString('en-IN')
 const month=new Date(today+'T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})
 const primary:Operation[]=['attendance','request','receipt']
 const permitted=available(d)
 const actionsList=primary.filter(k=>permitted.includes(k))
 const toolbar=!viewer&&<div className="dashboard-tools">
  <div className="home-shortcuts cb-noscroll">{actionsList.map(k=>{
   const Icon=actions[k].icon
   return <button key={k} onClick={()=>launch({kind:k})}><Icon size={18}/>{k==='attendance'?'Mark attendance':actions[k].label}</button>
  })}<button className="shortcut-more" onClick={quick} aria-label="More quick actions">More <ChevronRight size={15}/></button></div>
 </div>
 return <div className="view-stack">
  {toolbar}
  {!sites.length&&<Land className="cb-pane starter"><Building2 size={32}/><h2 className="card-title">No sites yet</h2>
    <p className="cb-muted">{admin?'Start with a site, then add your contractor and mark the first shift.':'Ask the administrator to assign you to a site.'}</p>
    {admin&&<button className="cb-btn cb-btn-ink" onClick={()=>launch({kind:'newSite'})}>Create first site</button>}</Land>}
  <section className="field-kpis corbel-figures" aria-label="This month’s key figures">
   <KpiTile i={0} tone="sky" label={admin?'Labour cost':'Shift entries'} value={first.value} format={admin?money:count}
    tip={(admin?'Wages from attendance':'Attendance records')+' in '+month+'. Bars show the last three months.'}
    delta={first.delta} more="View attendance" onMore={()=>go('attendance','Month',period)}>
    <MiniBars values={first.values.slice(-3)} delay={.45}/>
   </KpiTile>
   <KpiTile i={1} tone="mint" label={admin?'Material cost':'Deliveries'} value={second.value} format={admin?money:count}
    tip={(admin?'Recorded purchase amounts':'Deliveries received')+' in '+month+'. The line shows eight months.'+(ratesMissing?' Some purchase rates are missing this month or last month.':'')}
    delta={second.delta} comparisonNote={ratesMissing?'Rates pending':undefined} more="View materials" onMore={()=>go('materials','Deliveries',period)}>
    <Spark scope={scope} r={second.values} delay={.45}/>
   </KpiTile>
   <KpiTile i={2} tone="lemon" label="Paid days" value={days.value} format={formatDays}
    tip={'Karigar and Majur paid days in '+month+'. The ring compares this month with the highest total in the last 12 months.'}
    delta={days.delta} more="View paid days" onMore={()=>go('attendance','Month',period)}>
    <MiniRing share={share} delay={.45}/>
   </KpiTile>
   <KpiTile i={3} tone="coral" label={admin?'Machine hours':'Requests'} value={last.value} format={admin?formatDays:count}
    tip={(admin?'Hourly machinery use, excluding daily tractor entries':'Material requests raised')+' in '+month+'. Bars show ten months.'}
    delta={last.delta} more={admin?'View machinery':'View requests'} onMore={()=>admin?go('equipment','Month',period):go('materials','Requests',period)}>
    <Equaliser values={bars} delay={.45}/>
   </KpiTile>
  </section>
  {!!sites.length&&<div className="overview-grid">
   <Land className="cb-ocean data-card location-card" label="Site locations">
    <header className="row-top"><h2>Site locations</h2><MapPin size={19}/></header>
    <div className="location-count"><strong>{summary.active.length}</strong> active {summary.active.length===1?'site':'sites'}{sites.length>summary.active.length&&<span> · {sites.length-summary.active.length} paused</span>}</div>
    <div className="location-list cb-scroll">{sites.map(s=><div key={s.id}>
     <button className="site-route" onClick={()=>scope===s.id?go('sites'):filter(s.id)}>
      <b>{s.name}{s.status==='paused'?' · Paused':''}</b><small>{s.location}</small>
     </button>
     <button className="location-share" title="Share location" aria-label={'Share location for '+s.name} aria-haspopup="dialog" onClick={()=>shareSite(s.id)}><Share2 size={17}/></button>
    </div>)}</div>
    <button className="site-footer" onClick={()=>go('sites')}>View all sites <ArrowUpRight size={16}/></button>
   </Land>
   {admin?<Land i={1} className="cb-pane chart-card-field" label="Project costs"><CostChart monthly={monthly}/></Land>:
   <Land className="cb-pane register-card"><header className="row-top"><h2>Today’s attendance</h2><button className="link" onClick={()=>go('attendance')}>See all</button></header>
   {daily.map(e=><Row key={e.id} e={e} d={d} onOpen={inspect}/>)}{!daily.length&&<Empty>No attendance marked today.</Empty>}</Land>}
  </div>}
  {!!sites.length&&<MonthReview d={d} scope={scope} list={list} today={today} go={go}/>}
  <div className="overview-grid last-grid">
   <Land i={2} className="cb-pane register-card"><header className="row-top"><h2>Needs attention</h2><button className="link" onClick={openInbox}>View all ({inbox.items.length})</button></header>
    <NoticeRows inbox={inbox} items={inbox.items.slice(0,3)}/>
    {!inbox.items.length&&<Empty>No outstanding site tasks.</Empty>}
   </Land>
   <Land i={3} className="cb-pane register-card"><header className="row-top"><h2>Recent entries</h2><button className="link" onClick={()=>go('activity')}>View all</button></header>
    {list.slice(0,4).map(e=><Row key={e.id} d={d} e={e} onOpen={inspect}/>)}{!list.length&&<Empty>Your first saved entry will appear here.</Empty>}</Land>
  </div>
 </div>
}

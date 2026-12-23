import {useMemo,useState} from 'react'
import {ChevronLeft,ChevronRight,Download} from 'lucide-react'
import {Land} from '@/components/ui/corbel-sales-dashboard'
import {dayLabel,csv,siteName} from '@/lib/field'
import {type ViewProps,type Entry,money,formatDays} from '@/lib/model'
import {reviewMonth,monthName,offsetMonth,reviewRows} from '@/lib/month-review'

type Review=ReturnType<typeof reviewMonth>
export function MonthReview({d,scope,list,today,go}:Pick<ViewProps,'d'|'scope'|'go'>&{list:Entry[];today:string}){
 const latest=today.slice(0,7)
 const [period,set]=useState(latest)
 const data=useMemo(()=>reviewMonth(list,period,d.person.role),[list,period,d.person.role])
 const download=()=>csv('Dashboard-'+period,reviewRows(data,scope==='all'?'All sites':siteName(d,scope),d.companyName))
 return <section className="month-review" aria-label="Monthly review">
  <header className="row-top">
   <div className="date-step">
    <button aria-label="Previous review month" disabled={period<='2000-01'} onClick={()=>set(offsetMonth(period,-1))}><ChevronLeft size={17}/></button>
    <strong aria-live="polite">{monthName(period)}</strong>
    <button aria-label="Next review month" disabled={period>=latest} onClick={()=>set(offsetMonth(period,1))}><ChevronRight size={17}/></button>
   </div>
   <button className="cb-btn review-export" aria-label={'Export dashboard CSV for '+monthName(period)} title="Export monthly summary and daily attendance" onClick={download}><Download size={16}/><span>Export CSV</span></button>
  </header>
  <div className={'review-grid'+(data.costs.length?' with-costs':'')}>
   <Calendar key={period} data={data} today={today} open={date=>go('attendance',date.length===7?'Month':'Day',date)}/>
   {!!data.costs.length&&<Costs key={'cost'+period} data={data}/>}
  </div>
 </section>
}
function Calendar({data,today,open}:{data:Review;today:string;open:(date:string)=>void}){
 const {days,period,paid}=data
 const [hot,show]=useState(-1)
 const recorded=days.filter(d=>d.entries).map(d=>d.paid)
 const peak=recorded.length?Math.max(...recorded):0
 const low=recorded.length?Math.min(...recorded):0
 const offset=(new Date(period+'-01T00:00:00Z').getUTCDay()+6)%7
 const detail=(d:Review['days'][number])=>dayLabel(d.date,true)+' · '+(d.entries?formatDays(d.paid)+' paid days':'No entries')
 return <Land className="cb-pane review-card" label="Attendance calendar">
  <header className="row-top"><h2>Attendance</h2><button className="link" onClick={()=>open(period)}>View month ↗</button></header>
  <div className="review-caption">{hot>=0?detail(days[hot]):formatDays(paid)+' paid days · '+recorded.length+(recorded.length===1?' date recorded':' dates recorded')}</div>
  <div className="heat-grid">
   {['Mo','Tu','We','Th','Fr','Sa','Su'].map(name=><span key={name}>{name}</span>)}
   {days.map((day,i)=><button key={day.date} style={i===0?{gridColumnStart:offset+1}:undefined}
     data-level={!day.entries?0:peak===low?4:1+Math.round(3*(day.paid-low)/(peak-low))}
     aria-current={day.date===today?'date':undefined} disabled={day.date>today}
     aria-label={day.date>today?dayLabel(day.date,true):detail(day)}
     onPointerEnter={()=>{if(day.date<=today)show(i)}} onPointerLeave={()=>show(-1)} onFocus={()=>show(i)} onBlur={()=>show(-1)}
     onClick={()=>open(day.date)}>{i+1}</button>)}
  </div>
  <footer className="heat-key">{!recorded.length?'No attendance recorded':peak===low?<><i data-level={4}/>{formatDays(peak)} paid days</>:<>{formatDays(low)}{[1,2,3,4].map(n=><i key={n} data-level={n}/>)}{formatDays(peak)} paid days</>}</footer>
 </Land>
}
function Costs({data}:{data:Review}){
 const {total,costs,pending}=data
 const [selected,pin]=useState(-1),[hot,show]=useState(-1)
 const active=hot<0?selected:hot
 const current=costs[active]
 let cursor=0
 const slices=costs.map(({amount},i)=>{
  const start=cursor
  cursor+=total?amount/total*100:0
  return amount>0?'var(--slice'+i+') '+start+'% '+cursor+'%':''
 }).filter(Boolean)
 const biggest=costs.reduce((a,b)=>a.amount>=b.amount?a:b)
 return <Land className="cb-pane review-card costs-card" label="Cost breakdown">
  <header className="row-top"><h2>Cost breakdown</h2><span className="cb-muted">Recorded costs</span></header>
  <div className="review-caption">{total?biggest.label+' accounts for '+formatDays(biggest.amount/total*100)+'% of costs.':'No costs recorded for this month.'}</div>
  <div className="cost-plot">
   <div className="cost-ring" style={{background:total?'conic-gradient('+slices.join(',')+')':'var(--cb-well)'}} aria-hidden="true">
    <div><small>{current?.label||'Total'}</small><b className="stat-value" key={active}>{money(current?.amount??total)}</b>{current&&total>0&&<small>{formatDays(current.amount/total*100)}%</small>}</div>
   </div>
   <div className="cost-list">{costs.map((c,i)=><button key={c.label} aria-pressed={selected===i} data-active={active===i}
    aria-label={c.label+' '+money(c.amount)+(total?' · '+formatDays(c.amount/total*100)+'%':'')}
    onPointerEnter={e=>{if(e.pointerType==='mouse')show(i)}} onPointerLeave={()=>show(-1)}
    onFocus={()=>show(i)} onBlur={()=>show(-1)} onClick={()=>{pin(selected===i?-1:i);show(-1)}}>
    <i style={{background:'var(--slice'+i+')'}}/>{c.label}<b>{money(c.amount)}</b>
   </button>)}</div>
  </div>
  {pending>0&&<small className="cost-pending">{pending} {pending===1?'receipt needs a rate':'receipts need rates'}. Totals are partial.</small>}
 </Land>
}

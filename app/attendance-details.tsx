import {ChevronRight,MapPin,SquarePen} from 'lucide-react'
import {classicShifts,labourLine} from '@/google/classic.js'
import {dayLabel,siteName,vendorName} from '@/lib/field'
import {type Data,type Entry,type Launch,formatDays,money} from '@/lib/model'

const trades=['Karigar','Majur']
function attendanceLines(e:Entry,admin:boolean){
 return [e.detail.karigar,e.detail.majur].map((group,i)=>{
  const shifts=group??[0,0,0,0,0,0]
  const rate=admin?e.detail.rates?.[i]:undefined
  const line=labourLine(shifts,rate)
  const amount=admin?e.detail.amounts?.[i]??(rate!=null?line.amount:undefined):undefined
  return {name:trades[i],shifts,rate,amount,days:line.days,hours:line.hours}
 })
}
export function AttendanceDetails({d,e,launch}:{d:Data;e:Entry;launch:Launch}){
 const admin=d.person.role==='admin'
 const editable=d.person.role!=='viewer'&&d.sites.some(s=>s.id===e.site&&s.status==='active')
 const lines=attendanceLines(e,admin)
 const hourly=lines.some(l=>l.hours>0)
 return <div className="attendance-summary">
  <div className="attendance-identity">
   <h3>{vendorName(d,e.vendor)}</h3><time dateTime={e.date}>{dayLabel(e.date,true)}</time>
   <p><MapPin size={16} aria-hidden/>{siteName(d,e.site)}</p>
  </div>
  <div className="trade-cards">{lines.map(({name,rate,days,amount})=>
   <section key={name} className="trade-card">
    <h4>{name}</h4>
    <p><strong>{formatDays(days)}</strong> {days===1?'paid day':'paid days'}</p>
    {admin&&<dl>
     <div><dt>Daily rate</dt><dd>{rate!=null?money(rate):'—'}</dd></div>
     <div><dt>Wages</dt><dd>{amount!=null?money(amount):'—'}</dd></div>
    </dl>}
   </section>)}</div>
  {admin&&<div className="wage-total"><span>Total wages</span><strong>{e.amount!=null?money(e.amount):'—'}</strong></div>}
  <details className="attendance-breakdown">
   <summary><span>{e.author?'Recorded by '+e.author:''}</span><b>Details <ChevronRight size={16} aria-hidden/></b></summary>
   <table>
    <thead><tr><th scope="col">Paid days</th>{trades.map(t=><th key={t} scope="col">{t}</th>)}</tr></thead>
    <tbody>
     {classicShifts.filter(s=>lines.some(l=>l.shifts[s.index])).map(s=>
      <tr key={s.index}><th scope="row">{s.label}</th>{lines.map(l=><td key={l.name}>{formatDays(l.shifts[s.index]*s.multiplier)}</td>)}</tr>)}
     {hourly&&<tr><th scope="row">Hourly</th>{lines.map(l=><td key={l.name}>{formatDays(l.hours/9)}</td>)}</tr>}
    </tbody>
   </table>
   {hourly&&<p>9 hours count as 1 paid day. {lines.filter(l=>l.hours).map(l=>l.name+' '+formatDays(l.hours)+' h').join(' · ')}</p>}
   {e.reference&&<p>Reference · {e.reference}</p>}
   {e.note&&<p>{e.note}</p>}
  </details>
  {editable&&<button className="cb-btn cb-btn-ink" type="button" onClick={()=>launch({kind:'attendance',site:e.site,vendor:e.vendor,entry:e})}>
    <SquarePen size={17} aria-hidden/>Edit attendance
  </button>}
 </div>
}

export function AttendanceRow({d,e,onOpen}:{d:Data;e:Entry;onOpen:(e:Entry)=>void}){
 const admin=d.person.role==='admin'
 const lines=attendanceLines(e,admin)
 const date=dayLabel(e.date,true)
 const month=new Date(e.date+'T00:00:00Z').toLocaleDateString('en-IN',{month:'short',timeZone:'UTC'})
 const total=lines[0].days+lines[1].days
 return <div className="attendance-item">
  <button type="button" className="attendance-row cb-row" aria-haspopup="dialog" onClick={()=>onOpen(e)}>
   <time dateTime={e.date} aria-label={date}><strong>{Number(e.date.slice(-2))}</strong><small>{month} ’{e.date.slice(2,4)}</small></time>
   <span className="crew-name"><strong>{vendorName(d,e.vendor)}</strong><small><MapPin size={14} aria-hidden/>{siteName(d,e.site)}</small></span>
   {lines.map(line=><span className="crew-days" key={line.name}><small>{line.name} days</small><strong>{formatDays(line.days)}</strong></span>)}
   <span className="crew-total"><small>{admin?'Total wages':'Total paid days'}</small><strong>{admin?e.amount!=null?money(e.amount):'—':formatDays(total)}</strong></span>
   <ChevronRight className="crew-chevron" size={17} aria-hidden/>
  </button>
 </div>
}

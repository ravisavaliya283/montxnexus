import {type Monthly,type Entry,YEAR} from './model'
import {chargeKinds,crew,roundMoney} from '../google/operations.js'
// Derive the chart from the same entries as the site and account balances.
export function months(entries:Entry[],year=YEAR):Monthly[]{
 const rows:Monthly[]=Array.from({length:24},(_,i)=>({site:'all',period:String(year-1+Math.floor(i/12))+'-'+String(i%12+1).padStart(2,'0'),labour:0,materials:0,equipment:0,other:0,deliveries:0,days:0,hours:0,shifts:[]}))
 const periods=new Map(rows.map(m=>[m.period,m]))
 for(const e of entries){
  if(!chargeKinds.includes(e.kind))continue
  const m=periods.get(e.date.slice(0,7))
  if(!m)continue
  const type=e.kind==='attendance'?'labour':e.kind==='machine'?'equipment':e.kind==='receipt'?'materials':'other'
  if(e.kind==='attendance')m.days+=crew(e.detail.karigar!).days+crew(e.detail.majur!).days
  if(e.kind==='machine'&&e.unit==='Hours')m.hours+=e.quantity
  if(e.kind==='receipt')m.deliveries++
  m[type]=roundMoney(m[type]+(e.amount||0))
 }
 for(const m of rows)m.days=roundMoney(m.days)
 return rows
}

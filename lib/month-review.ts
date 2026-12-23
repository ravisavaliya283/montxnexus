import type {Entry,Role} from './model'
import {months} from './reports'
import {crew,roundMoney} from '../google/operations.js'

export function monthName(period:string){
 return new Date(period+'-01T00:00:00Z').toLocaleDateString('en-IN',{year:'numeric',month:'long',timeZone:'UTC'})
}
export function offsetMonth(period:string,step:number){
 const d=new Date(period+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+step)
 return d.toISOString().slice(0,7)
}
export function reviewMonth(entries:Entry[],period:string,role:Role){
 const [year,month]=period.split('-').map(Number)
 const days=Array.from({length:new Date(Date.UTC(year,month,0)).getUTCDate()},(_,i)=>({
  date:period+'-'+String(i+1).padStart(2,'0'),karigar:0,majur:0,entries:0
 }))
 const rows=entries.filter(e=>e.date.startsWith(period+'-'))
 let pending=0,requests=0
 for(const row of rows){
  if(row.kind==='request')requests++
  if(row.kind==='receipt'&&row.detail.unpriced)pending++
  if(row.kind!=='attendance')continue
  const day=days[Number(row.date.slice(-2))-1]
  day.entries++
  day.karigar+=crew(row.detail.karigar!).days
  day.majur+=crew(row.detail.majur!).days
 }
 const current=months(rows,year)[11+month]
 const costs=role==='admin' ? [
  {label:'Labour',amount:current.labour},
  {label:'Materials',amount:current.materials},
  {label:'Equipment',amount:current.equipment},
  {label:'Other expenses',amount:current.other}
 ] : []
 return {
  period,days:days.map(d=>({...d,paid:roundMoney(d.karigar+d.majur)})),
  paid:current.days,deliveries:current.deliveries,requests,
  costs,total:roundMoney(costs.reduce((n,c)=>n+c.amount,0)),
  hours:role==='admin'?current.hours:0,pending:role==='admin'?pending:0
 }
}
export function reviewRows(review:ReturnType<typeof reviewMonth>,site:string,company:string){
 const {days,period,paid,costs,total,requests,deliveries,hours,pending}=review
 return [
  ['Company',company],['Site',site],['Month',period],
  ['Attendance entries',days.reduce((n,d)=>n+d.entries,0)],['Paid days',paid],
  ['Deliveries',deliveries],['Requests',requests],
  ...(costs.length?[['Machine hours',hours],...costs.map(c=>[c.label+' INR',c.amount]),['Recorded costs INR',total],['Receipts awaiting a rate',pending]]:[]),
  [],['Date','Entries','Karigar days','Majur days','Paid days'],
  ...days.filter(d=>d.entries).map(d=>[d.date,d.entries,roundMoney(d.karigar),roundMoney(d.majur),d.paid])
 ]
}

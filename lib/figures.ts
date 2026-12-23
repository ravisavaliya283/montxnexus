import {months} from './reports'
import type {Entry} from './model'
import {roundMoney} from '../google/operations.js'

export function comparison(value:number,prior:number){
 return prior>0?(value-prior)/prior:null
}

export function figures(entries:Entry[],today:string,admin:boolean){
 const period=today.slice(0,7)
 const monthly=months(entries,Number(today.slice(0,4)))
 const history=monthly.filter(m=>m.period<=period).slice(-12)
 const periods=new Map(history.map((m,i)=>[m.period,i]))
 const attendance=history.map(()=>0),requests=history.map(()=>0),unpriced=history.map(()=>0)
 for(const e of entries){
  const index=periods.get(e.date.slice(0,7))
  if(index===undefined)continue
  if(e.kind==='attendance')attendance[index]++
  if(e.kind==='request')requests[index]++
  if(e.kind==='receipt'&&e.detail.unpriced)unpriced[index]++
 }
 function metric(values:number[]){
  const value=values.at(-1)!,prior=values.at(-2)!
  return {value,prior,delta:comparison(value,prior),values}
 }
 const first=metric(admin?history.map(m=>m.labour):attendance)
 const second=metric(history.map(m=>admin?m.materials:m.deliveries))
 const days=metric(history.map(m=>m.days))
 const last=metric(admin?history.map(m=>roundMoney(m.hours)):requests)
 const bars=last.values.slice(-10)
 const peak=Math.max(...bars)
 const best=Math.max(...days.values)
 return {period,monthly,first,second,days,last,share:best?days.value/best:0,
  bars:bars.map(n=>peak?n/peak:0),ratesMissing:admin&&unpriced.slice(-2).some(Boolean)}
}

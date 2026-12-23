import {openOrder,stockLines,remaining,balances} from '../google/operations.js'
import {money,type Data,type Entry} from './model'
import {scoped,dayLabel,siteName,vendorName} from './field'

export function dashboardData(d:Data,scope:string,today:string){
 const admin=d.person.role==='admin'
 const list=scoped(d,scope),sites=d.sites.filter(s=>scope==='all'||scope===s.id),active=sites.filter(s=>s.status==='active')
 const daily=list.filter(e=>e.date===today&&e.kind==='attendance')
 const orders=list.filter(e=>e.kind==='request'&&openOrder(e,list))
 const bills=admin?balances(list).filter(b=>b.due>0):[]
 const waiting=active.filter(s=>!daily.some(e=>e.site===s.id))
 const devices=admin?d.devices.filter(dev=>dev.state==='pending'):[]
 const missing=admin?list.filter(e=>e.kind==='receipt'&&e.detail.unpriced):[]
 const emptyStock=stockLines(list).filter(s=>s.available<=0)
 return {list,sites,active,today,daily,orders,bills,waiting,devices,missing,emptyStock}
}
export type Notice={
 key:string
 group:'Overdue'|'Today'|'Follow up'
 title:string
 note:string
 site:string
} & ({kind:'attendance'|'device'}|{kind:'request'|'price';entry:Entry}|{kind:'stock'|'balance';query:string})

// Keep just a compact change identifier in the tab, without storing alert text or amounts.
export function stamp(...parts:unknown[]){
 let h=2166136261
 for(const c of JSON.stringify(parts))h=Math.imul(h^c.codePointAt(0)!,16777619)
 return (h>>>0).toString(36)
}
export const sections=['Overdue','Today','Follow up'] as const
export function notices(d:Data,summary:ReturnType<typeof dashboardData>){
 const {list,orders,devices,waiting,emptyStock,bills,missing,today}=summary
 const items:Notice[]=[]
 for(const e of orders){
  const due=e.detail.expected
  const group=due&&due<today?'Overdue':due===today?'Today':'Follow up'
  const left=remaining(e,list)
  items.push({kind:'request',key:stamp('request',e.id,e.version,left,group),entry:e,site:e.site,group,
   title:e.title+' · '+siteName(d,e.site),
   note:(e.detail.stage||'Requested')+' · '+left+' '+e.unit+' left'+(due?' · '+(due<today?'Overdue since ':due===today?'Due today':'Due ')+(due===today?'':dayLabel(due,true)):'')})
 }
 for(const s of waiting)items.push({kind:'attendance',key:stamp('attendance',s.id,today),site:s.id,group:'Today',title:s.name,note:'Attendance missing today'})
 for(const x of devices)items.push({kind:'device',key:stamp('device',x.id,x.created),site:'',group:'Follow up',title:x.name,note:'Device approval requested · '+(x.label||'Company access')})
 for(const s of emptyStock)items.push({kind:'stock',key:stamp('stock',s.site,s.title,s.variant,s.unit,s.inward,s.used,s.waste),site:s.site,query:s.title,group:'Follow up',
  title:[s.title,s.variant,siteName(d,s.site)].filter(Boolean).join(' · '),note:'Out of stock · '+s.available+' '+s.unit+' available'})
 for(const e of missing)items.push({kind:'price',key:stamp('price',e.id,e.version),site:e.site,entry:e,group:'Follow up',
  title:e.title+' · '+siteName(d,e.site),note:'Purchase rate required'+(e.reference?' · '+e.reference:'')})
 for(const b of bills)items.push({kind:'balance',key:stamp('balance',b.site,b.vendor,b.billed,b.paid),site:b.site,query:vendorName(d,b.vendor),group:'Follow up',
  title:vendorName(d,b.vendor)+' · '+siteName(d,b.site),note:money(b.due)+' outstanding'})
 return items.sort((a,b)=>sections.indexOf(a.group)-sections.indexOf(b.group))
}

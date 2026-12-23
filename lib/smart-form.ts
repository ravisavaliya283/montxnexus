import type {Data,Draft,Entry,Operation} from './model'

const clean=(text='')=>text.trim().toLowerCase().replace(/\s+/g,' ')
export function defaultSite(d:Data,draft:Draft){
 if(draft.entry)return draft.entry.site
 if(draft.order)return draft.order.site
 const optional=['expense','income','salary','vendor','newSite'].includes(draft.kind)
 const vendor=d.vendors.find(v=>v.id===draft.vendor)
 const sites=d.sites.filter(s=>(s.status==='active'||['payment','salary'].includes(draft.kind))&&(!vendor||vendor.sites.includes(s.id)))
 if(draft.site&&draft.site!=='all')return sites.find(s=>s.id===draft.site)?.id||''
 return !optional&&sites.length===1?sites[0].id:''
}
export function labourDefault(d:Data,site:string,preferred=''){
 const options=d.vendors.filter(v=>v.type==='Labour'&&v.status==='active'&&v.sites.includes(site))
 if(options.some(v=>v.id===preferred))return preferred
 return options.length===1?options[0].id:''
}
export function duplicateName(rows:{id:string;name:string}[],value:string,id?:string){
 return !!clean(value)&&rows.some(r=>r.id!==id&&clean(r.name)===clean(value))
}
export function referenceIssue(entries:Entry[],kind:Operation,vendor:string,ref:string){
 if(!clean(ref)||!['expense','income','payment','receipt'].includes(kind))return ''
 if(!entries.some(e=>e.kind===kind&&e.vendor===vendor&&clean(e.reference)===clean(ref)))return ''
 return kind==='receipt'?'This supplier challan is already recorded.':'This reference is already recorded. Check the original entry.'
}
export function suggestions(entries:Entry[],kind:Operation,site:string,category:string){
 const titles=new Set<string>(),names=new Set<string>()
 for(const e of entries){
  if(e.site!==site||e.kind!==kind||e.detail.category!==category)continue
  if(e.title&&titles.size<8)titles.add(e.title)
  if(e.detail.payee&&names.size<8)names.add(e.detail.payee)
 }
 return {titles:[...titles],names:[...names]}
}
// Backdated usage must leave enough stock for all subsequent recorded movements.
export function stockLimit(entries:Entry[],site:string,title:string,variant:string,unit:string,date:string){
 const movements=new Map<string,number>([[date,0]])
 for(const e of entries){
  if(e.site!==site||e.unit!==unit||!['receipt','use','waste'].includes(e.kind)||clean(e.title)!==clean(title)||clean(e.detail.stockVariant)!==clean(variant))continue
  movements.set(e.date,(movements.get(e.date)||0)+(e.kind==='receipt'?1:-1)*Math.round(1000*e.quantity))
 }
 let available=0,limit=Infinity
 for(const day of [...movements.keys()].sort()){
  available+=movements.get(day)!
  if(day>=date)limit=Math.min(limit,available)
 }
 return Math.max(0,limit/1000)
}

import {Building2,HardHat,UsersRound,PackagePlus,PackageMinus,ClipboardList,Wallet,ReceiptIndianRupee,Truck,ArrowDownLeft,Trash2} from 'lucide-react'
import type {Data,Draft,Entry,Kind,Operation,Tab} from './model'
import {requestStage,chargeKinds,crew,dayIST,roundMoney} from '../google/operations.js'
export const titles:Record<Tab,string>={overview:'Dashboard',sites:'Sites',attendance:'Attendance',vendors:'Vendors',materials:'Materials',equipment:'JCB & Tractor',finance:'Accounts',activity:'Activity',devices:'Devices',account:'My account'}
export const actions:Record<Operation,{label:string;title:string;icon:typeof HardHat;page:Tab;admin?:boolean}>={
  attendance:{label:'Attendance',title:'Add attendance entry',icon:HardHat,page:'attendance'},
  newSite:{label:'Add site',title:'Add new site',icon:Building2,page:'sites',admin:true},
  vendor:{label:'Add vendor',title:'Register vendor',icon:UsersRound,page:'vendors',admin:true},
  request:{label:'Quick request',title:'Quick request',icon:ClipboardList,page:'materials'},
  receipt:{label:'Receive stock',title:'Receive materials',icon:PackagePlus,page:'materials',admin:true},
  use:{label:'Use stock',title:'Use stock',icon:PackageMinus,page:'materials'},
  waste:{label:'Wastage',title:'Record wastage',icon:Trash2,page:'materials'},
  machine:{label:'JCB & Tractor',title:'JCB & Tractor attendance',icon:Truck,page:'equipment',admin:true},
  expense:{label:'Expense',title:'Add expense',icon:ReceiptIndianRupee,page:'finance',admin:true},
  salary:{label:'Salary',title:'Add withdrawal / payment',icon:Wallet,page:'finance',admin:true},
  payment:{label:'Payment',title:'Record payment',icon:Wallet,page:'finance',admin:true},
  income:{label:'Income',title:'Record income',icon:ArrowDownLeft,page:'finance',admin:true},
}
export const entryTitles:Record<Kind,string>={salary:'Salary transaction',attendance:'Attendance',request:'Request',receipt:'Delivery',use:'Consumption',waste:'Wastage',machine:'Machinery',expense:'Expense',income:'Income',payment:'Payment'}
export const available=(d:Data)=>Object.keys(actions).filter(k=>d.person.role==='admin'||d.person.role==='supervisor'&&!actions[k as Operation].admin) as Operation[]
export function formTitle(draft:Draft){return draft.editVendor?'Edit vendor':draft.kind==='machine'?'Add daily attendance':draft.entry?(draft.kind==='salary'?'Edit withdrawal / payment':draft.kind==='receipt'?'Set purchase rates':'Edit attendance entry'):actions[draft.kind].title}
export const siteName=(d:Data,id:string)=>id===''?'General / Office':d.sites.find(s=>s.id===id)?.name||'—'
export const vendorName=(d:Data,id:string)=>d.vendors.find(v=>v.id===id)?.name||'—'
export const scoped=(d:Data,scope:string)=>d.entries.filter(e=>scope==='all'||scope===e.site)
export function dayLabel(day:string,year=false){
  return new Date(day+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:year?'numeric':undefined})
}
export function moveDate(day:string,step:number){return dayIST(Date.parse(day)+step*86400000)}
export function sum(rows:Entry[],kinds:string[]=chargeKinds){return roundMoney(rows.reduce((n,r)=>n+(kinds.includes(r.kind)?r.amount||0:0),0))}
export function people(e:Entry,trade:'karigar'|'majur'){return crew(e.detail[trade]??[0,0,0,0,0,0]).workers}
export const entryName=(d:Data,e:Entry)=>['attendance','payment'].includes(e.kind)?vendorName(d,e.vendor):e.title
export function csv(name:string,rows:(string|number)[][]){
 const quote=(v:string|number)=>{const s=String(v);return '"'+(typeof v==='string'&&/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}))
 const a=document.createElement('a');a.href=url;a.download='MontX-'+name+'-'+dayIST()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
export function exportEntries(d:Data,rows:Entry[],name:string){
 const admin=d.person.role==='admin'
 const shifts=(a?:number[])=>a?[a[1],a[0],...a.slice(2)].join(' / '):''
 const days=(a?:number[])=>a?Number(crew(a).days.toFixed(6)):''
 csv(name,[['Date','Site','Type','Description','Vendor','Quantity','Unit','Reference','Vehicle','Variant','Stage','Expected delivery','Notes','Karigar workers','Majur workers','Karigar days incl. hourly','Majur days incl. hourly',
 'Karigar (Full / Half / Full & Half / Double / Hourly workers / Hours each)','Majur (Full / Half / Full & Half / Double / Hourly workers / Hours each)',...(admin?['Rate INR','Amount INR','Payment mode','Karigar daily rate INR','Majur daily rate INR']:[])],
 ...rows.map(e=>[e.date,siteName(d,e.site),entryTitles[e.kind],e.title,e.vendor?vendorName(d,e.vendor):'',e.quantity||'',e.unit,e.reference,e.detail.vehicle||'',e.detail.variant||'',e.kind==='request'?requestStage(e,d.entries):'',e.detail.expected||'',e.note,
 e.kind==='attendance'?people(e,'karigar'):'',e.kind==='attendance'?people(e,'majur'):'',days(e.detail.karigar),days(e.detail.majur),shifts(e.detail.karigar),shifts(e.detail.majur),
 ...(admin?[e.rate||'',e.detail.unpriced?'':e.amount??'',e.detail.mode||'',e.detail.rates?.[0]??'',e.detail.rates?.[1]??'']:[])])])
}

import {FilterTabs} from './section-controls'
import {useMemo,useState} from 'react'
import {CircleCheck,ChevronRight,HardHat,MonitorSmartphone,PackageX,ReceiptIndianRupee,Truck,Wallet} from 'lucide-react'
import {notices,sections,stamp,type Notice,type dashboardData} from '@/lib/notifications'
import {siteName} from '@/lib/field'
import {connection} from '@/lib/client'
import type {Data} from '@/lib/model'

const icons={attendance:HardHat,request:Truck,device:MonitorSmartphone,price:ReceiptIndianRupee,stock:PackageX,balance:Wallet}
function readKeys(key:string):Set<string>{
 try{
  const values=JSON.parse(sessionStorage.getItem(key)||'[]')
  if(Array.isArray(values))return new Set(values.filter(x=>typeof x==='string'))
 }catch{}
 return new Set()
}
export function useInbox(d:Data,summary:ReturnType<typeof dashboardData>,run:(item:Notice)=>void){
 const key='mx-notices-'+stamp(connection,d.person.company,d.person.uid,d.person.role)
 const items=useMemo(()=>notices(d,summary),[d,summary])
 const [state,set]=useState(()=>({key,read:readKeys(key)}))
 const read=key===state.key?state.read:readKeys(key)
 const unread=items.filter(x=>!read.has(x.key))
 function mark(rows:Notice[]){
  const next=new Set([...read,...rows.map(x=>x.key)])
  set({key,read:next})
  try{sessionStorage.setItem(key,JSON.stringify([...next].slice(-2000)))}catch{}
 }
 return {items,unread,read,markAll:()=>mark(unread),open:(item:Notice)=>{mark([item]);run(item)}}
}
export type Inbox=ReturnType<typeof useInbox>
export function NoticeRows({inbox,items}:{inbox:Inbox;items:Notice[]}){
 return <>{items.map(item=>{
  const Icon=icons[item.kind],fresh=!inbox.read.has(item.key)
  return <button className="notice-row cb-row" key={item.key} onClick={()=>inbox.open(item)} data-late={item.group==='Overdue'}>
   <span className="tile-icon"><Icon size={18}/></span>
   <span><b>{item.title}</b><small>{item.note}</small></span>
   {fresh&&<span className="notice-dot"><span className="sr-only">Unread</span></span>}
   <ChevronRight size={16}/>
  </button>
 })}</>
}
export function Notifications({inbox,d,scope}:{inbox:Inbox;d:Data;scope:string}){
 const [only,setOnly]=useState(false)
 const list=only?inbox.unread:inbox.items
 return <div className="inbox">
  <div className="notice-tools">
   <FilterTabs label="Show notifications" options={['All','Unread']} value={only?'Unread':'All'}
    select={value=>setOnly(value==='Unread')} counts={{All:inbox.items.length,Unread:inbox.unread.length}}/>
   <button className="link" disabled={!inbox.unread.length} onClick={inbox.markAll}>Mark all as read</button>
  </div>
  <p className="cb-muted" role="status">{scope==='all'?'All sites':siteName(d,scope)}{scope!=='all'&&inbox.items.some(x=>x.kind==='device')?' + company approvals':''} · {inbox.unread.length} unread</p>
  {sections.map(label=>{
   const rows=list.filter(x=>x.group===label)
   return rows.length?<section key={label}><h3>{label}</h3><NoticeRows inbox={inbox} items={rows}/></section>:null
  })}
  {!list.length&&<div className="notice-empty"><CircleCheck size={28}/><b>{only?'No unread notifications':'All caught up'}</b>
   {!!inbox.items.length&&<button className="link" onClick={()=>setOnly(false)}>Show open items</button>}</div>}
 </div>
}

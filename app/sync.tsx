import {useEffect,useState,useSyncExternalStore} from 'react'
import {Check,LoaderCircle,CloudCheck,CloudOff,RefreshCw,Clock3,AlertTriangle,Info,ChevronDown} from 'lucide-react'
import {observeSync,snapshot,discard,retryPending} from '@/lib/sync'
import {saveStatus} from '@/lib/save-status'
import {connected} from '@/lib/client'
import {type Data,type Kind} from '@/lib/model'
import {entryTitles,siteName} from '@/lib/field'
import {time,ErrorLine} from './shell'
import {useDecision} from './one-flow'
const useSync=()=>useSyncExternalStore(observeSync,snapshot)
export function useRecovery(refresh:()=>Promise<void>){
 const {list,offline}=useSync()
 useEffect(()=>{
  if(offline||!list.some(j=>!j.issue))return
  let stopped=false,tries=0,id=0
  async function retry(){
   if(stopped)return
   await retryPending(refresh)
   if(!stopped)id=window.setTimeout(retry,Math.min(60000,3000*2**Math.min(++tries,5)))
  }
  id=window.setTimeout(retry,1400)
  return ()=>{stopped=true;window.clearTimeout(id)}
 },[list,offline,refresh])
}
const icons={busy:LoaderCircle,waiting:Clock3,ok:Check,error:AlertTriangle,sample:Info}
export function SyncButton({show}:{show:()=>void}){
 const s=useSync()
 const {label,tone}=saveStatus(s,connected)
 const Icon=s.offline&&connected?CloudOff:icons[tone]
 return <button type="button" className="cb-btn save-status" data-tone={tone} aria-haspopup="dialog" onClick={show}>
  <Icon size={17} aria-hidden className={tone==='busy'?'animate-spin':''}/>
  <span aria-live="polite">{label}</span><ChevronDown aria-hidden size={14}/>
 </button>
}
export function SyncLine({outside=false,message=''}:{outside?:boolean;message?:string}){
 const s=useSync()
 const status=s.activity||message||(!outside&&(s.list.length||s.problem||s.offline&&connected)?saveStatus(s,connected).label:'')
 if(!status)return null
 return <div role="status" aria-live="polite" className={outside?'sync-island':'sync-line'}>
  {s.activity?<LoaderCircle className="animate-spin" size={15}/>:message?<CloudCheck size={16}/>:s.offline?<CloudOff size={16}/>:<AlertTriangle size={16}/>}
  <span>{status}</span>
 </div>
}
function entryLabel(action:string,kind:unknown){
 if(action==='newSite')return 'New site'
 if(action==='site')return 'Site update'
 if(kind==='vendor')return 'Vendor'
 if(kind==='flow'||kind==='linkDelivery')return 'Order update'
 return typeof kind==='string'&&Object.hasOwn(entryTitles,kind)?entryTitles[kind as Kind]:'Entry'
}
export function PendingPanel({d,refresh,toast}:{d:Data;refresh:()=>Promise<void>;toast:(s:string)=>void}){
 const s=useSync(),ask=useDecision()
 const [busy,setBusy]=useState(false),[result,report]=useState('')
 const {label,description,tone}=saveStatus(s,connected)
 const Icon=icons[tone]
 const disabled=busy||!!s.activity||connected&&s.offline
 async function update(retry:boolean){
  if(disabled)return
  setBusy(true);report('')
  try{
   if(retry)await retryPending(refresh,true)
   else await refresh()
   const after=snapshot()
   if(!after.problem&&!after.list.length&&!after.offline){
    report('Up to date')
    toast('Workspace updated')
   }
  }catch{report('Could not update. Please try again.')}
  finally{setBusy(false)}
 }
 return <div className="save-panel">
  <div className="save-heading" data-tone={tone}>
   <Icon size={21} aria-hidden className={tone==='busy'?'animate-spin':''}/>
   <div><h3>{label}</h3><p>{description}</p></div>
  </div>
  <div className="save-time"><b>{d.companyName}</b>
   {s.last>0&&<span>Last updated {time(s.last/1000)}</span>}
  </div>
  {s.problem&&!s.list.length&&<ErrorLine error={s.problem}/>}
  {!!s.list.length&&<>
   <h4>Pending entries ({s.list.length})</h4>
   {s.list.map(({payload:p,action,added,issue})=><div key={p.op} className="field-notice">
    <b>{entryLabel(action,p.kind)}{p.site||action==='site'?' · '+siteName(d,p.site||p.id||''):''}</b>
    <p>{[p.title||p.name||p.stage,time(added/1000)].filter(Boolean).join(' · ')}</p>
    {issue&&<p role="alert">{issue}</p>}
    <button className="link" disabled={busy||!!s.activity} onClick={()=>ask({prompt:'Stop retrying this entry? Any copy already saved will remain.',apply:()=>discard(p.op)})}>Stop retrying</button>
   </div>)}
   <button type="button" className="cb-btn cb-btn-ink" disabled={disabled} onClick={()=>update(true)}>Retry pending saves</button>
  </>}
  <button type="button" className={'cb-btn'+(s.list.length?'':' cb-btn-ink')} onClick={()=>update(false)} disabled={disabled}><RefreshCw size={16}/>Update now</button>
  {result&&!s.problem&&!s.offline&&!s.activity&&!s.list.length&&<p role="status">{result}</p>}
 </div>
}

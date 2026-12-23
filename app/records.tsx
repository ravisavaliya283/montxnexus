import {MapField} from './location'
import {validMaps} from '@/google/classic.js'
import {useState,type FormEvent} from 'react'
import {History as HistoryIcon,ClipboardList} from 'lucide-react'
import {Land} from '@/components/ui/corbel-sales-dashboard'
import {type Data,type Site,type Edit,fields} from '@/lib/model'
import {time,Field,ErrorLine} from './shell'
import {duplicateName} from '@/lib/smart-form'
import {saveOperation} from '@/lib/sync'
import {request,ApiError} from '@/lib/client'

export type Refresh=()=>Promise<void>
type SiteProps={d:Data;edit:(s:Site)=>void;filter:(s:string)=>void}
export function Activity({d,edit,filter,scope}:SiteProps&{scope:string}){
 const site=scope
 const list=d.history.filter(h=>site==='all'||h.site===site)
 return <div className="grid gap-4">
 <Land className="cb-pane divide-y divide-[var(--cb-line)]">
 {list.map(h=>{
 const s=d.sites.find(s=>s.id===h.site)!
 return <div key={h.id} className="p-5 sm:px-7 flex items-start gap-4">
 <span className="cb-well grid rounded-full size-10 place-items-center shrink-0 max-sm:hidden"><HistoryIcon size={18}/></span>
 <div className="min-w-0 flex-1 grid gap-2"><div className="flex items-center justify-between flex-wrap gap-2">
 <b className="text-base break-all">{h.payload.name} · Version {h.version}</b><small className="cb-faint">{time(h.created)}</small></div>
 <p className="cb-muted break-words">Updated by {h.name}</p>
 {(Object.keys(h.payload) as (keyof Edit)[]).map(k=>h.previous[k]!==h.payload[k]&&<p className="break-words" key={k}><span className="font-semibold capitalize">{k} </span>{k==='note'?h.payload.note||'cleared':String(h.previous[k])+(k==='progress'?'%':'')+' to '+h.payload[k]+(k==='progress'?'%':'')}</p>)}
 <div className="flex gap-4"><button className="link" onClick={()=>edit(s)}>Current details</button><button className="link" onClick={()=>filter(h.site)}>Site dashboard</button></div></div></div>})}
 {!list.length&&<div className="py-16 px-5 text-center"><ClipboardList size={28} className="mx-auto mb-3 cb-faint"/><h2 className="text-xl font-semibold mb-1">No changes yet</h2><p className="cb-muted mb-5">Saved site edits will appear here with the author and time.</p><button className="cb-btn" onClick={()=>filter(site)}>Open dashboard</button></div>}
 </Land>{list.length===50&&<small className="cb-muted">Showing the latest 50 changes.</small>}</div>
}
export function SiteEditor({d,site,done,refresh,onDirty,onSaving}:{onSaving:(v:boolean)=>void;d:Data;site:Site;done:(message:string)=>void;refresh:Refresh;onDirty:(v:boolean)=>void}){
 const [base,baseline]=useState(site),[edit,set]=useState(fields(site)),[busy,pending]=useState(false),[error,warn]=useState(''),[newer,compare]=useState<Site>(),[op,renew]=useState(crypto.randomUUID())
 const viewer=d.person.role==='viewer'
 const taken=duplicateName(d.sites,edit.name,base.id)
 const invalidMap=!validMaps(edit.mapUrl.trim())
 const changed=JSON.stringify(fields(base))!==JSON.stringify(edit)
 function patch(v:Partial<Edit>){const next={...edit,...v};set(next);renew(crypto.randomUUID());onDirty(JSON.stringify(fields(base))!==JSON.stringify(next));warn('')}
 async function submit(e:FormEvent){e.preventDefault()
  if(busy||viewer||invalidMap||taken||!changed||newer)return
  if(!edit.name.trim()||!edit.location.trim()){warn('Enter a site name and location.');return}
  onSaving(true);pending(true);warn('')
  try{
   const saved=await saveOperation('site',{id:base.id,edit,version:base.version,op})
   await refresh()
   onDirty(false);done((saved.replayed?'Already saved · ':'Saved · ')+edit.name+' version '+saved.version)
  }catch(e){
    warn((e as Error).message)
    if(e instanceof ApiError&&e.status===409){
      try{compare(await request<Site>('site?id='+encodeURIComponent(base.id)))}catch{warn('Could not load the new version. Retry when connected.')}
    }
  }finally{onSaving(false);pending(false)}
 }
 return <form data-entry="site" className="field-entry classic-entry" onSubmit={submit}>
  <fieldset disabled={viewer||busy} className="grid gap-4 min-w-0">
   <Field label="Site name"><input className="cb-input" required aria-invalid={taken} maxLength={150} value={edit.name} onChange={e=>patch({name:e.target.value})}/>{taken&&<small className="form-issue" role="alert">This site already exists.</small>}</Field>
   <Field label="Location"><input className="cb-input" required maxLength={200} value={edit.location} onChange={e=>patch({location:e.target.value})}/></Field>
   <MapField value={edit.mapUrl} set={mapUrl=>patch({mapUrl})} address={edit.location}/>
    {d.person.role==='admin'&&<Field label="Status"><select className="cb-input" value={edit.status} onChange={e=>patch({status:e.target.value as Site['status']})}><option value="active">Active</option><option value="paused">Paused</option></select></Field>}
   <Field label="Site notes"><textarea maxLength={300} rows={2} className="cb-input h-auto! py-3! resize-y" value={edit.note} onChange={e=>patch({note:e.target.value})} placeholder="Access instructions or location details"/></Field>
  </fieldset>
  {newer&&<div className="cb-well p-4 rounded-2xl grid gap-3 break-words">
    <b>Latest version {newer.version}</b><p>{newer.name} · {newer.location}</p><p>{newer.note}</p>
    <button type="button" className="cb-btn" onClick={()=>{baseline(newer);set(fields(newer));onDirty(false);compare(undefined);warn('');renew(crypto.randomUUID())}}>Load latest</button>
    <button type="button" className="cb-btn" onClick={()=>{const merged=fields(newer);for(const k of Object.keys(edit) as (keyof Edit)[]){if(edit[k]!==base[k])Object.assign(merged,{[k]:edit[k]})}baseline(newer);set(merged);onDirty(true);compare(undefined);warn('');renew(crypto.randomUUID())}}>Keep my changes for review</button>
  </div>}
  <div className="entry-actions"><ErrorLine error={error}/>
  <p className="text-sm cb-faint">{viewer?'You have read-only access.':'Version '+base.version+' · Changes appear in Activity.'}</p>
  {!viewer&&<button className="cb-btn cb-btn-ink" disabled={!changed||busy||!!newer||invalidMap||taken} aria-busy={busy}>{busy?'Saving…':error&&!newer?'Retry save':'Save changes'}</button>}</div>
 </form>
}

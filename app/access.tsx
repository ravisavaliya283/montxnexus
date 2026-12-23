import {useDecision} from './one-flow'
import {signal} from '@/lib/sync'
import {Storage} from './google'
import {useState,type FormEvent} from 'react'
import {KeyRound,LogOut,MonitorSmartphone,ShieldCheck,Copy} from 'lucide-react'
import {Land,Avatar,initialsOf} from '@/components/ui/corbel-sales-dashboard'
import {type Data,type Device,roles} from '@/lib/model'
import {request,clientVersion} from '@/lib/client'
import {Secret,Field,ErrorLine,time,hint} from './shell'
import type {Refresh} from './records'
type Props={d:Data;refresh:Refresh;toast:(s:string)=>void}
type Personal=Props&{logout:(message?:string)=>Promise<void>;devices:()=>void;help:()=>void}
export function Devices({d,refresh,toast}:Props){
 const [busy,set]=useState(false),[error,warn]=useState('')
 const ask=useDecision()
 async function change(device:Device,action:string,confirmed=false){
   if(busy)return
   if(action!=='approve'&&!confirmed)return ask({prompt:action==='revoke'?'Sign out all sessions on this device?':'Block this device and end its sessions?',apply:()=>change(device,action,true)})
   set(true);warn('')
   try{signal('Updating device…');await request('device',{id:device.id,action});await refresh();toast(action==='approve'?'Device approved':action==='block'?'Device blocked':'Sessions ended')}
   catch(e){warn((e as Error).message)}
   finally{signal('');set(false)}
 }
 return <Land className="cb-pane p-5 sm:p-7">
  <h2 className="text-lg font-bold">{d.person.role==='admin'?'Company devices':'Your devices'}</h2>
  <p className="cb-muted mt-1 mb-4 text-[15px]">The first browser for each account is enrolled automatically. Other browsers need admin approval.</p>
  <ErrorLine error={error}/>
  {d.devices.map(item=>{
    const here=item.id===d.person.device
    return <div key={item.id} className="flex flex-wrap gap-4 items-center border-t border-[var(--cb-line)] py-5">
     <span className="cb-well size-11 rounded-full grid place-items-center"><MonitorSmartphone size={20}/></span>
     <div className="flex-1 min-w-40 grid gap-1"><b className="text-base break-words">{item.name} {here?'· This device':''}</b><span>{item.label} · {item.state==='active'?'Approved':item.state==='blocked'?'Blocked':'Pending approval'}</span><small className="cb-muted">{time(item.created)} · {item.active} active {item.active===1?'session':'sessions'}</small></div>
     {!here&&<div className="flex flex-wrap gap-2">{item.state!=='active'&&d.person.role==='admin'&&<button disabled={busy} className="cb-btn cb-btn-ink" onClick={()=>change(item,'approve')}>{item.state==='blocked'?'Restore access':'Approve'}</button>}
     {item.active>0&&<button disabled={busy} className="cb-btn" onClick={()=>change(item,'revoke')}>End sessions</button>}
     {item.state!=='blocked'&&<button disabled={busy} className="cb-btn" onClick={()=>change(item,'block')}>Block</button>}</div>}
    </div>
  })}
 </Land>
}
export function Account({d,refresh,toast,logout,devices,help}:Personal){
 const p=d.person
 const [name,setName]=useState(p.name),[current,setCurrent]=useState(''),[pass,setPass]=useState(''),[confirmPass,confirm]=useState(''),[error,warn]=useState(''),[errorP,warnP]=useState(''),[busy,set]=useState(false),[code,show]=useState(''),[keyOnly,mode]=useState(false)
 async function save(e:FormEvent){e.preventDefault();if(busy)return;set(true);warnP('')
 try{signal('Saving profile…');await request('profile',{name});await refresh();toast('Profile updated')}catch(e){warnP((e as Error).message)}finally{signal('');set(false)}}
 async function update(e:FormEvent){e.preventDefault();if(busy)return;set(true);warn('')
 try{
  if(!keyOnly&&pass!==confirmPass)throw Error('Passwords do not match.')
  signal(keyOnly?'Creating recovery key…':'Changing password…')
  const r=await request('password',{keyOnly,current,password:pass})
  if(keyOnly){show(r.key);setCurrent('');toast('Recovery key created')}
  else await logout('Password changed. Use your new password to sign in.')
 }catch(e){warn((e as Error).message)}finally{signal('');set(false)}}
 return <div className="grid items-start gap-4 xl:grid-cols-2">
  <div className="grid gap-4"><Land className="cb-pane p-5 sm:p-7 grid gap-5"><div className="flex items-center gap-3">
   <Avatar m={{name:p.name,initials:initialsOf(p.name),hue:206}} size={50}/><div className="min-w-0"><h2 className="text-lg font-bold break-words">{p.name}</h2><span className="cb-muted">{roles[p.role]} · {d.companyName}</span></div>
  </div>
  <form className="grid gap-4" onSubmit={save}><Field label="Display name"><input className="cb-input" maxLength={58} required value={name} onChange={e=>setName(e.target.value)}/></Field><ErrorLine error={errorP}/>
  <button disabled={busy||!name.trim()||name.trim()===p.name} className="cb-btn cb-btn-ink justify-self-start">Save profile</button></form>
  <div className="cb-muted">Signed in as {p.login} · Expires {time(p.expires)}</div></Land>
  {p.role==='admin'&&<Land className="cb-pane p-5 sm:p-7 grid gap-2">
   <h2 className="font-bold text-lg">Software updates</h2>
   <p>Frontend {clientVersion}{d.release?' · Backend '+d.release.backend:' · Sample workspace'}</p>
   {d.release&&<p className="cb-muted">{d.release.paired?d.release.target?'Approved frontend '+d.release.target+' · Checks run every 10 minutes.':'Master Sheet paired · Automatic reload is paused.':'To manage updates across companies, use Pair with master Sheet in the company Sheet menu.'}</p>}
  </Land>}
  <Storage admin={p.role==='admin'} toast={toast}/>
  <Land i={1} className="cb-pane p-5 sm:p-7 flex flex-wrap gap-2"><button onClick={devices} className="cb-btn"><ShieldCheck size={16}/>Devices</button><button className="cb-btn" onClick={help}>Help</button><button className="cb-btn cb-btn-ink" onClick={()=>logout()}><LogOut size={16}/>Sign out</button></Land>
  </div>
  <Land i={2} className="cb-pane p-5 sm:p-7"><div className="flex gap-2 items-center mb-4"><KeyRound size={20}/><h2 className="text-lg font-bold">{keyOnly?'Recovery key':'Change password'}</h2></div>
  <form className="grid gap-4" onSubmit={update}>
  <p className="cb-muted text-[15px]">{keyOnly?'Create a single-use key to reset your password. This replaces any existing recovery key.':'Use a test password only. Changing it signs you out on every device and clears your recovery key.'}</p>
  <input hidden type="text" autoComplete="username" readOnly value={p.login}/>
  <Secret label="Current password" value={current} set={setCurrent} auto="current-password"/>
  {!keyOnly&&<><Secret label="New password" value={pass} set={setPass} hint={hint}/><Secret label="Confirm password" value={confirmPass} set={confirm}/></>}
  {code&&<div className="cb-well grid gap-2 p-4 rounded-xl"><b>Save this key now. It is shown once.</b><code className="break-all">{code}</code>
    <button type="button" className="cb-btn justify-self-start" onClick={()=>navigator.clipboard.writeText(code).then(()=>toast('Key copied')).catch(()=>warn('Select the key and copy it.'))}><Copy size={15}/>Copy key</button></div>}
  <ErrorLine error={error}/>
  <div className="flex flex-wrap gap-2"><button className="cb-btn cb-btn-ink" disabled={busy}>{busy?'Please wait…':keyOnly?'Create key':'Change password'}</button>
  <button className="cb-btn" type="button" onClick={()=>{mode(!keyOnly);show('');warn('');setPass('');setCurrent('');confirm('')}}>{keyOnly?'Password':'Recovery key'}</button></div>
  </form></Land>
 </div>
}

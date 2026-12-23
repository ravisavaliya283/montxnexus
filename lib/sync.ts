import {ApiError,connection,request} from './client'
import type {Data} from './model'
import {mxProtocol} from '../google/engine.js'
type Change={op:string;kind?:string;site?:string;id?:string;[key:string]:unknown}
type Job={action:'site'|'newSite'|'record';payload:Change;added:number;issue:string}
type State={list:Job[];activity:string;problem:string;last:number;offline:boolean}
let state:State={list:[],activity:'',problem:'',last:0,offline:false}
let owner='',scope='',active='',running=false,sites=new Set<string>()
type Event='change'|'queued'
const listeners=new Set<(event:Event)=>void>()
export const observeSync=(fn:(event:Event)=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn)}}
export const snapshot=()=>state
function update(values:Partial<State>,event:Event='change'){
 state={...state,...values}
 for(const fn of listeners)fn(event)
}
export function online(value:boolean){update({offline:!value})}
export function signal(activity:string,problem=''){update({activity,problem})}
export function synced(){update({activity:'',last:Date.now(),problem:''})}
export const temporary=(e:unknown)=>e instanceof ApiError&&(e.code==='busy'||e.code==='network'||e.status>=500&&e.code!=='setup')
const install=connection?.installation
const cacheKey='mx-preview-'+install
function read(key:string){try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}}
function write(key:string,data:unknown){
 try{if(data)sessionStorage.setItem(key,JSON.stringify(data));else sessionStorage.removeItem(key);return true}catch{return false}
}
function identity(d:Data){
 const p=d.person
 return JSON.stringify([mxProtocol,install,p.company,p.uid,p.device,p.role])
}
function permitted(job:Job){
 if(!job||typeof job!=='object')return false
 const {payload:p,action}=job
 return !!p&&typeof p.op==='string'&&['site','newSite','record'].includes(action)&&
 (action==='site'?sites.has(p.id||''):!p.site||sites.has(p.site))
}
export function attach(d:Data|null,cacheIt=true){
 if(!d){
  if(connection)write(cacheKey,null)
  owner='';scope='';sites.clear();update({list:[],activity:'',problem:'',last:0});return
 }
 sites=new Set(d.sites.map(s=>s.id))
 const next=identity(d)
 if(next!==owner){
  owner=next;scope='mx-pending-'+owner
  const stored=connection?read(scope):null
  const valid=Array.isArray(stored)?stored.filter(permitted):[]
  if(Array.isArray(stored)&&valid.length<stored.length)write(scope,valid.length?valid:null)
  update({list:valid})
 }
 const list=state.list.filter(permitted)
 if(list.length!==state.list.length)replace(list)
 if(connection&&cacheIt){
  const cache={when:Date.now(),data:d}
  write(cacheKey,null)
  write(cacheKey,cache)
 }
 if(cacheIt)synced()
 else update({last:read(cacheKey)?.when||0,activity:"Checking for updates…"})
}
// Never render a private snapshot until the server has authenticated this browser,
// confirmed the current role and returned exactly the same site grant.
export async function resume(){
 if(!connection)return null
 const cached=read(cacheKey)
 if(!cached||!cached.data?.person||!Array.isArray(cached.data.sites)||Date.now()-cached.when>300000||cached.data?.protocol!==mxProtocol)return null
 const grant=await request('resume')
 const d:Data=cached.data
 if(!grant||grant.protocol!==mxProtocol||identity(d)!==identity(grant)||grant.person.expires!==d.person.expires||
  JSON.stringify(d.sites.map(s=>s.id).sort())!==JSON.stringify(grant.sites.slice().sort())){
  write(cacheKey,null);return null
 }
 return d
}
function replace(list:Job[],event:Event='change'){
 if(connection&&owner&&!write(scope,list.length?list:null))throw Error('This tab cannot keep a copy of the entry. Check browser storage before trying again.')
 update({list},event)
}
export function discard(op:string){
 const job=state.list.find(j=>j.payload.op===op)
 if(!job||active===op)return
 replace(state.list.filter(j=>j!==job))
 if(!state.list.length&&!state.activity&&(!job.issue||job.issue===state.problem))signal('')
}
export async function saveOperation(action:Job['action'],payload:Change){
 if(!owner||active||running)throw Error('Wait for the current change to finish.')
 const original=owner,job={action,payload,issue:'',added:Date.now()}
 const others=state.list.filter(j=>j.payload.op!==payload.op)
 if(connection){write(cacheKey,null);replace([...others,job])}
 active=payload.op;signal('Saving…')
 try{
  if(connection&&state.offline)throw new ApiError('Offline',0,'network')
  const result=await request(action,payload)
  if(original===owner){discardAfterSave(payload.op);signal('')}
  return result
 }catch(e){
  if(original===owner){
   if(connection&&temporary(e)){
    signal('','Save pending. We’ll retry when connected.')
    update({},'queued')
   }else{discardAfterSave(payload.op);signal('')}
  }
  throw e
 }finally{active=''}
}
function discardAfterSave(op:string){
 if(connection)replace(state.list.filter(j=>j.payload.op!==op))
}
export async function retryPending(refresh:()=>Promise<void>,manual=false){
 if(!owner||active||running||state.activity||state.offline||!connection)return
 const original=owner
 running=true
 let wrote=false,problem=''
 try{
  for(const job of state.list.slice()){
   if(original!==owner||state.offline||!permitted(job)||!state.list.includes(job))break
   if(job.issue&&!manual)continue
   active=job.payload.op;signal('Retrying save…')
   try{
    await request(job.action,job.payload)
    if(original!==owner)return
    discardAfterSave(active);wrote=true
   }catch(e){
    if(original!==owner)return
    if(temporary(e)){problem='Still waiting to save. We’ll try again automatically.';break}
    problem=(e as Error).message
    replace(state.list.map(j=>j===job?{...job,issue:problem}:j))
   }
  }
  if((wrote||manual)&&!state.offline){signal('Updating…');await refresh()}
 }catch(e){problem=temporary(e)?'Could not load the latest records. Check your connection.':(e as Error).message}
 finally{running=false;active='';if(owner===original)signal('',problem)}
}

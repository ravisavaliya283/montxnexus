import {useState,useEffect,useRef,useCallback,lazy,Suspense,type MouseEvent} from 'react'
import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {MotionConfig,useReducedMotion} from 'motion/react'
import {RefreshCw} from 'lucide-react'
import {STYLE} from '@/components/ui/corbel-sales-dashboard'
import type {Data} from '@/lib/model'
import {request,readLocal,writeLocal,bind,ApiError,watchStorage,connected,clearSession} from '@/lib/client'
import {installShell,watchRelease} from '@/lib/releases'
import {Decisions} from './one-flow'
import {SyncLine,useRecovery} from './sync'
import {canAutoUpdate,updateEvery} from '@/lib/save-status'
import {attach,online,resume,temporary,signal,snapshot} from '@/lib/sync'
import {ErrorLine,Logo} from './shell'
import Login from './login'
import './globals.css'
import './montx.css'
import './field.css'
import './classic.css'
import './flow.css'
import './month-review.css'
import './section-controls.css'
const Workspace=lazy(()=>import('./workspace'))
function App(){
 const [data,set]=useState<Data|null>(),[error,warn]=useState(''),[message,notify]=useState(''),[notice,show]=useState('')
 const booting=useRef(false),retry=useRef(0),tries=useRef(0)
 const [dark,theme]=useState(readLocal('theme')==='dark')
 const seq=useRef(0),timer=useRef(0),reduce=useReducedMotion()
 const toast=useCallback((s:string)=>{notify(s);window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>notify(''),3200)},[])
 function lock(msg:string){window.clearTimeout(retry.current);++seq.current;bind(null);attach(null);set(null);show(msg);notify('')}
 const polling=useRef(false)
 const refresh=useCallback(async(background=false)=>{
   const before=snapshot()
   const safe=()=>canAutoUpdate(snapshot(),!document.hidden&&navigator.onLine,
     !!document.querySelector('dialog[open], .workspace form, .workspace textarea:focus, .workspace input:focus'))
   if(background){
     if(!connected||polling.current||booting.current||!safe())return
     polling.current=true
   }
   // Discard a background read if a save, form or newer refresh took priority.
   const n=++seq.current
   const current=()=>n===seq.current&&(!background||(before===snapshot()&&safe()))
   try{
    if(connected&&!background)signal('Updating…')
    const next=await request<Data|null>('workspace')
    if(current()){
     window.clearTimeout(retry.current);bind(next?.person??null);attach(next);set(next);warn('');tries.current=0
    }
   }catch(e){
    if(current())signal('',temporary(e)?'Could not load the latest records. Try again when connected.':(e as Error).message)
    throw e
   }finally{if(background)polling.current=false}
 },[])
 useRecovery(refresh)
 useEffect(()=>{if(data)return watchRelease()},[data?.person.device])
 async function boot(){
  if(booting.current)return
  booting.current=true;window.clearTimeout(retry.current);warn('')
  try{
    const n=seq.current
    const cached=await resume()
    if(n!==seq.current)return
    if(cached){bind(cached.person);attach(cached,false);set(cached)}
    await refresh()
  }catch(e){
   if(e instanceof ApiError&&e.status>0&&e.status<500){clearSession();lock(e.message)}
   else{
    warn((e as Error).message)
    if(temporary(e)&&tries.current<4)retry.current=window.setTimeout(boot,1500*2**tries.current++)
   }
  }finally{booting.current=false}
 }
 useEffect(()=>{
  const status=()=>{
   online(navigator.onLine)
   if(navigator.onLine&&!booting.current){
    if(snapshot().last)refresh(true).catch(()=>{})
    else boot()
   }
  }
  online(navigator.onLine)
  const expire=()=>lock('Your session has ended. Sign in again.')
  const change=watchStorage
  const restore=(e:PageTransitionEvent)=>{if(e.persisted)location.reload()}
  window.addEventListener('online',status);window.addEventListener('offline',status)
  window.addEventListener('storage',change);window.addEventListener('mx-expired',expire);window.addEventListener('pageshow',restore)
  boot()
  return ()=>{window.clearTimeout(retry.current);window.removeEventListener('online',status);window.removeEventListener('offline',status);window.removeEventListener('storage',change);window.removeEventListener('mx-expired',expire);window.removeEventListener('pageshow',restore)}
 },[])
 useEffect(()=>{
   if(!data)return
   const end=window.setTimeout(()=>{clearSession();lock('Your session has expired. Sign in again.')},Math.max(0,data.person.expires*1000-Date.now()))
   const update=()=>{refresh(true).catch(()=>{})}
   const timer=connected?window.setInterval(update,updateEvery):undefined
   document.addEventListener('visibilitychange',update)
   return ()=>{clearInterval(timer);clearTimeout(end);document.removeEventListener('visibilitychange',update)}
 },[data,refresh])
 useEffect(()=>{document.title=data?'MontX Nexus · '+data.person.name:'Sign in · MontX Nexus';document.querySelector('meta[name=theme-color]')?.setAttribute('content',dark?'#0b0b0b':'#efefed')},[data,dark])
 async function logout(msg=''){
   try{
    if(!msg)await request('logout',{})
    writeLocal('session',crypto.randomUUID());lock(msg);window.scrollTo(0,0)
   }catch{toast('Sign-out failed. Reconnect and try again.')}
 }
 function toggle(e:MouseEvent<HTMLButtonElement>){
   const flip=()=>{flushSync(()=>theme(!dark));writeLocal('theme',dark?'light':'dark')}
   if(!document.startViewTransition||reduce){flip();return}
   const r=e.currentTarget.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
   const size=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))
   document.startViewTransition(flip).ready.then(()=>document.documentElement.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+size+'px at '+x+'px '+y+'px)']},{duration:620,easing:'cubic-bezier(.65,0,.35,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{})
 }
 const loading=<div className="mx-auto flex min-h-dvh flex-col gap-4 justify-center items-center p-6"><Logo dark={dark}/>{error?<><ErrorLine error={error}/><button onClick={boot} className="cb-btn cb-btn-ink"><RefreshCw size={16}/>Retry</button>{connected&&<button className="link" onClick={()=>{clearSession();warn('');lock('Check the Google connection to sign in again.')}}>Back to sign in</button>}</>:<span className="cb-muted opening-workspace" role="status">Opening workspace…</span>}</div>
 return <MotionConfig reducedMotion="user"><div className={'cb mx-root relative isolate w-full min-h-dvh min-w-0 overflow-x-clip '+(data?'lg:h-dvh lg:overflow-hidden':'')} data-theme={dark?'dark':'light'} data-palette="mono">
  <style>{STYLE}</style>
  <div aria-hidden="true" className="cb-mesh fixed inset-0 -z-10 overflow-hidden pointer-events-none"><i/><i/><i/></div>
  <Decisions>
  {data===undefined?loading:data?<Suspense fallback={loading}><Workspace key={JSON.stringify([data.person.company,data.person.uid,data.person.role,data.person.role==='admin'?null:data.sites.map(s=>s.id)])} d={data} refresh={refresh} dark={dark} toggle={toggle} toast={toast} logout={logout}/></Suspense>:<Login dark={dark} toggle={toggle} notice={notice} enter={async()=>{await refresh();show('');writeLocal('session',crypto.randomUUID())}}/>}
  </Decisions>
  <SyncLine message={message} outside/>
 </div></MotionConfig>
}
installShell()
createRoot(document.getElementById('root')!).render(<App/>)

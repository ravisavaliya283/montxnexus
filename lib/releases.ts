import {clientVersion,connected,request} from './client'
import {mxProtocol} from '../google/engine.js'
import {snapshot} from './sync'
export function approved(target:string,release:{version?:string;protocol?:string},current=clientVersion){
 const version=/^\d{1,4}\.\d{1,4}\.\d{1,4}$/
 if(!version.test(target)||release?.protocol!==mxProtocol||release.version!==target)return false
 const from=current.split('.').map(Number),to=target.split('.').map(Number)
 for(let i=0;i<3;i++)if(to[i]!==from[i])return to[i]>from[i]
 return false
}
export function installShell(){
 if('serviceWorker' in navigator&&import.meta.env.PROD&&window.top===window){
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{})
 }
}
// Never interrupt a form, active save or unresolved operation. Only same-origin builds
// already published by the site owner can be opened. The master can supply no URL or code.
export function watchRelease(){
 if(!connected||!import.meta.env.PROD)return
 let stopped=false,checking=false
 const safe=()=>!stopped&&!document.hidden&&navigator.onLine&&!document.querySelector('dialog[open], .workspace form, .workspace input:focus, .workspace textarea:focus')&&
  !snapshot().activity&&!snapshot().list.length&&!snapshot().problem
 async function check(){
  if(checking||!safe())return
  checking=true
  try{
   const response=await fetch('/release.json',{cache:'no-store',redirect:'error'})
   if(!response.ok)return
   const release=await response.json()
   if(!approved(release.version,release)||!safe())return
   const status=await request('release')
   if(approved(status.target,release)&&safe())location.reload()
  }catch{/* Keep the current version on any failed check. */}
  finally{checking=false}
 }
 const timer=window.setInterval(check,600000)
 const initial=window.setTimeout(check,12000)
 return ()=>{stopped=true;window.clearInterval(timer);window.clearTimeout(initial)}
}

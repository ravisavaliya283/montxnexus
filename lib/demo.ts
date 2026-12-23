import {seedOperations} from './sample'
// A throwaway review fixture. No requests, persistent storage or live Google credentials.
import {mxSeed,mxServe} from '../google/engine.js'
import {samplePassword} from './model'
import {proof} from './transport'
export const previewId='memory'
export async function previewAccount(login:string){
  const tables:Record<string,any[]>=mxSeed()
  const random=()=>crypto.randomUUID()
  const store={
    installation:previewId,hash:(s:string)=>s,id:random,
    secret:()=>(random()+random()).replaceAll('-',''),get now(){return Math.floor(Date.now()/1000)},
    rows:(t:string)=>tables[t],append:(t:string,r:any)=>tables[t].push(r),appendMany:(t:string,rs:any[])=>tables[t].push(...rs),
    update:(_t:string,r:any,v:any)=>Object.assign(r,v),
    backup:()=>{throw Error('Connect your Google workspace to use Drive backups.')}
  }
  seedOperations(store)
  const pending=new Map<string,Promise<void>>()
  async function seedLogin(id:string){
    const user=tables.Users.find(u=>u.uid===id)
    if(user&&!user.verifier)user.verifier='password/'+id+'/'+await proof(previewId,id,samplePassword)
  }
  async function setup(id:string){
    if(!pending.has(id))pending.set(id,seedLogin(id))
    await pending.get(id)
  }
  await setup(login)
  return async (request:any)=>{
    if(request.action==='login')await setup(request.payload.login.trim().toLowerCase())
    return structuredClone(mxServe(store,request))
  }
}

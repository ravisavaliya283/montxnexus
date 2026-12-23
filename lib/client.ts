import {mxProtocol} from '../google/engine.js'
import type {Person} from './model'
import {ApiError,checkGoogle,exchange,proof,unwrap,validEndpoint,validInstall,validPassword,type Connection} from './transport'
import {previewAccount,previewId} from './demo'
export {ApiError}
export const clientVersion='1.0.0'
const prefix='mx-field-v2-'
export function readLocal(key:string){
  try{return localStorage.getItem(prefix+key)||''}catch{return ''}
}
export function writeLocal(key:string,value:string){
  try{if(value)localStorage.setItem(prefix+key,value);else localStorage.removeItem(prefix+key);return true}catch{return false}
}
function loadConnection():Connection|null{
  const saved=readLocal('connection')
  if(!saved)return null
  try{
    const c=JSON.parse(saved)
    if(validEndpoint(c.endpoint)&&validInstall(c.installation))return c
  }catch{}
  return null
}
export const connection=loadConnection()
export const connected=!!connection
const installation=connection?.installation??previewId
const sessionKey='token-'+installation
function loadToken(){
  if(!connection)return ''
  try{return sessionStorage.getItem(prefix+sessionKey)||readLocal(sessionKey)}catch{return ''}
}
let token=loadToken()
let bound:Person|null=null
let demo:ReturnType<typeof previewAccount>|undefined
function persist(value:string,remember:boolean){
  token=value
  if(!connected)return
  try{
    sessionStorage.removeItem(prefix+sessionKey)
    localStorage.removeItem(prefix+sessionKey)
    if(value)(remember?localStorage:sessionStorage).setItem(prefix+sessionKey,value)
  }catch{/* Continue in memory when storage is full. */}
}
export function bind(p:Person|null){bound=p}
export function clearSession(){bound=null;persist('',false)}
export function resetConnection(){
  clearSession()
  if(!writeLocal('connection',''))throw new ApiError('Allow browser storage to change the connection.')
  location.reload()
}
export async function connectGoogle(url:string){
  const next=await checkGoogle(url)
  clearSession()
  if(!writeLocal('connection',JSON.stringify(next)))throw new ApiError('Allow browser storage to remember this connection.')
  location.reload()
}
export function watchStorage(e:StorageEvent){
  if(e.key===prefix+'connection'||!e.key)location.reload()
  if(connected&&e.key===prefix+'session'&&token){
    token='';bound=null
    try{sessionStorage.removeItem(prefix+sessionKey)}catch{}
    window.dispatchEvent(new CustomEvent('mx-expired'))
  }
}
export async function request<T=any>(path:string,body?:any):Promise<T>{
  if((path==='workspace'||path==='resume')&&!token)return null as T
  let device=readLocal('device')
  if(!device){
    device=crypto.randomUUID()
    if(!writeLocal('device',device))throw new ApiError('Allow browser storage to enrol this device.')
  }
  const action=path.startsWith('site?id=')?'readSite':path
  const payload=action==='readSite'?{id:decodeURIComponent(path.slice(8))}:{...body}
  const login=String(payload.login??bound?.login??'').trim().toLowerCase()
  const original=token
  if(action==='password'||action==='recover'||action==='login'){
    if(action!=='login'&&!payload.keyOnly&&!validPassword(payload.password||''))throw new ApiError('Use 10–128 characters with uppercase, lowercase, a number and a symbol.')
    if(action==='password')payload.current=await proof(installation,login,payload.current)
    if(payload.keyOnly)delete payload.password
    else payload.password=await proof(installation,login,payload.password)
  }
  if(original!==token)throw new ApiError('Your session changed. Sign in again.')
  const envelope={protocol:mxProtocol,client:clientVersion,installation,action,payload,device,token:action==='login'||action==='recover'?'':original}
  let result
  if(connection)result=await exchange(connection.endpoint,envelope)
  else{
    demo??=previewAccount(login)
    result=await (await demo)(envelope)
  }
  if(original!==token)throw new ApiError('Your session changed. Sign in again.')
  if(!result.ok&&(result.code==='session'||result.code==='membership')){
    clearSession()
    window.dispatchEvent(new CustomEvent('mx-expired'))
  }
  const data=unwrap(result)
  if(['workspace','resume'].includes(action)&&data?.protocol!==mxProtocol)throw new ApiError('Update the company Apps Script to the matching release.',409,'revision')
  if(action==='login'){
    if(!/^[a-f0-9]{64}$/.test(data.token))throw new ApiError('The server did not return a valid session.')
    persist(data.token,!!body.remember)
    return {expires:data.expires} as T
  }
  if(action==='logout'||action==='recover'||(action==='password'&&!payload.keyOnly))clearSession()
  return data as T
}
export function signIn(company:string,login:string,password:string,remember:boolean){
  const ua=navigator.userAgent
  const browser=/Edg/.test(ua)?'Edge':/Firefox/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Browser'
  const os=/iPad/.test(ua)?'iPad':/iPhone/.test(ua)?'iPhone':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac/.test(ua)?'Mac':'Linux'
  return request('login',{company,login,password,remember,label:browser+' · '+os})
}

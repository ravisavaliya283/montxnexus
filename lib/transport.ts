import {mxProtocol} from '../google/engine.js'
export type Connection = {endpoint:string;installation:string}
export class ApiError extends Error{
  constructor(message:string,public status=0,public code=''){super(message)}
}
export function validEndpoint(value:string){
  return /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{12,240}\/exec$/.test(value)
}
export function validInstall(value:string){
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)
}
export async function exchange(endpoint:string,request:Record<string,unknown>){
  if(!validEndpoint(endpoint))throw new ApiError('Paste the Google Apps Script web app URL ending in /exec.')
  let result
  try{
    const response=await fetch(endpoint,{
      method:'POST',mode:'cors',credentials:'omit',redirect:'follow',cache:'no-store',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(request),signal:AbortSignal.timeout(40000)
    })
    if(!response.ok)throw Error()
    result=await response.json()
  }catch{
    throw new ApiError('Could not reach the Google web app. Check the URL, deployment access and connection. No preview data was substituted.',0,'network')
  }
  if(!result||typeof result.ok!=='boolean')throw new ApiError('This URL did not return a MontX response. Check your Apps Script deployment.')
  return result
}
export function unwrap(result:any){
  if(!result.ok)throw new ApiError(result.error||'Request failed.',Number(result.status)||0,String(result.code||''))
  return result.data
}
export async function checkGoogle(endpoint:string):Promise<Connection>{
  endpoint=endpoint.trim()
  const data=unwrap(await exchange(endpoint,{protocol:mxProtocol,action:'ping'}))
  if(data?.protocol!==mxProtocol||!validInstall(data?.installation))
    throw new ApiError('This script does not match this MontX release. Redeploy the included Code.gs for an existing field Sheet or start a fresh installation.')
  return {endpoint,installation:data.installation}
}
export function validPassword(s:string){
  return s.length>=10&&s.length<=128&&/[A-Z]/.test(s)&&/[a-z]/.test(s)&&/\d/.test(s)&&/[^a-zA-Z0-9\s]/.test(s)
}
export async function proof(installation:string,login:string,password:string){
  if(!crypto.subtle)throw new ApiError('Open MontX over HTTPS or on localhost.')
  const encoder=new TextEncoder()
  // The verifier namespace stays stable when the API revision changes.
  const salt=encoder.encode('montx-sheets-field-v3'+'/'+installation+'/'+login.trim().toLowerCase())
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits'])
  const out=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,256)
  return Array.from(new Uint8Array(out),b=>b.toString(16).padStart(2,'0')).join('')
}

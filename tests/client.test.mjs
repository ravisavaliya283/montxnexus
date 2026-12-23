import assert from 'node:assert/strict'
import {test} from 'node:test'
import {randomUUID} from 'node:crypto'
import {workspace} from './google-mock.mjs'
import {checkGoogle,validEndpoint,proof,validPassword} from '../lib/transport.ts'
const url='https://script.google.com/macros/s/fixture-deployment-id/exec'
function storage(){
 const values=new Map()
 return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),values}
}
function mockGlobals(t,values){
 for(const [name,value] of Object.entries(values)){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name)
  Object.defineProperty(globalThis,name,{configurable:true,value,writable:true})
  t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name]})
 }
}
test('accepts only Google deployment URLs, rejects wrong endpoints and invalid responses',async t=>{
 assert.equal(validEndpoint(url),true)
 for(const endpoint of [url+'?k=v',url+'/dev',url.replace('https','http'),url.replace('script.google.com','script.google.com.invalid'),url.replace('/exec','/dev'),'https://docs.google.com/spreadsheets/d/123/edit']){
  assert.equal(validEndpoint(endpoint),false)
  await assert.rejects(checkGoogle(endpoint),/ending in/)
 }
 mockGlobals(t,{fetch:async()=>Response.json({ok:true,data:{protocol:'another-service',installation:randomUUID()}})})
 await assert.rejects(checkGoogle(url),/does not match/)
 globalThis.fetch=async()=>new Response('<html>Authorisation needed</html>')
 await assert.rejects(checkGoogle(url),/Could not reach/)
})
test('browser transport through actual Code.gs handles setup, activation, session, save, backup and outage',async t=>{
 const w=workspace(),codes=w.setup(),local=storage(),session=storage()
 const password='Temporary#Example126'
 const requests=[]
 mockGlobals(t,{
  localStorage:local,sessionStorage:session,
  fetch:async(endpoint,opts)=>{
   assert.equal(endpoint,url)
   assert.equal(opts.method,'POST')
   assert.equal(opts.credentials,'omit')
   assert.equal(opts.redirect,'follow')
   assert.equal(opts.headers['Content-Type'],'text/plain;charset=utf-8')
   assert.ok(!opts.body.includes(password))
   requests.push(JSON.parse(opts.body))
   return Response.json(w.invoke(opts.body))
  }
 })
 const connection=await checkGoogle(url)
 local.setItem('mx-field-v2-connection',JSON.stringify(connection))
 const client=await import('../lib/client.ts?google-test')
 assert.equal(client.connected,true)
 assert.equal(await client.request('workspace'),null)
 assert.equal(requests.length,1)
 assert.equal(validPassword('Bad'),false)
 await assert.rejects(client.request('recover',{login:'admin',password:'Bad',code:codes.admin}),/10–128/)
 await client.request('recover',{login:'admin',password,code:codes.admin})
 await client.signIn('a','admin',password,false)
 const data=await client.request('workspace')
 client.bind(data.person)
 assert.equal(data.sites.length,2)
 assert.equal(session.values.size,1)
 assert.equal(local.values.size,2)
 const {name,location,progress}=data.sites[0]
 const write={id:'vinzol',op:randomUUID(),version:1,edit:{name,location,progress,note:'Saved through the Google adapter'}}
 await client.request('site',write)
 assert.equal((await client.request('site?id=vinzol')).note,write.edit.note)
 assert.equal((await client.request('site',write)).replayed,true)
 await client.request('backup',{})
 assert.equal(w.files.length,1)
 const original=globalThis.fetch
 globalThis.fetch=async()=>{throw Error('unavailable')}
 await assert.rejects(client.request('workspace'),/Could not reach/)
 globalThis.fetch=original
 assert.equal((await client.request('workspace')).history.length,1)
 await client.request('logout',{})
 assert.equal(await client.request('workspace'),null)
 assert.equal(session.values.size,0)
 for(const v of [...local.values.values(),...session.values.values()]){
   assert.ok(!v.includes(password)&&!v.includes('Saved through')&&!v.includes('Vinzol'))
 }
})
test('disconnected trial makes no network calls and stores no records or session on disk',async t=>{
 const local=storage(),session=storage()
 mockGlobals(t,{localStorage:local,sessionStorage:session,fetch:async()=>assert.fail('unexpected network call')})
 const client=await import('../lib/client.ts?memory-test')
 assert.equal(client.connected,false)
 await client.signIn('a','admin','Nexus!Demo26',false)
 assert.equal((await client.request('workspace')).sites[0].name,'Vinzol')
 await client.request('logout',{})
 await client.signIn('a','viewer','Nexus!Demo26',false)
 assert.equal((await client.request('workspace')).person.role,'viewer')
 assert.deepEqual([...local.values.keys()],['mx-field-v2-device'])
 assert.equal(session.values.size,0)
})

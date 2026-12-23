import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {workspace} from './google-mock.mjs'
import {mxProtocol} from '../google/engine.js'

const storage=()=>{
 const map=new Map()
 return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
test('lost responses, interrupted tabs, retry conflicts, session isolation and verified resume',async()=>{
 const w=workspace(),codes=w.setup(),installation=w.installation()
 const endpoint='https://script.google.com/macros/s/montx-test-deployment/exec'
 globalThis.localStorage=storage()
 globalThis.sessionStorage=storage()
 localStorage.setItem('mx-field-v2-connection',JSON.stringify({endpoint,installation}))
 let lose=false,network=true,scopeChange=false
 globalThis.fetch=async(_url,{body})=>{
   if(!network)throw Error('offline')
   const r=w.invoke(body)
   if(lose){lose=false;throw Error('Response lost')}
   if(scopeChange&&JSON.parse(body).action==='resume')r.data.sites=[]
   return Response.json(r)
 }
 const client=await import('../lib/client.ts')
 const sync=await import('../lib/sync.ts')
 const pw='Nexus!Sample123'
 await client.request('recover',{login:'admin',password:pw,code:codes.admin})
 await client.signIn('a','admin',pw,false)
 const refresh=async()=>{const d=await client.request('workspace');client.bind(d.person);sync.attach(d);return d}
 const data=await refresh()
 assert.equal((await sync.resume()).person.uid,'admin')
 scopeChange=true
 assert.equal(await sync.resume(),null)
 scopeChange=false
 const payload={kind:'expense',op:randomUUID(),site:'vinzol',date:'2026-12-21',mode:'Cash',category:'Fuel',amount:520,title:'Diesel'}
 lose=true
 await assert.rejects(sync.saveOperation('record',payload),/Could not reach/)
 assert.equal(sync.snapshot().list.length,1)
 sync.attach({...data,person:{...data.person,uid:'other'}})
 assert.equal(sync.snapshot().list.length,0)
 sync.attach(data)
 assert.equal(sync.snapshot().list.length,1)
 await Promise.all([sync.retryPending(refresh),sync.retryPending(refresh)])
 assert.equal(sync.snapshot().list.length,0)
 assert.equal((await refresh()).entries.length,1)
 // A save made without internet survives a same-tab session reload and replays once.
 sync.online(false)
 const offline={...payload,op:randomUUID(),title:'Second purchase',amount:740}
 await assert.rejects(sync.saveOperation('record',offline),/Offline/)
 assert.equal(sync.snapshot().list.length,1)
 await sync.retryPending(refresh)
 sync.attach(null)
 sync.online(true)
 await refresh()
 assert.equal(sync.snapshot().list[0].payload.op,offline.op)
 await Promise.all([sync.retryPending(refresh),sync.retryPending(refresh)])
 assert.equal(sync.snapshot().list.length,0)
 assert.equal((await refresh()).entries.filter(e=>e.title==='Second purchase').length,1)
 w.state.busy=true
 await assert.rejects(sync.saveOperation('newSite',{op:randomUUID(),name:'Meadow',location:'Surat'}),/busy/)
 w.state.busy=false
 sync.attach(null)
 assert.equal(sync.snapshot().list.length,0)
 await refresh()
 assert.equal(sync.snapshot().list.length,1)
 await sync.retryPending(refresh)
 assert.equal((await refresh()).sites.length,3)
 network=false
 await assert.rejects(sync.saveOperation('newSite',{op:randomUUID(),name:'Meadow',location:'Duplicate'}))
 network=true
 await sync.retryPending(refresh)
 assert.match(sync.snapshot().list[0].issue,/already exists/)
 sync.discard(sync.snapshot().list[0].payload.op)
 assert.equal(sync.snapshot().problem,'')
 assert.equal(sync.snapshot().list.length,0)
 await assert.rejects(sync.saveOperation('record',{...payload,op:randomUUID(),amount:-2}))
 assert.equal(sync.snapshot().list.length,0)
 sync.attach(null)
 assert.equal(await sync.resume(),null)
})
test('automatic reload requires a newer, exact, compatible version',async()=>{
 const {approved}=await import('../lib/releases.ts')
 const build={protocol:mxProtocol,version:'1.2.10'}
 assert.ok(approved('1.2.10',build,'1.2.9'))
 assert.ok(!approved('1.2.10',build,'1.3.0'))
 assert.ok(!approved('1.2.10',build,'1.2.10'))
 assert.ok(!approved('1.2.10',{...build,protocol:'old'},'1.2.9'))
 assert.ok(!approved('1.2.11',build,'1.2.9'))
 assert.ok(!approved('',build,'1.2.9'))
})

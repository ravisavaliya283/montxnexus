import assert from 'node:assert/strict'
import {test} from 'node:test'
import {canAutoUpdate,saveStatus,updateEvery} from '../lib/save-status.ts'

const saved={last:1700000000000,activity:'',list:[],offline:false,problem:''}
const waiting={...saved,list:[{issue:''}]}
const blocked={...saved,list:[{issue:'Changed by someone else'}]}
test('save labels never claim success during a pending save, error or sample session',()=>{
 const status=(state,live=true)=>saveStatus(state,live).label
 assert.equal(status(saved),'All changes saved')
 assert.equal(status(saved,false),'Sample mode')
 assert.equal(status({...saved,last:0}),'Checking…')
 assert.equal(status({...saved,offline:true}),'No internet')
 assert.equal(status({...waiting,offline:true}),'Waiting for internet')
 assert.equal(status({...waiting,activity:'Saving…'}),'Saving…')
 assert.equal(status(waiting),'1 pending save')
 assert.equal(status({...waiting,list:[...waiting.list,...waiting.list]}),'2 pending saves')
 assert.equal(status(blocked),'Review needed')
 assert.equal(status({...saved,problem:'failed'}),'Update failed')
})
test('only idle visible tabs can refresh and failed reads can recover',()=>{
 assert.equal(updateEvery,60000)
 assert.ok(canAutoUpdate(saved,true,false))
 assert.ok(canAutoUpdate({...saved,problem:'network'},true,false))
 assert.ok(!canAutoUpdate(saved,false,false))
 assert.ok(!canAutoUpdate(saved,true,true))
 for(const s of [waiting,{...saved,activity:'Saving…'},{...saved,offline:true}])assert.ok(!canAutoUpdate(s,true,false))
})

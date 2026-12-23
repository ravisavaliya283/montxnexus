import test from 'node:test'
import assert from 'node:assert/strict'
import {dashboardData,notices} from '../lib/notifications.ts'
const today='2026-12-22'
const order={id:'o',site:'a',version:1,kind:'request',title:'Cement',unit:'Bags',quantity:10,detail:{expected:'2026-12-21'}}
const receipt={...order,id:'r',kind:'receipt',vendor:'v',amount:500,quantity:4,link:'o',detail:{unpriced:true}}
function fixture(role='admin'){
 return {person:{role},sites:[{id:'a',name:'Petlad',status:'active'},{id:'b',name:'Vinzol',status:'paused'}],
 vendors:[{id:'v',name:'Vendor'}],devices:[{id:'dev',state:'pending',name:'A'}],
 entries:[order,receipt,{...receipt,id:'u',vendor:'',kind:'use',detail:{}}]}
}
const alerts=(d,scope='all',date=today)=>notices(d,dashboardData(d,scope,date))
test('six alert types, overdue first, with distinct identities and filtered scope',()=>{
 const d=fixture()
 const rows=alerts(d)
 assert.deepEqual(rows.map(r=>r.kind),['request','attendance','device','stock','price','balance'])
 assert.equal(new Set(rows.map(r=>r.key)).size,6)
 assert.match(rows[0].note,/6 Bags left/)
 assert.equal(rows[0].group,'Overdue')
 assert.deepEqual(alerts(d,'b').map(r=>r.kind),['device'])
 assert.deepEqual(alerts(d,'a'),rows)
})
test('viewers and supervisors only get site operations',()=>{
 for(const role of ['viewer','supervisor']){
  const d=fixture(role)
  assert.deepEqual(alerts(d).map(r=>r.kind),['request','attendance','stock'])
  assert.deepEqual(alerts(d,'b'),[])
 }
})
test('new due state, partial delivery and new day renew read indicators',()=>{
 const d=fixture()
 d.entries=[order]
 const keys=date=>alerts(d,'all',date).map(x=>x.key)
 const before=keys('2026-12-21')
 const late=keys(today)
 assert.notEqual(before[0],late[0])
 assert.notEqual(before[1],late[1])
 d.entries.push(receipt)
 assert.notEqual(keys(today)[0],late[0])
 assert.equal(keys(today)[1],late[1])
})
test('resolved items clear automatically',()=>{
 const d=fixture()
 d.devices[0].state='active'
 d.entries=[order,{...receipt,detail:{},quantity:10},{kind:'payment',vendor:'v',site:'a',amount:500},{kind:'attendance',date:today,site:'a'}]
 assert.deepEqual(alerts(d),[])
})

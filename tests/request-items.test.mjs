import test from 'node:test'
import assert from 'node:assert/strict'
import {categories,units} from '../google/operations.js'
import {requestItems,requestRules,itemVariants,itemUnit} from '../lib/request-items.ts'
test('all nine categories have eight distinct presets with valid units',()=>{
 assert.equal(categories.length,9)
 for(const c of categories){
  const rows=requestItems({entries:[]},'a',c)
  assert.equal(new Set(rows.map(r=>r.title)).size,8)
  for(const r of rows)assert.ok(units.includes(r.unit)&&requestRules(c,r.title,r.unit,'1').valid)
 }
})
test('recent requests are deduplicated within their site and category',()=>{
 const r={kind:'request',site:'a',title:'Spade',detail:{category:'Tools'},unit:'Set'}
 const entries=[r,{...r,title:'spade '},{...r,title:'Hammer'},{...r,title:'Tape',site:'b'},{...r,title:'Cancelled',detail:{category:'Tools',stage:'Cancelled'}}]
 const rows=requestItems({entries},'a','Tools')
 assert.equal(rows.length,9)
 assert.deepEqual(rows.at(-1),{title:'Spade',unit:'Set'})
 assert.equal(requestItems({entries},'a','Other').length,8)
})
test('variants match effective site supplier items and unit',()=>{
 const line={material:'Valve',variant:'Brass',unit:'Nos.',since:'2026-12-01'}
 const v={sites:['a'],type:'Supplier',status:'active',catalog:[line,{...line,variant:'Chrome',since:'2027-01-01'}]}
 const d={vendors:[v,{...v,status:'inactive',catalog:[{...line,variant:'Steel'}]}]}
 assert.deepEqual(itemVariants(d,'a',' valve ','2026-12-22','Nos.'),['Brass'])
 assert.deepEqual(itemVariants(d,'b','Valve','2026-12-22','Nos.'),[])
 assert.deepEqual(itemVariants(d,'a','Valve','2026-12-22','Set'),[])
})
test('whole units, cement, loads and decimal quantities follow request rules',()=>{
 const valid=(t,u,q)=>requestRules('Materials',t,u,q).valid
 assert.equal(itemUnit(' Cement '),'Bags')
 assert.ok(!valid('cement','Ton','1')&&!valid('Cement','Bags','1.5'))
 assert.ok(requestRules('Materials','Sand','Ton','2').load)
 assert.ok(!valid('Sand','Ton','2.3'))
 assert.ok(valid('Steel','Ton','0.625'))
 for(const q of ['','0','-1','NaN','100000001','0.0001'])assert.ok(!valid('Steel','Ton',q))
 assert.ok(!valid(' ','Nos.','4'))
})

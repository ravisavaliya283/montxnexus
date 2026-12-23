import test from 'node:test'
import assert from 'node:assert/strict'
import {figures} from '../lib/figures.ts'
import {scoped} from '../lib/field.ts'
import {mxSeed} from '../google/engine.js'
import {seedOperations} from '../lib/sample.ts'
const day='2026-01-12'
const shift={kind:'attendance',site:'s',date:day,amount:14550,detail:{karigar:[1,7,0,0,0,0],majur:[2,12,0,0,0,0]}}
const receipt={kind:'receipt',site:'s',date:day,amount:400,detail:{}}
const machine={kind:'machine',site:'s',date:day,unit:'Hours',quantity:5.5,amount:6500,detail:{}}
const entries=[shift,receipt,machine,{...shift,date:'2025-12-05',amount:10000},{...receipt,date:'2025-12-02',amount:500},{...machine,unit:'Tractors',quantity:4},{...shift,site:'another'}]
test('monthly card calculations cross years, use selected sites, and exclude tractors from hours',()=>{
 const r=figures(scoped({entries},'s'),day,true)
 assert.equal(r.first.value,14550)
 assert.equal(r.first.delta,.455)
 assert.equal(r.second.value,400)
 assert.equal(r.second.delta,-.2)
 assert.deepEqual(r.second.values.slice(-2),[500,400])
 assert.equal(r.days.value,20.5)
 assert.equal(r.days.delta,0)
 assert.equal(r.last.value,5.5)
 assert.equal(r.last.delta,null)
 assert.equal(r.bars.at(-1),1)
 assert.equal(r.share,1)
 assert.equal(figures(entries,day,true).first.value,29100)
})
test('empty history and missing purchase rates do not yield misleading percentages',()=>{
 const r=figures([],day,true)
 assert.equal(r.share,0)
 assert.ok(r.bars.every(x=>x===0))
 assert.equal(r.second.delta,null)
 assert.equal(figures([...entries,{...receipt,detail:{unpriced:true}}],day,true).ratesMissing,true)
})
test('operational cards use attendance, deliveries, paid days and request counts',()=>{
 const r=figures([...entries,{kind:'request',date:day}],day,false)
 assert.deepEqual([r.first.value,r.second.value,r.days.value,r.last.value],[2,1,41,1])
})
test('disconnected preview has prior records and usable trends',()=>{
 const tables=mxSeed()
 seedOperations({hash:x=>x,rows:k=>tables[k],id:()=>crypto.randomUUID(),now:Math.floor(new Date('2026-12-22T10:00:00Z').getTime()/1000),append:(k,r)=>tables[k].push(r),appendMany:(k,rs)=>tables[k].push(...rs)})
 const rows=tables.Register.filter(r=>r.company==='a').map(e=>({...e,detail:JSON.parse(e.detail)}))
 const r=figures(rows,'2026-12-22',true)
 assert.ok([r.first,r.second,r.days,r.last].every(m=>m.prior>0&&m.value>0))
})

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import Dashboard from '../app/dashboard.tsx'
import {dashboardData} from '../lib/notifications.ts'

test('dashboard renders four Corbel cards and appropriate actions for each role',()=>{
 for(const role of ['admin','supervisor','viewer']){
  const d={person:{role},entries:[],sites:[],vendors:[],devices:[]}
  const summary=dashboardData(d,'all',day)
  const markup=renderToStaticMarkup(createElement(Dashboard,{d,summary,scope:'all',inbox:{items:[]}}))
  assert.equal((markup.match(/<article/g)||[]).length,4)
  assert.doesNotMatch(markup,/NaN|Infinity/)
  for(const action of ['View attendance','View materials','View paid days',role==='admin'?'View machinery':'View requests'])assert.ok(markup.includes(action))
  if(role==='admin')assert.ok(markup.includes('Labour cost')&&markup.includes('Material cost'))
  else assert.doesNotMatch(markup,/Labour cost|Material cost|Machine hours|₹/)
 }
})

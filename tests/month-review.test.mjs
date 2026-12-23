import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewMonth,reviewRows,offsetMonth} from '../lib/month-review.ts'
const period='2024-02'
const row={date:'2024-02-29',kind:'attendance',detail:{karigar:[1,7,0,0,0,0],majur:[2,12,0,0,0,0]},amount:14550}
const entries=[row,{...row,amount:1,date:'2024-03-01'},{...row,kind:'receipt',amount:250},{...row,kind:'expense',amount:5},{...row,kind:'machine',amount:300,unit:'Hours',quantity:2},{...row,kind:'receipt',detail:{unpriced:true},amount:undefined},{...row,kind:'salary',amount:11000}]
test('review counts half shifts on leap day and excludes other months and settlement duplicates',()=>{
 const v=reviewMonth(entries,period,'admin')
 assert.equal(v.days.length,29)
 assert.equal(v.days[28].paid,20.5)
 assert.equal(v.paid,20.5)
 assert.equal(v.total,15105)
 assert.equal(v.pending,1)
 assert.equal(v.hours,2)
 assert.deepEqual(reviewRows(v,'Test','Co').at(-1),['2024-02-29',1,7.5,13,20.5])
})
test('operational roles never export costs or machinery hours',()=>{
 for(const role of ['supervisor','viewer']){
  const v=reviewMonth(entries,period,role)
  assert.equal(v.costs.length,0)
  assert.doesNotMatch(JSON.stringify(reviewRows(v,'Test','Co')),/INR|Machine hours|14550|rates?"/)
 }
})
test('empty reviews, month rollover and multiple contractors',()=>{
 assert.equal(offsetMonth('2026-01',-1),'2025-12')
 assert.equal(reviewMonth([],'2025-02','admin').days.length,28)
 assert.equal(reviewMonth([row,row],period,'admin').days[28].paid,41)
})

import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MonthReview} from '../app/month-review.tsx'
test('the calendar distinguishes similar shift totals and keeps costs out of field views',()=>{
 const list=[...entries,{...row,date:'2024-02-25',detail:{...row.detail,majur:[2,11,0,0,0,0]}}]
 for(const role of ['admin','supervisor','viewer']){
  const html=renderToStaticMarkup(createElement(MonthReview,{d:{person:{role}},list,today:row.date,scope:'all'}))
  assert.match(html,/data-level="1"[^>]+25 Feb/)
  assert.match(html,/data-level="4"[^>]+29 Feb/)
  if(role==='admin')assert.match(html,/Totals are partial/)
  else assert.doesNotMatch(html,/Cost breakdown|₹|receipts need rates/)
 }
})

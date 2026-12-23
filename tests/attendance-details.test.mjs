import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {EntryDetails,Row} from '../app/registers.tsx'
import {OrderFlow} from '../app/procurement.tsx'

const site={id:'k',name:'Khambhat',status:'active',location:'Anand, Gujarat',mapUrl:'https://maps.app.goo.gl/sample'}
const e={id:'1',version:3,site:'k',vendor:'sc',kind:'attendance',title:'Attendance',date:'2026-12-22',author:'Ravi Shah',
 quantity:22,unit:'workers',amount:14550,note:'Gate A',detail:{karigar:[1,7,0,0,0,0],majur:[2,12,0,0,0,0],rates:[900,600],amounts:[6750,7800]}}
const data=(role='admin',status='active')=>({person:{role},sites:[{...site,status}],vendors:[{id:'sc',name:'Shivam Contractors',karigar:1800,majur:1000}],entries:[]})
const render=(component,props)=>renderToStaticMarkup(createElement(component,props))
const summary=(d=data(),record=e)=>render(EntryDetails,{d,e:record}).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')

test('saved rates, trade days, wages and one edit action without duplicate title or counts',()=>{
 const s=summary()
 assert.match(s,/Shivam Contractors 22 Dec 2026 Khambhat/)
 assert.match(s,/Karigar 7.5 paid days Daily rate ₹900 Wages ₹6,750 Majur 13 paid days Daily rate ₹600 Wages ₹7,800 Total wages ₹14,550/)
 assert.match(s,/Recorded by Ravi Shah Details/)
 assert.match(s,/Full Day 7 12 Half Day 0.5 1 Gate A Edit attendance/)
 assert.doesNotMatch(s,/workers?|Version|Attendance|Quantity|₹1,800/)
 assert.equal(s.match(/Edit attendance/g).length,1)
})
test('supervisors and viewers see only paid days even if a record contains admin fields',()=>{
 for(const role of ['viewer','supervisor']){
  const d=data(role)
  const s=summary(d)
  assert.match(s,/Karigar 7.5 paid days Majur 13 paid days/)
  assert.doesNotMatch(s,/₹|[Ww]ages|rate|workers/)
  assert.equal(s.includes('Edit attendance'),role==='supervisor')
  const row=render(Row,{d,e})
  assert.match(row,/20.5 paid days/)
  assert.doesNotMatch(row,/₹|workers/)
 }
 assert.doesNotMatch(summary(data('admin','paused')),/Edit attendance/)
})
test('hourly and extended shifts use unrounded days, inactive trade and recorded total stay visible',()=>{
 const s=summary(data(),{...e,amount:3322.23,detail:{karigar:[0,0,1,1,2,1],majur:[0,0,0,0,0,0],rates:[892.54,0]}})
 assert.match(s,/Karigar 3.72 paid days Daily rate ₹892.54 Wages ₹3,322.23/)
 assert.match(s,/Majur 0 paid days Daily rate ₹0 Wages ₹0/)
 assert.match(s,/Total wages ₹3,322.23/)
 assert.match(s,/Double 2 0 Hourly 0.22 0/)
 assert.match(s,/Karigar 2 h/)
})
test('sharing from dispatch uses the order site without submitting the form',()=>{
 for(const stage of ['Ordered','Dispatched','Requested']){
  const order={...e,kind:'request',title:'Cement',unit:'Bags',detail:{stage,expected:'2026-12-22',category:'Materials'}}
  const html=render(OrderFlow,{d:data(),order})
  if(stage==='Requested'){assert.doesNotMatch(html,/Share location/);continue}
  assert.match(html,/Share location/)
  assert.match(html,/https:\/\/maps.app.goo.gl\/sample/)
  assert.match(html,/<button type="button" class="cb-btn"><svg[^>]*[\s\S]*?Copy link/)
  if(stage==='Ordered')assert.match(html,/Vehicle number \(optional\)/)
 }
})

import {AttendanceRow} from '../app/attendance-details.tsx'
import {Attendance} from '../app/registers.tsx'

test('register keeps the full date and trade columns aligned with the recorded wage',()=>{
 const d={...data(),entries:[e]}
 const html=render(Attendance,{d,scope:'all',initialDate:'2026-12'})
 assert.match(html,/class="attendance-row cb-row" aria-haspopup="dialog"/)
 assert.doesNotMatch(html,/aria-expanded|crew-review/)
 assert.match(html,/dateTime="2026-12-22"/i)
 assert.match(html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),/22 Dec ’26 Shivam Contractors Khambhat Karigar days 7.5 Majur days 13 Total wages ₹14,550 /)
 assert.doesNotMatch(html,/workers/i)
 assert.doesNotMatch(render(Row,{d,e}),/class="attendance-row/)
})
test('review row respects role even when a financial record reaches the component',()=>{
 for(const role of ['supervisor','viewer']){
  const html=render(AttendanceRow,{d:data(role),e})
  assert.match(html,/Total paid days/)
  assert.match(html,/>20.5</)
  assert.doesNotMatch(html,/₹|wages|workers|900|600/i)
 }
})
test('register handles partial days, one absent trade and fractional wages',()=>{
 const html=render(AttendanceRow,{d:data(),e:{...e,amount:200.25,detail:{karigar:[0,0,0,0,1,2],rates:[901.125,0]}}})
 assert.match(html,/0.22/)
 assert.match(html,/₹200.25/)
 assert.match(html,/Majur days<\/small><strong>0</)
})

test('activating the attendance row opens the exact record directly',()=>{
 const opened=[]
 const row=AttendanceRow({d:data(),e,onOpen:record=>opened.push(record)})
 const button=row.props.children
 assert.equal(button.type,'button')
 assert.equal(button.props['aria-haspopup'],'dialog')
 button.props.onClick()
 assert.equal(opened.length,1)
 assert.equal(opened[0],e)
})

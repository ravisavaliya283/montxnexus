import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Accounts,Attendance,Materials} from '../app/registers.tsx'

const d={
 person:{role:'admin'},
 sites:[{id:'k',name:'Khambhat'},{id:'v',name:'Vinzol'}],
 vendors:[
  {id:'sc',type:'Labour',name:'Shivam Contractors',sites:['k']},
  {id:'pc',type:'Labour',name:'Patel Civil Works',sites:['v']},
  {id:'old',type:'Labour',name:'Earlier contractor',sites:['v']},
  {id:'supplier',type:'Supplier',name:'Vinzol supplier',sites:['v']}
 ],
 entries:[['k','sc',900],['k','old',750],['v','pc',600]].map(([site,vendor,amount])=>({
  id:vendor,kind:'attendance',title:'Attendance',site,vendor,date:'2026-11-19',amount,
  quantity:1,unit:'workers',detail:{karigar:[0,1,0,0,0,0],majur:[0,0,0,0,0,0]}
 }))
}
const render=(view,props)=>renderToStaticMarkup(createElement(view,{d,scope:'k',initialDate:'2026-11',...props}))
test('attendance keeps historical contractors selectable within the chosen site only',()=>{
 const html=render(Attendance,{})
 assert.match(html,/<option value="old">Earlier contractor/)
 assert.doesNotMatch(html,/Patel Civil Works|Vinzol supplier/)
 assert.match(html,/November 2026/)
})
test('opening salary for a contractor and month limits earnings to that selection',()=>{
 const html=render(Accounts,{initialGroup:'Salary',initialVendor:'sc'})
 assert.match(html,/Salary statement · 2026-11/)
 assert.match(html,/<option value="sc" selected=""/)
 assert.match(html,/₹900.00/)
 assert.doesNotMatch(html,/₹750.00|₹600.00/)
})
test('an unavailable contractor cannot leave a hidden filter on a different site',()=>{
 const html=render(Accounts,{scope:'v',initialGroup:'Salary',initialVendor:'sc'})
 assert.doesNotMatch(html,/Shivam Contractors|₹900.00/)
 assert.match(html,/₹600.00/)
 assert.match(html,/<option value="" selected="">All vendors/)
})
test('supplier ledger options follow the selected site',()=>{
 assert.doesNotMatch(render(Materials,{initialGroup:'Ledger'}),/Vinzol supplier/)
 assert.match(render(Materials,{scope:'v',initialGroup:'Ledger'}),/Vinzol supplier/)
})

test('Accounts counts only site and vendor balances still due, including from Salary',()=>{
 const paid={...d.entries[0],kind:'salary',id:'pay'}
 const data={...d,entries:[...d.entries,paid]}
 const all=render(Accounts,{d:data,scope:'all'})
 assert.match(all,/aria-label="Accounts sections"/)
 assert.match(all,/Outstanding<span[^>]+>2<\/span>.*? balances due/)
 const salary=render(Accounts,{d:data,initialGroup:'Salary'})
 assert.match(salary,/Outstanding<span[^>]+>1<\/span>.*? balance due/)
 assert.match(salary,/data-tab="Salary" aria-current="page"/)
})
test('Materials badge omits closed requests and respects site, search and month',()=>{
 const order={...d.entries[0],id:'open',title:'Cement',kind:'request',quantity:10,unit:'Bags',detail:{stage:'Requested'}}
 const data={...d,entries:[order,{...order,id:'cancel',detail:{stage:'Cancelled'}},{...order,id:'other',site:'v'},{...order,id:'earlier',date:'2026-10-14'},{...order,id:'done'},{...order,id:'in',kind:'receipt',link:'done'}]}
 const html=render(Materials,{d:data})
 assert.match(html,/Requests<span[^>]+>1<\/span>.*? open/)
 assert.match(html,/data-tab="Ledger"/)
 assert.match(render(Materials,{d:data,scope:'all'}),/Requests<span[^>]+>2<\/span>/)
 assert.doesNotMatch(render(Materials,{d:data,initialQuery:'bricks'}),/Requests<span/)
})
test('field roles cannot open supplier ledger or receive stock via Materials',()=>{
 for(const role of ['viewer','supervisor']){
  const html=render(Materials,{d:{...d,person:{role}},initialGroup:'Ledger'})
  assert.doesNotMatch(html,/Ledger|Supplier ledger|Receive materials|₹/)
  assert.match(html,/data-tab="Requests" aria-current="page"/)
  assert.equal(html.includes('Quick request'),role==='supervisor')
 }
})
test('attendance exposes a compact period group with the chosen month active',()=>{
 const html=render(Attendance,{})
 assert.match(html,/role="group" aria-label="Attendance period"/)
 assert.match(html,/aria-pressed="true"[^>]*>Month</)
 assert.match(html,/aria-label="Attendance month"/)
})

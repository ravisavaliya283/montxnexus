import test from 'node:test'
import assert from 'node:assert/strict'
import {defaultSite,labourDefault,duplicateName,referenceIssue,suggestions,stockLimit} from '../lib/smart-form.ts'

const sites=[{id:'a',status:'active'},{id:'b',status:'active'},{id:'c',status:'paused'}]
const v={id:'v',sites:['a','b'],type:'Labour',status:'active'}
const d={sites,vendors:[v,{...v,id:'w',sites:['b']},{...v,id:'x',status:'inactive'}]}

test('site choices respect explicit scope, edit locks and ambiguous vendor assignments',()=>{
 assert.equal(defaultSite(d,{kind:'attendance',vendor:'v'}),'')
 assert.equal(defaultSite(d,{kind:'attendance',vendor:'w'}),'b')
 assert.equal(defaultSite(d,{kind:'attendance',vendor:'v',site:'a'}),'a')
 assert.equal(defaultSite(d,{kind:'receipt',order:{site:'b'}}),'b')
 assert.equal(defaultSite(d,{kind:'attendance',entry:{site:'c'}}),'c')
 assert.equal(defaultSite(d,{kind:'attendance',site:'c'}),'')
 assert.equal(defaultSite(d,{kind:'payment',site:'c'}),'c')
})
test('sole active site is used only when required',()=>{
 const one={...d,sites:sites.slice(1)}
 for(const kind of ['request','use','attendance','receipt'])assert.equal(defaultSite(one,{kind,site:'all'}),'b')
 for(const kind of ['expense','income','salary','vendor'])assert.equal(defaultSite(one,{kind,site:'all'}),'')
})
test('attendance only preselects an eligible labour vendor',()=>{
 assert.equal(labourDefault(d,'a'),'v')
 assert.equal(labourDefault(d,'b'),'')
 assert.equal(labourDefault(d,'b','w'),'w')
 assert.equal(labourDefault(d,'c'),'')
})
test('duplicate checks ignore spacing and case and allow editing the same record',()=>{
 const rows=[{id:'1',name:'Shivam Traders'}]
 assert.ok(duplicateName(rows,' SHIVAM   traders '))
 assert.ok(!duplicateName(rows,'Shivam Traders','1'))
 const entries=[{kind:'receipt',vendor:'v',reference:'CH 010'}]
 assert.match(referenceIssue(entries,'receipt','v',' ch   010 '),/challan/)
 assert.equal(referenceIssue(entries,'receipt','w','CH 010'),'')
 assert.equal(referenceIssue(entries,'payment','v','CH 010'),'')
})
test('suggestions are distinct and scoped to transaction kind, site and category',()=>{
 const row={site:'a',kind:'expense',title:'Freight',detail:{category:'Transport',payee:'A'}}
 const rows=[row,row,{...row,site:'b',title:'Other site'},{...row,kind:'income',title:'Other type'},{...row,title:'Other category',detail:{category:'Food'}}]
 assert.deepEqual(suggestions(rows,'expense','a','Transport'),{titles:['Freight'],names:['A']})
})
test('backdated usage reserves later withdrawals by site, variant and unit',()=>{
 const row={kind:'receipt',title:'Steel',unit:'Ton',site:'a',date:'2026-12-01',detail:{stockVariant:'TMT'},quantity:2.3}
 const entries=[row,{...row,kind:'waste',date:'2026-12-05',quantity:.1},{...row,kind:'use',date:'2026-12-07',quantity:1.2},{...row,date:'2026-12-08'},{...row,site:'b'},{...row,unit:'Kg'},{...row,detail:{}}]
 const limit=date=>stockLimit(entries,'a','steel','tmt','Ton',date)
 assert.equal(limit('2026-11-30'),0)
 assert.equal(limit('2026-12-01'),1)
 assert.equal(limit('2026-12-08'),3.3)
})

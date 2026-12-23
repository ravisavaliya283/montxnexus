import assert from 'node:assert/strict'
import {randomBytes,randomUUID} from 'node:crypto'
import {test} from 'node:test'
import {workspace} from './google-mock.mjs'
import {mxProtocol,mxColumns} from '../google/engine.js'
import {readFileSync} from 'node:fs'
const secret=()=>randomBytes(32).toString('hex')
function expectOk(r){assert.equal(r.ok,true,JSON.stringify(r.error));return r.data}
function fixture(){
  const w=workspace(),codes=w.setup(),pass={}
  const act=(user,code,password)=>w.call('recover',{login:user,code,password})
  for(const user of Object.keys(codes)){
    pass[user]=secret()
    expectOk(act(user,codes[user],pass[user]))
  }
  function login(user='admin',company='a',browser=w.device,password=pass[user],remember=false){
    return w.call('login',{login:user,company,password,remember,label:'Review'},'',browser)
  }
  const token=(...args)=>expectOk(login(...args)).token
  return {...w,codes,pass,act,login,token}
}
function edit(id='vinzol'){return {id,version:1,op:randomUUID(),edit:{name:'Vinzol',location:'Gujarat',progress:83,note:'Level 8 done.'}}}
test('installer refuses existing data and leaves it untouched',()=>{
  const w=workspace()
  w.sheets[0].values=[['preserve']]
  assert.throws(w.setup,/blank spreadsheet/)
  assert.deepEqual(w.sheets[0].values,[['preserve']])
  assert.equal(w.folders.length,0)
  assert.equal(w.stored.size,0)
  assert.equal(w.state.locked,false)
})
test('script download matches source, expected tabs and one folder created, reruns safe',()=>{
  assert.equal(readFileSync('google/Code.gs','utf8'),readFileSync('public/MontX-Code.gs.txt','utf8'))
  const w=workspace()
  assert.equal(w.call('ping').code,'setup')
  const codes=w.setup()
  assert.deepEqual(w.sheets.map(s=>s.name),Object.keys(mxColumns))
  assert.equal(w.get('Register').values.length,1)
  assert.equal(w.get('Sites').values.length,5)
  assert.equal(new Set(Object.values(codes)).size,3)
  const raw=JSON.stringify(w.sheets)
  for(const code of Object.values(codes))assert.ok(!raw.includes(code))
  assert.deepEqual(Object.keys(JSON.parse(w.stored.get('MONTX_P01'))),['book','folder','installation'])
  w.ctx.setupMontX()
  assert.equal(w.folders.length,1)
  assert.equal(JSON.stringify(w.sheets),raw)
  assert.match(w.alerts[1],/unchanged/)
})
test('ping only returns protocol and installation and fails on Drive loss or a busy sheet',()=>{
  const w=workspace();w.setup()
  assert.deepEqual(w.call('ping').data,{protocol:mxProtocol,installation:w.installation()})
  w.state.busy=true
  assert.equal(w.call('ping').code,'busy')
  w.state.busy=false
  w.state.removed=true
  const failed=w.call('ping')
  assert.equal(failed.code,'google')
  assert.ok(!failed.error.includes('Private detail'))
  assert.equal(w.state.locked,false)
  assert.equal(w.invoke('bad JSON').status,400)
  assert.equal(w.invoke('x'.repeat(12500)).status,400)
})
test('activation is required, one-time only, with temporary throttling of incorrect attempts',()=>{
  const w=workspace(),codes=w.setup(),password=secret()
  const login=()=>w.call('login',{company:'a',login:'admin',password,label:'Browser'})
  assert.equal(login().status,401)
  expectOk(w.call('recover',{login:'admin',password,code:codes.admin}))
  assert.equal(w.call('recover',{login:'admin',password,code:codes.admin}).status,401)
  expectOk(login())
  for(let i=0;i<6;i++)assert.equal(w.call('login',{company:'a',login:'admin',password:secret(),label:'Browser'}).status,401)
  assert.equal(login().status,429)
  w.state.clock+=301000
  expectOk(login())
})
test('company, supervisor assignment, read-only viewer and device boundaries enforced by script',()=>{
  const w=fixture(),admin=w.token(),b=w.token('admin','b'),su=w.token('supervisor'),v=w.token('viewer')
  const get=t=>expectOk(w.call('workspace',{},t))
  assert.equal(w.call('workspace').status,401)
  assert.deepEqual(get(admin).sites.map(s=>s.id),['vinzol','khambhat'])
  assert.deepEqual(get(b).sites.map(s=>s.id),['petlad','kalika'])
  assert.equal(get(su).sites.length,1)
  assert.equal(get(v).person.role,'viewer')
  assert.equal(w.login('viewer','b').status,403)
  assert.equal(w.call('readSite',{id:'khambhat'},su).status,403)
  assert.equal(w.call('site',edit('khambhat'),su).status,403)
  assert.equal(w.call('site',edit(),v).status,403)
  assert.equal(w.call('site',edit('petlad'),admin).status,403)
  assert.equal(w.call('device',{action:'block',id:get(b).person.device},admin).status,403)
  assert.equal(w.call('workspace',{},admin,randomUUID()).status,401)
  assert.deepEqual(Object.keys(get(admin).person),['uid','company','login','name','role','device','expires'])
  assert.doesNotMatch(JSON.stringify(get(admin)),/digest|verifier|browserHash|recovery/)
  assert.ok(!JSON.stringify(w.sheets).includes(admin))
})
test('one site append per operation, stale conflict, view refresh, formula-safe values and full activity',()=>{
  const w=fixture(),a=w.token(),s=w.token('supervisor'),payload=edit()
  payload.edit.note='=SUM(7,8)'
  expectOk(w.call('profile',{name:'@Ravi'},s))
  const save=expectOk(w.call('site',payload,s))
  const replay=expectOk(w.call('site',payload,s))
  assert.equal(replay.replayed,true)
  assert.equal(save.historyId,replay.historyId)
  assert.equal(w.get('Sites').values.length,6)
  assert.equal(w.call('site',{...payload,edit:{...payload.edit,progress:84}},s).code,'reused')
  assert.equal(w.call('site',edit(),a).code,'stale')
  const row=expectOk(w.call('readSite',{id:'vinzol'},a))
  assert.equal(row.version,2)
  assert.equal(row.progress,83)
  assert.equal(row.note,payload.edit.note)
  assert.equal(w.get('Sites').values.at(-1)[6],'~=SUM(7,8)')
  const data=expectOk(w.call('workspace',{},a))
  assert.equal(data.history[0].previous.progress,82)
  assert.equal(data.history[0].name,'@Ravi')
  assert.equal(data.history[0].payload.progress,83)
  assert.equal(w.call('site',{...edit(),version:2,edit:{...payload.edit,progress:101}},s).status,400)
  assert.equal(w.state.locked,false)
})
test('first device, pending approval, revocation, blocking and restoration',()=>{
  const w=fixture(),a=w.token(),viewer=w.token('viewer'),other=randomUUID()
  const login=()=>w.login('viewer','a',other)
  assert.equal(login().code,'device')
  const d=expectOk(w.call('workspace',{},a)).devices.find(x=>x.state==='pending')
  const change=(action,token=a)=>w.call('device',{id:d.id,action},token)
  assert.equal(change('approve',viewer).status,403)
  expectOk(change('approve'))
  const t=expectOk(login()).token
  expectOk(w.call('workspace',{},t,other))
  expectOk(change('revoke'))
  assert.equal(w.call('workspace',{},t,other).code,'session')
  const next=expectOk(login()).token
  expectOk(change('block'))
  assert.equal(w.call('workspace',{},next,other).code,'session')
  assert.equal(login().status,403)
  expectOk(change('approve'))
  expectOk(login())
  assert.equal(w.call('workspace',{},next,other).code,'session')
})
test('profile, one-time recovery, password rotation, expiry and logout',()=>{
  const w=fixture(),a=w.token(),b=w.token('admin','b')
  expectOk(w.call('profile',{name:'Ravi Kumar'},a))
  assert.equal(expectOk(w.call('workspace',{},b)).person.name,'Ravi Kumar')
  const key=expectOk(w.call('password',{current:w.pass.admin,keyOnly:true},a)).key
  const password=secret(),third=secret()
  expectOk(w.act('admin',key,password))
  assert.equal(w.act('admin',key,third).status,401)
  for(const t of [a,b])assert.equal(w.call('workspace',{},t).code,'session')
  const t=w.token('admin','a',w.device,password)
  expectOk(w.call('password',{current:password,password:third},t))
  assert.equal(w.call('workspace',{},t).code,'session')
  assert.equal(w.login('admin','a',w.device,password).status,401)
  const short=w.token('admin','a',w.device,third),long=w.token('admin','a',w.device,third,true)
  w.state.clock+=9*3600000
  assert.equal(w.call('workspace',{},short).code,'session')
  expectOk(w.call('workspace',{},long))
  expectOk(w.call('logout',{},long))
  assert.equal(w.call('workspace',{},long).code,'session')
})
test('spreadsheet owner can reissue a lost key and enrol a replacement device',()=>{
  const w=fixture(),t=w.token()
  w.ctx.resetMontXAccount()
  const key=w.alerts.at(-1).match(/[0-9a-f]{64}/)[0]
  assert.equal(w.call('workspace',{},t).code,'session')
  const next=secret(),browser=randomUUID()
  expectOk(w.act('admin',key,next))
  const u=w.token('admin','a',browser,next)
  assert.equal(expectOk(w.call('workspace',{},u,browser)).devices.length,1)
})
test('Drive backup is scoped to one company and excludes account secrets and other records',()=>{
  const w=fixture(),a=w.token(),v=w.token('viewer')
  assert.equal(w.call('backup',{},v).status,403)
  assert.equal(w.files.length,0)
  expectOk(w.call('site',edit(),a))
  const response=expectOk(w.call('backup',{},a))
  assert.match(response.url,/^https:\/\/drive.google.com\//)
  assert.equal(w.files.length,1)
  const file=w.files[0],snapshot=JSON.parse(file.text)
  assert.equal(file.mime,'application/json')
  assert.equal(snapshot.entries.length,0)
  assert.equal(snapshot.sites.length,2)
  assert.equal(snapshot.history.length,1)
  assert.doesNotMatch(file.text,/petlad|kalika|Sessions|Users|Devices|verifier|recovery|digest|token|browserHash/i)
  assert.ok(!file.text.includes(a))
})
test('a damaged register header is refused instead of returning a broken dashboard',()=>{
  const w=fixture(),a=w.token()
  w.get('Register').values[0][1]='site'
  assert.equal(w.call('workspace',{},a).code,'google')
})

import {balances,remaining,stockLines} from '../google/operations.js'
const date='2026-12-21'
const site='vinzol'
function fieldFixture(){
  const w=fixture()
  const admin=w.token(),supervisor=w.token('supervisor'),viewer=w.token('viewer')
  const read=(t=admin)=>expectOk(w.call('workspace',{},t))
  const save=(p,t=admin)=>w.call('record',{op:randomUUID(),date,site,...p},t)
  const add=(p,t)=>expectOk(save(p,t))
  const contractor={kind:'vendor',sites:[site],type:'Labour',name:'Kiran Works',status:'active',karigar:900,majur:540}
  const supplier={kind:'vendor',sites:[site],type:'Supplier',name:'Sahil Supply',status:'active',
    catalog:['Cement','Sand','Steel'].map(material=>({material,variant:'',unit:material==='Cement'?'Bags':'Ton',since:'2020-01-01',rate:null}))}
  return {...w,admin,supervisor,viewer,read,save,add,contractor,supplier}
}
test('fresh private company starts empty and admin creates sites once',()=>{
 const w=workspace(),codes=w.setup('Sunrise Projects')
 assert.equal(w.folders.length,1)
 const password=secret()
 expectOk(w.call('recover',{login:'admin',code:codes.admin,password}))
 const token=expectOk(w.call('login',{company:'a',login:'admin',password,label:'Test'})).token
 assert.equal(w.call('login',{company:'b',login:'admin',password,label:'Test'}).status,403)
 const read=()=>expectOk(w.call('workspace',{},token))
 const d=read()
 assert.equal(d.companyName,'Sunrise Projects')
 for(const key of ['sites','vendors','entries'])assert.deepEqual(d[key],[])
 const p={op:randomUUID(),name:'North Block',location:'Ahmedabad'}
 const first=expectOk(w.call('newSite',p,token))
 assert.deepEqual(expectOk(w.call('newSite',p,token)),{...first,replayed:true})
 assert.equal(w.call('newSite',{...p,op:randomUUID(),name:'north  block'},token).status,400)
 assert.equal(read().sites.length,1)
 assert.equal(read().sites[0].status,'active')
 const vendor=expectOk(w.call('record',{kind:'vendor',type:'General',op:randomUUID(),name:'Company vendor',status:'active',sites:[first.id]},token))
 assert.equal(read().vendors[0].id,vendor.id)
 w.ctx.setupMontX()
 assert.equal(read().vendors.length,1)
})
test('shift calculations, original wage snapshots, safe retries and concurrent edits',()=>{
 const w=fieldFixture()
 const {id:vendor}=w.add(w.contractor)
 const p={op:randomUUID(),kind:'attendance',vendor,karigar:[1,2,1,1,2,3],majur:[0,1,0,0,1,4.5],amount:1}
 const a=w.add(p,w.supervisor)
 assert.equal(w.add(p,w.supervisor).replayed,true)
 assert.equal(w.save({...p,note:'Changed'},w.supervisor).status,409)
 assert.equal(w.save({...p,op:randomUUID()}).status,409)
 const entry=w.read().entries[0]
 assert.equal(entry.quantity,9)
 assert.equal(entry.amount,6810)
 assert.equal(w.read().entries.length,1)
 assert.equal(w.save({...p,op:randomUUID(),date:'2026-12-24'}).status,400)
 assert.equal(w.save({...p,op:randomUUID(),date:'2026-12-20',karigar:[0,1,0,0,0,2]}).status,400)
 w.add({...w.contractor,id:vendor,version:1,karigar:1200,majur:810})
 const correction={...p,op:randomUUID(),id:a.id,version:1,majur:[0,2,0,0,1,4.5]}
 w.add(correction,w.supervisor)
 assert.equal(w.save({...correction,op:randomUUID()}).status,409)
 assert.equal(w.read().entries[0].amount,7350)
 assert.deepEqual(w.read().entries[0].detail.rates,[900,540])
 const current=w.add({...p,op:randomUUID(),date:'2026-12-20'})
 assert.deepEqual(w.read().entries.find(e=>e.id===current.id).detail.rates,[1200,810])
})
test('assigned site and company boundaries, restricted writes and financial redaction',()=>{
 const w=fieldFixture()
 const vendor=w.add({...w.contractor,sites:[site,'khambhat']}).id
 const p={kind:'attendance',vendor,karigar:[0,1,0,0,0,0],majur:[0,0,0,0,0,0]}
 assert.equal(w.save(p,w.viewer).status,403)
 assert.equal(w.save({...p,site:'khambhat'},w.supervisor).status,403)
 assert.equal(w.save(w.contractor,w.supervisor).status,403)
 assert.equal(w.save({kind:'machine'},w.supervisor).status,403)
 assert.equal(w.call('newSite',{op:randomUUID(),name:'No',location:'Here'},w.supervisor).status,403)
 w.add(p,w.supervisor);w.add({...p,site:'khambhat'})
 w.add({kind:'payment',vendor,mode:'Cash',amount:300})
 const d=w.read(w.supervisor)
 assert.equal(d.entries.length,1)
 assert.deepEqual(d.vendors[0].sites,[site])
 assert.ok(!('karigar' in d.vendors[0]))
 assert.ok(!('amount' in d.entries[0])&&!('rate' in d.entries[0])&&!('rates' in d.entries[0].detail))
 assert.equal(w.read(w.viewer).entries.length,2)
 const other=w.read(w.token('admin','b'))
 assert.deepEqual(other.vendors,[])
 assert.deepEqual(other.entries,[])
})
test('order to delivery to consumption, including partial receipts and negative stock on past dates',()=>{
 const w=fieldFixture(),vendor=w.add(w.supplier).id
 const link=w.add({kind:'request',title:'Cement',unit:'Bags',quantity:10,category:'Materials',date:'2026-12-19'},w.supervisor).id
 const dispatch=id=>['Acknowledged','Ordered','Dispatched'].forEach((stage,i)=>w.add({kind:'flow',id,version:i+1,stage,vendor,expected:date,vehicle:'GJ04'}))
 dispatch(link)
 const load={kind:'receipt',vehicle:'GJ04',vendor,link,quantity:6,rate:300,reference:'INV-1',date:'2026-12-20'}
 w.add(load)
 const order=w.read().entries.find(e=>e.id===link)
 assert.equal(remaining(order,w.read().entries),4)
 assert.equal(w.save({...load,quantity:4,reference:'inv-1'}).status,400)
 assert.equal(w.save({...load,reference:'INV-2'}).status,400)
 const use={kind:'use',title:'Cement',unit:'Bags',quantity:5}
 assert.equal(w.save({...use,date:'2026-12-19'}).status,400)
 w.add(use,w.supervisor)
 w.add({...use,kind:'waste',quantity:1},w.supervisor)
 assert.equal(w.save({...use,quantity:1}).status,400)
 w.add({...load,reference:'INV-2',quantity:4})
 assert.equal(remaining(order,w.read().entries),0)
 assert.equal(stockLines(w.read().entries)[0].available,4)
 assert.equal(balances(w.read().entries)[0].due,3000)
 const sand=w.add({kind:'request',title:'Sand',quantity:2,inwardUnit:'Ton',category:'Materials'}).id
 dispatch(sand)
 w.add({...load,date,reference:'SA-1',link:sand,quantity:7.255})
 const data=w.read().entries
 assert.equal(remaining(data.find(e=>e.id===sand),data),1)
 assert.equal(stockLines(data).find(x=>x.title==='Sand').available,7.255)
})
test('machinery, credit expenses and payments change only their own balance and appear in the Drive backup',()=>{
 const w=fieldFixture()
 const vendor=w.add({...w.supplier,type:'Machinery',jcbRate:1000}).id
 w.add({kind:'machine',equipment:{jcb:{vendor,start:'08:00',end:'11:30'}}})
 w.add({kind:'expense',vendor,title:'Transport charge',category:'Transport',amount:250})
 w.add({kind:'expense',title:'Meals',category:'Meals',amount:200,mode:'Cash'})
 w.add({kind:'income',title:'Client payment',amount:5000,mode:'Bank'})
 const p={kind:'payment',vendor,mode:'UPI',reference:'P-1245',amount:3500}
 w.add(p)
 assert.deepEqual(balances(w.read().entries),[{site,vendor,billed:3750,paid:3500,due:250}])
 assert.equal(w.save({...p,amount:250}).status,400)
 assert.equal(w.save({...p,reference:'P-1246',amount:251}).status,400)
 w.add({...p,reference:'P-1246',amount:250})
 assert.equal(balances(w.read().entries)[0].due,0)
 expectOk(w.call('backup',{},w.admin))
 const data=JSON.parse(w.files[0].text)
 assert.equal(data.vendors.length,1)
 assert.equal(data.entries.length,6)
 assert.equal(w.read(w.viewer).entries.length,0)
})

test('the Sheet panel creates one company, detects deployment and assigns sites without exposing owner actions online',()=>{
 const first=workspace()
 assert.equal(first.ctx.montxSetupState().ready,false)
 const result=first.ctx.montxCreateCompany('Shakti Projects')
 assert.match(result,/single-use keys/)
 assert.match(first.ctx.montxCreateCompany('Different company'),/unchanged/)
 assert.equal(first.folders.length,1)
 assert.equal(first.ctx.montxSetupState().name,'Shakti Projects')
 assert.equal(first.ctx.montxSetupState().url,'')
 first.state.url='https://script.google.com/macros/s/demoCompanyTest/exec'
 assert.equal(first.ctx.montxSetupState().url,first.state.url)
 const w=fieldFixture()
 assert.equal(w.ctx.montxSetupState().access.supervisor,'vinzol')
 assert.throws(()=>w.ctx.montxAssignSites('admin',true,[]),/account/)
 assert.throws(()=>w.ctx.montxAssignSites('supervisor',false,['petlad']),/Choose at least/)
 assert.equal(w.ctx.montxAssignSites('supervisor',false,['khambhat']),true)
 assert.deepEqual(w.read(w.supervisor).sites.map(s=>s.id),['khambhat'])
 assert.equal(w.ctx.montxAssignSites('supervisor',true,[]),true)
 assert.equal(w.read(w.supervisor).sites.length,2)
 assert.equal(w.call('montxAssignSites',{},w.admin).status,404)
})
test('monthly chart counts weighted crew days, received materials and hours, excludes settlements',async()=>{
 const {months}=await import('../lib/reports.ts')
 const {YEAR}=await import('../lib/model.ts')
 const d=YEAR+'-01-15'
 const events=[
  {kind:'attendance',date:d,detail:{karigar:[1,1,1,1,1,4.5],majur:[0,1,0,0,0,0]},amount:5400},
  {kind:'machine',date:d,unit:'Hours',quantity:5.5,amount:6050},
  {kind:'receipt',date:d,amount:400},
  {kind:'payment',date:d,amount:2100}
 ]
 const row=months(events)[12]
 assert.equal(row.days,6.5)
 assert.equal(row.deliveries,1)
 assert.equal(row.hours,5.5)
 assert.equal(row.labour+row.materials+row.equipment+row.other,11850)
})

import {labourLine,payroll,equipmentCost} from '../google/classic.js'
const zeroCrew=[0,0,0,0,0,0]
test('V23 salary example and carry-forward use opening + earned − advance − payments once',()=>{
 const w=fieldFixture(),vendor=w.add(w.contractor).id
 const earned=w.add({kind:'attendance',vendor,karigar:[1,2,0,0,0,0],majur:zeroCrew})
 assert.equal(w.read().entries.find(e=>e.id===earned.id).amount,2250)
 const withdrawal={kind:'salary',vendor,mode:'Cash',type:'withdrawal',amount:450}
 const event=w.add(withdrawal)
 const state=()=>w.read().entries
 const summary=(month='2026-12')=>payroll(state(),[vendor],month)[0]
 assert.deepEqual(summary(),{site,vendor,opening:0,earned:2250,karigar:2.5,majur:0,hours:0,withdrawn:450,paid:0,balance:1800})
 assert.equal(summary('2027-01').opening,1800)
 assert.equal(balances(state())[0].due,1800)
 assert.equal(w.save(withdrawal,w.supervisor).status,403)
 w.add({...withdrawal,id:event.id,version:1,amount:600})
 assert.equal(w.save({...withdrawal,id:event.id,version:1}).status,409)
 w.add({...withdrawal,type:'payment',mode:'Bank Transfer',amount:500})
 w.add({kind:'payment',vendor,mode:'UPI',amount:150})
 assert.equal(summary().paid,650)
 assert.equal(summary().balance,1000)
 assert.equal(w.read(w.viewer).entries.length,1)
 w.add({...withdrawal,site:'',date:'2026-11-20'})
 const general=payroll(state(),[vendor],'2026-12').find(r=>r.site==='')
 assert.equal(general.opening,-450)
 assert.equal(general.balance,-450)
})
test('V23 shift entries accept half counts and half hours, store snapshots and reject disabled trades',()=>{
 const w=fieldFixture()
 const contractor={...w.contractor,hasKarigar:true,hasMajur:false,majur:0}
 const vendor=w.add(contractor).id
 const p={kind:'attendance',vendor,karigar:[.5,2.5,1,1,2,3.5],majur:zeroCrew}
 assert.equal(w.save({...p,majur:[0,1,0,0,0,0]}).status,400)
 assert.equal(w.save({...p,karigar:[0,1.25,0,0,0,0]}).status,400)
 assert.equal(w.save({...p,karigar:[0,1,0,0,2,3.25]}).status,400)
 w.add(p,w.supervisor)
 const row=w.read().entries[0]
 assert.equal(row.quantity,7)
 assert.equal(row.amount,6325)
 assert.equal(labourLine(row.detail.karigar).shiftDays,6.25)
 assert.equal(labourLine(row.detail.karigar).hours,7)
 assert.equal(w.read(w.supervisor).vendors[0].hasMajur,false)
 assert.ok(!('amounts' in w.read(w.supervisor).entries[0].detail))
 w.add({...contractor,id:vendor,version:1,karigar:0})
 w.add({...p,date:'2026-12-19'})
 assert.equal(w.read().entries.at(-1).amount,0)
 assert.equal(w.read().entries[0].amount,6325)
})
test('JCB excludes lunch and session gaps, Tractor is daily and the Sheet writes a group once',()=>{
 const w=fieldFixture()
 const vendor=w.add({...w.supplier,type:'Machinery',jcbRate:1200,tractorRate:1500}).id
 const jcb={vendor,start:'08:00',end:'18:00',rate:1},tractor={vendor,count:2,amount:1}
 const p={kind:'machine',op:randomUUID(),equipment:{jcb,tractor}}
 assert.deepEqual(equipmentCost('JCB',1200,'08:00','18:00'),{minutes:540,amount:10800})
 assert.deepEqual(equipmentCost('JCB',1200,'12:30','13:30','13:45','15:15'),{minutes:105,amount:2100})
 assert.equal(equipmentCost('JCB',1200,'08:00','12:00','15:00','18:00').minutes,420)
 assert.throws(()=>equipmentCost('JCB',1200,'13:00','14:00'),/No billable/)
 assert.equal(w.save({...p,equipment:{jcb,tractor:{vendor,count:1.5}}}).status,400)
 assert.equal(w.read().entries.length,0)
 assert.equal(w.save({...p,equipment:{jcb:{...jcb,start2:'17:59',end2:'20:00'}}}).status,400)
 w.add(p)
 assert.equal(w.add(p).replayed,true)
 assert.equal(w.save({...p,op:randomUUID()}).status,409)
 const d=w.read()
 assert.equal(d.entries.length,2)
 assert.equal(d.entries.find(e=>e.title==='JCB').detail.minutes,540)
 assert.equal(d.entries.find(e=>e.title==='Tractor').amount,3000)
 assert.equal(balances(d.entries)[0].due,13800)
 assert.equal(d.entries[0].detail.groupId,d.entries[1].detail.groupId)
 assert.equal(w.read(w.supervisor).vendors[0].jcbRate,undefined)
})
test('V23 delivery net weight, line-rounded steel totals and completing missing rates preserve stock',()=>{
 const w=fieldFixture(),vendor=w.add(w.supplier).id
 const p={kind:'receipt',vehicle:'GJ01',vendor,title:'Sand',gross:16.125,tare:4.015,rate:500,unit:'Ton',quantity:500,reference:'S-02'}
 w.add(p)
 assert.equal(w.read().entries[0].quantity,12.11)
 assert.equal(w.read().entries[0].amount,6055)
 const item={kind:'receipt',vehicle:'GJ01',vendor,title:'Steel',unit:'Ton',lines:[{size:'8 mm',qty:1.425,rate:3000},{size:'10 mm',qty:.5,rate:null}],reference:'ST-12'}
 const delivery=w.add(item)
 assert.equal(w.read().entries.find(e=>e.id===delivery.id).detail.unpriced,true)
 assert.equal(w.save({kind:'payment',vendor,mode:'Cash',amount:100}).status,400)
 const completed={...item,id:delivery.id,version:1,lines:[{rate:1},{rate:5000}]}
 w.add(completed)
 assert.equal(w.save(completed).status,409)
 const data=w.read()
 assert.equal(data.entries.length,2)
 assert.equal(data.entries.find(e=>e.id===delivery.id).amount,6775)
 assert.equal(stockLines(data.entries).find(s=>s.title==='Steel').available,1.925)
 assert.equal(w.read(w.viewer).entries.find(e=>e.id===delivery.id).detail.lines[0].rate,undefined)
})
test('Google Maps, paused sites, and general office income and expenses',()=>{
 const w=fieldFixture()
 const create=mapUrl=>w.call('newSite',{name:'New location',location:'Anand',op:randomUUID(),status:'paused',mapUrl},w.admin)
 assert.equal(create('https://example.org/maps').status,400)
 const s=expectOk(create('https://maps.app.goo.gl/Example'))
 assert.equal(w.read().sites.find(x=>x.id===s.id).status,'paused')
 assert.equal(w.read().sites.find(x=>x.id===s.id).mapUrl,'https://maps.app.goo.gl/Example')
 w.add({kind:'income',site:'',title:'Advance',amount:10000,category:'Project Advance',mode:'Bank Transfer'})
 w.add({kind:'expense',site:'',title:'Office',amount:1750,category:'Office / Admin',mode:'UPI / GPay'})
 assert.equal(w.read().entries.length,2)
 assert.equal(w.read(w.viewer).entries.length,0)
})
test('earlier field workbook headers can gain the optional trailing columns without changing earlier rows',()=>{
 const w=fieldFixture()
 w.add(w.contractor)
 for(const name of ['Sites','Vendors'])w.get(name).values.forEach(row=>row.pop())
 const old=w.get('Sites').values[1].slice()
 const read=w.read()
 assert.equal(read.sites[0].mapUrl,'')
 assert.equal(read.vendors[0].hasKarigar,true)
 assert.deepEqual(w.get('Sites').values[1],old)
 assert.deepEqual(w.get('Sites').values[0],mxColumns.Sites)
 assert.deepEqual(w.get('Vendors').values[0],mxColumns.Vendors)
})

test('machinery billing requires a saved vendor rate and ignores manually supplied prices',()=>{
 const w=fieldFixture()
 const machine={...w.supplier,type:'Machinery'}
 assert.equal(w.save(machine).status,400)
 const vendor=w.add({...machine,jcbRate:1000}).id
 const charge={kind:'machine',vendor,title:'JCB',unit:'Hours',quantity:3.5,rate:1,amount:1}
 assert.equal(w.save(charge).status,400)
 assert.equal(w.save({...charge,equipment:{tractor:{count:1,vendor,rate:1}}}).status,400)
 w.add({...charge,equipment:{jcb:{vendor,start:'08:00',end:'11:30',rate:1}}})
 const list=w.read().entries
 assert.equal(list.length,1)
 assert.equal(list[0].amount,3500)
})

import {supplierLine,openOrder,requestStage} from '../google/operations.js'
test('supplier scope is exact by site, material, variant, unit, active status and effective date',()=>{
 const w=fieldFixture()
 const line={material:'Grit',variant:'20 mm',unit:'Ton',rate:640,since:'2026-12-20'}
 const catalog=[line,{...line,rate:680,since:date}]
 assert.equal(w.save({...w.supplier,catalog:[line,line]}).status,400)
 assert.equal(w.save({...w.supplier,catalog:[]}).status,400)
 const vendor=w.add({...w.supplier,catalog}).id
 const v=w.read().vendors[0]
 assert.equal(supplierLine(v,site,'GRIT','20   mm','Ton','2026-12-20').rate,640)
 assert.equal(supplierLine(v,site,'Grit','20 mm','Ton',date).rate,680)
 assert.equal(w.read(w.supervisor).vendors[0].catalog,undefined)
 const p={kind:'receipt',vendor,title:'Grit',variant:'20 mm',unit:'Ton',vehicle:'GJ01',reference:'GST-1',quantity:12.5,rate:680}
 for(const change of [{variant:''},{variant:'2 mm'},{title:'Grit 20'},{unit:'Kg'},{site:'khambhat'},{date:'2026-12-19'},{vehicle:''}]){
  assert.equal(w.save({...p,...change}).status,400)
 }
 w.add(p)
 w.add({...w.supplier,id:vendor,version:1,catalog:[{...line,rate:810}],status:'inactive'})
 assert.equal(w.save({...p,reference:'GST-2'}).status,400)
 assert.equal(w.read().entries[0].amount,8500)
 assert.equal(w.read().entries[0].rate,680)
})
test('order workflow validates each transition, ignores duplicate operations and reconciles partial receipts',()=>{
 const w=fieldFixture(),vendor=w.add(w.supplier).id
 const id=w.add({kind:'request',title:'Cement',category:'Materials',unit:'Bags',quantity:100},w.supervisor).id
 const event={kind:'flow',id,version:1,stage:'Acknowledged'}
 const order={...event,stage:'Ordered',expected:date,vendor}
 const delivery={kind:'receipt',link:id,vendor,quantity:60,reference:'A',vehicle:'GJ01',rate:350}
 assert.equal(w.save(event,w.supervisor).status,403)
 assert.equal(w.save(order).status,409)
 assert.equal(w.save(delivery).status,409)
 const op=randomUUID()
 w.add({...event,op})
 assert.equal(w.add({...event,op}).replayed,true)
 assert.equal(w.save(event).status,409)
 assert.equal(w.save({...order,version:2,expected:'2026-13-01'}).status,400)
 w.add({...order,version:2})
 assert.equal(w.save({...event,stage:'Dispatched',version:3,vehicle:'x'.repeat(23)}).status,400)
 w.add({...event,stage:'Dispatched',version:3,vehicle:'GJ01'})
 const first={...delivery,op:randomUUID()}
 w.add(first)
 assert.equal(w.add(first).replayed,true)
 assert.equal(w.save({...delivery,reference:'B'}).status,400)
 assert.equal(w.save({...delivery,quantity:40}).status,400)
 w.add({...delivery,quantity:40,reference:'B'})
 const {entries}=w.read(),req=entries.find(e=>e.id===id)
 assert.equal(requestStage(req,entries),'Complete')
 assert.equal(openOrder(req,entries),false)
 assert.equal(stockLines(entries)[0].available,100)
 assert.equal(balances(entries)[0].due,35000)
 assert.equal(w.save({...event,stage:'Cancelled',version:4,reason:'Late'}).status,409)
 assert.equal(w.read(w.supervisor).entries.find(e=>e.kind==='receipt').rate,undefined)
})
test('existing receipt links once, cannot cross a site or variant, cancellation closes outstanding loads',()=>{
 const w=fieldFixture(),vendor=w.add(w.supplier).id
 const self=w.add({kind:'receipt',vendor,title:'Sand',unit:'Ton',vehicle:'GJ01',quantity:8,rate:700,reference:'S1'})
 const id=w.add({kind:'request',category:'Materials',title:'Sand',quantity:2,inwardUnit:'Ton'}).id
 const event={kind:'flow',id,vehicle:'GJ01',vendor,expected:date}
 for(const [i,stage] of ['Acknowledged','Ordered','Dispatched'].entries())w.add({...event,version:i+1,stage})
 const p={kind:'linkDelivery',version:4,id,receipt:self.id,receiptVersion:1}
 assert.equal(w.save({...p,site:'khambhat'}).status,409)
 w.add(p)
 assert.equal(w.save(p).status,409)
 w.add({...event,version:4,stage:'Cancelled',reason:'Only one load needed'})
 const {entries}=w.read(),req=entries.find(e=>e.id===id)
 assert.equal(openOrder(req,entries),false)
 assert.equal(stockLines(entries)[0].available,8)
 assert.equal(balances(entries)[0].due,5600)
 assert.equal(w.save({kind:'receipt',vendor,link:id,quantity:3,rate:700,reference:'S2',vehicle:'GJ01'}).status,409)
 const other=w.add({kind:'request',title:'Shovel',unit:'Nos.',quantity:1,category:'Tools'}).id
 assert.equal(w.save({kind:'flow',id:other,version:1,stage:'Rejected'}).status,400)
 w.add({kind:'flow',id:other,version:1,stage:'Rejected',reason:'In stock'})
 assert.equal(w.save({...event,id:other,version:2,stage:'Acknowledged'}).status,409)
})
test('resume grant checks the current session and the site assignment',()=>{
 const w=fieldFixture()
 const grant=expectOk(w.call('resume',{},w.supervisor))
 assert.deepEqual(grant.sites,['vinzol'])
 assert.equal(grant.person.role,'supervisor')
 assert.equal(grant.entries,undefined)
 expectOk(w.call('logout',{},w.supervisor))
 assert.equal(w.call('resume',{},w.supervisor).status,401)
})
test('master pairing supports approval, health and revocation without exposing records',()=>{
 const w=fieldFixture(),action='releaseStatus'
 assert.equal(w.invoke({action,key:secret()}).status,403)
 w.ctx.montxPairMaster()
 const key=w.alerts.at(-1).match(/[a-f0-9]{64}/)[0]
 const info=expectOk(w.invoke({action,key}))
 assert.deepEqual(Object.keys(info).sort(),['backend','installation','paired','protocol','seen','target'])
 const command={action:'setRelease',key,installation:info.installation,target:'1.0.1'}
 assert.equal(w.invoke({...command,target:'https://example.com'}).status,400)
 assert.equal(w.invoke({...command,installation:randomUUID()}).status,400)
 assert.equal(expectOk(w.invoke(command)).target,'1.0.1')
 assert.equal(expectOk(w.call('release',{},w.admin)).target,'1.0.1')
 assert.equal(w.invoke({action:'workspace',key}).ok,false)
 assert.equal(w.call('release').status,401)
 assert.ok(!JSON.stringify(w.read()).includes(key))
 w.ctx.montxUnpairMaster()
 assert.equal(w.invoke(command).status,403)
 assert.equal(w.read().release.target,'')
})
test('material stock cannot cross variants and an open order protects supplier eligibility',()=>{
 const w=fieldFixture(),catalog=['10 mm','20 mm'].map(variant=>({material:'Grit',variant,unit:'Ton',since:date}))
 const vendor=w.add({...w.supplier,catalog}).id
 for(const {variant} of catalog)w.add({kind:'receipt',title:'Grit',variant,vendor,unit:'Ton',quantity:2,reference:variant,vehicle:'GJ01',rate:250})
 const consume={kind:'use',title:'Grit',variant:'10 mm',unit:'Ton',quantity:3}
 assert.equal(w.save(consume).status,400)
 w.add({...consume,quantity:1})
 const stock=stockLines(w.read().entries)
 assert.equal(stock.find(s=>s.variant==='10 mm').available,1)
 assert.equal(stock.find(s=>s.variant==='20 mm').available,2)
 const id=w.add({kind:'request',title:'Grit',variant:'10 mm',quantity:3,inwardUnit:'Ton',category:'Materials'}).id
 w.add({kind:'flow',stage:'Acknowledged',id,version:1})
 w.add({kind:'flow',stage:'Ordered',id,version:2,expected:date,vendor})
 assert.equal(w.save({...w.supplier,catalog:catalog.slice(1),id:vendor,version:1}).status,400)
})
test('legacy stock with a subtype and pooled usage stays balanced after upgrade',()=>{
 const entries=[{site,kind:'receipt',title:'Sand',quantity:20,unit:'Ton',detail:{variant:'River Sand'}},
 {site,kind:'use',title:'Sand',quantity:6,unit:'Ton',detail:{}}]
 assert.equal(stockLines(entries).length,1)
 assert.equal(stockLines(entries)[0].available,14)
})
test('dispatch accepts an omitted or blank vehicle and receipt still requires the actual vehicle',()=>{
 const w=fieldFixture(),vendor=w.add(w.supplier).id
 for(const extra of [{},{vehicle:''}]){
  const id=w.add({kind:'request',title:'Cement',category:'Materials',unit:'Bags',quantity:12},w.supervisor).id
  const event={kind:'flow',id}
  w.add({...event,version:1,stage:'Acknowledged'})
  w.add({...event,version:2,stage:'Ordered',expected:date,vendor})
  w.add({...event,version:3,stage:'Dispatched',...extra})
  const req=w.read().entries.find(e=>e.id===id)
  assert.equal(req.detail.stage,'Dispatched')
  assert.equal(req.detail.vehicle,'')
  const receipt={kind:'receipt',link:id,vendor,quantity:12,reference:id,rate:350}
  assert.equal(w.save(receipt).status,400)
  w.add({...receipt,vehicle:'GJ04'})
  assert.equal(requestStage(req,w.read().entries),'Complete')
 }
})

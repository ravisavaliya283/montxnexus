import vm from 'node:vm'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {workspace} from './google-mock.mjs'
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')

test('owner master Sheet pairs and monitors isolated releases, holds and handles revocation',()=>{
 const w=workspace()
 w.setup()
 w.ctx.montxPairMaster()
 const key=w.alerts.at(-1).match(/[a-f0-9]{64}/)[0]
 const inputs=['Aarav','https://script.google.com/macros/s/fixture-deployment-id/exec',key]
 const rows=[],props=new Map()
 const ui={Button:{OK:1},ButtonSet:{OK_CANCEL:1},prompt:()=>({getSelectedButton:()=>1,getResponseText:()=>inputs.shift()})}
 const sheet={
  getDataRange:()=>({getValues:()=>structuredClone(rows)}),
  setFrozenRows(){},setColumnWidths(){},setColumnWidth(){},
  getRange:(i,j,h,k)=>({
   setValues(data){assert.equal(data.length,h);assert.equal(data[0].length,k);rows[i-1]??=[];rows[i-1].splice(j-1,k,...data[0]);return this},
   getValues:()=>[rows[i-1].slice(j-1,j-1+k)],setFontWeight(){return this},setFontColor(){return this},setBackground(){return this}
  })
 }
 let owner='owner'
 const book={getId:()=>'master',getOwner:()=>({getEmail:()=>owner}),getSheetByName:()=>rows.length?sheet:null,insertSheet:()=>sheet}
 const ctx=vm.createContext({
  SpreadsheetApp:{getActiveSpreadsheet:()=>book,getUi:()=>ui,openById:()=>book},
  Session:{getEffectiveUser:()=>({getEmail:()=>'owner'})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  UrlFetchApp:{fetch:(url,opts)=>({getContentText:()=>JSON.stringify(w.invoke(opts.payload))})}
 })
 vm.runInContext(source('google/Master.gs'),ctx)
 ctx.pairCompany()
 assert.equal(rows[1][3],'Monitor')
 assert.ok(!JSON.stringify(rows).includes(key))
 rows[1][2]='1.0.2'
 rows[1][3]='Auto'
 ctx.syncCompanies()
 assert.equal(rows[1][6],'1.0.2')
 assert.equal(rows[1][7],'Awaiting client')
 rows[1][3]='Hold'
 ctx.syncCompanies()
 assert.equal(rows[1][6],'')
 w.ctx.montxUnpairMaster()
 ctx.syncCompanies()
 assert.equal(rows[1][7],'Check pairing or settings')
 owner='other'
 assert.throws(()=>ctx.syncCompanies(),/Only the master/)
})

test('offline shell does not intercept authentication, arbitrary queries, API records or Google requests',async()=>{
 const handlers={},origin='https://example.test',staticFiles=['/index.html','/assets/app.js']
 const self={location:{origin},addEventListener:(name,handler)=>handlers[name]=handler}
 const cache=new Map()
 const ctx=vm.createContext({self,URL,Response,urls:staticFiles,cacheName:'montx-shell-v1',caches:{
  open:async()=>({match:key=>cache.get(key),put:(key,response)=>cache.set(key,response)})
 },fetch:async path=>({type:'basic',ok:true,headers:new Headers(),clone:()=>({text:async()=>'<meta name="montx-shell">'})})})
 vm.runInContext(source('scripts/worker.js'),ctx)
 let install
 handlers.install({waitUntil:promise=>install=promise})
 await install
 assert.deepEqual([...cache.keys()].sort(),[...staticFiles].sort())
 ctx.fetch=async()=>{throw Error('offline')}
 function visit(path,init={}){
  let response
  handlers.fetch({request:new Request(new URL(path,origin),init),respondWith:p=>response=p})
  return response
 }
 assert.equal(await visit('/'),cache.get('/index.html'))
 assert.equal(await visit('/assets/app.js'),cache.get('/assets/app.js'))
 for(const u of ['/workspace','/release.json','/index.html?user=1','https://script.google.com/index.html'])assert.equal(visit(u),undefined)
 assert.equal(visit('/',{method:'POST'}),undefined)
 assert.equal(visit('/',{headers:{authorization:'example'}}),undefined)
})

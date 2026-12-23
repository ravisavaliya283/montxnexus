// Runs the actual installable script against narrow, disposable Google API substitutes.
import vm from 'node:vm'
import {createHash,randomUUID} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {mxProtocol} from '../google/engine.js'
const code=readFileSync(new URL('../google/Code.gs',import.meta.url),'utf8')
class Sheet{
  values=[]
  capacity=5
  getMaxRows(){return this.capacity}
  insertRowsAfter(limit,extra){assert.equal(limit,this.capacity);this.capacity+=extra}
  constructor(name='Sheet1'){this.name=name}
  setName(n){this.name=n;return this}
  getLastRow(){return this.values.length}
  getLastColumn(){return this.values[0]?.length||0}
  setFrozenRows(){}
  setColumnWidths(){}
  setColumnWidth(){}
  getDataRange(){return {getValues:()=>structuredClone(this.values)}}
  getRange(r,c,h,w){
    assert.equal(c,1)
    assert.ok(r+h-1<=this.capacity)
    const sheet=this
    return {
      setNumberFormats(f){assert.equal(h,f.length);assert.ok(f.every(v=>v.length===w));return this},
      setBackground(){return this},setFontColor(){return this},setFontWeight(){return this},
      setValues(rows){
        assert.equal(h,rows.length)
        rows.forEach((row,i)=>{
          assert.equal(row.length,w)
          assert.ok(row.every(v=>['number','string'].includes(typeof v)))
          assert.ok(!row.some(cell=>typeof cell==='string'&&cell.startsWith('=')))
          sheet.values[r+i-1]=Array.from(row)
        })
        return this
      }
    }
  }
}
export function workspace(){
  const sheets=[new Sheet()],alerts=[],stored=new Map(),folders=[],files=[]
  const state={busy:false,locked:false,prompt:'admin',clock:Date.UTC(2026,11,21,9),removed:false}
  const get=name=>sheets.find(s=>s.name===name)
  const book={getSheets:()=>sheets,getId:()=>'private-test-only',getSheetByName:get,insertSheet(name){const s=new Sheet(name);sheets.push(s);return s}}
  const ui={
    ButtonSet:{OK:1,OK_CANCEL:2},Button:{OK:1},createMenu(){return this},addItem(){return this},addToUi(){},
    alert(title,message){assert.equal(state.locked,false);alerts.push(message)},
    prompt(){return {getSelectedButton:()=>1,getResponseText:()=>state.prompt}}
  }
  const globals={
    Date:class extends Date{static now(){return state.clock}},
    SpreadsheetApp:{getActiveSpreadsheet:()=>book,getUi:()=>ui,flush(){},openById(id){assert.equal(id,book.getId());return book}},
    ScriptApp:{getScriptId:()=>'test-script',getService:()=>({getUrl:()=>state.url||null})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>stored.get(k),setProperty:(k,v)=>stored.set(k,v)})},
    Utilities:{getUuid:randomUUID,DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},
      computeDigest:(type,v,charset)=>[...new Int8Array(createHash(type).update(v,charset).digest())],
      newBlob:(text,mime,name)=>({text,mime,name})},
    LockService:{getScriptLock:()=>({tryLock(){if(state.busy||state.locked)return false;state.locked=true;return true},releaseLock(){state.locked=false}})},
    DriveApp:{
      createFolder(name){const folder={name,getId:()=>String(folders.length),createFile(blob){files.push(blob);return {getUrl:()=>'https://drive.google.com/file/d/test/view'}}};folders.push(folder);return folder},
      getFolderById(id){if(state.removed)throw Error('Private detail must stay hidden');return folders[Number(id)-1]}
    },
    ContentService:{createTextOutput:(text)=>({text,setMimeType(m){assert.equal(m,'json');return this}}),MimeType:{JSON:'json'}}
  }
  const ctx=vm.createContext(globals)
  vm.runInContext(code,ctx,{filename:'Code.gs'})
  const invoke=body=>JSON.parse(ctx.doPost({postData:{contents:typeof body==='string'?body:JSON.stringify(body)}}).text)
  const device=randomUUID()
  let installation
  const call=(action,payload={},token='',browser=device)=>invoke({action,payload,protocol:mxProtocol,installation,device:browser,token})
  function setup(company=''){
    if(company){state.prompt=company;ctx.setupMontX()}
    else ctx.mxInstall_('Test',true)
    installation=call('ping').data.installation
    return Object.fromEntries([...alerts[0].matchAll(/(admin|supervisor|viewer)\n([0-9a-f]{64})/g)].map(m=>[m[1],m[2]]))
  }
  return {ctx,state,alerts,stored,sheets,files,folders,invoke,call,device,get,setup,installation:()=>installation}
}

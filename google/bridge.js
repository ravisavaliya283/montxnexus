// Google Apps Script V8. Only setup and owner recovery use the spreadsheet UI.
// The web endpoint exposes only the operations in mxAction, never arbitrary sheet or Drive access.
function onOpen(){
  SpreadsheetApp.getUi().createMenu('MontX Nexus')
    .addItem('Setup and site access','montxSetupPanel')
    .addItem('Create company','setupMontX')
    .addItem('Check deployment','montxCheckDeployment')
    .addItem('Reset an account','resetMontXAccount')
    .addItem('Pair with master Sheet','montxPairMaster')
    .addItem('Revoke master access','montxUnpairMaster')
    .addToUi()
}
function montxCheckDeployment(){
  const cfg=mxConfig_(),ui=SpreadsheetApp.getUi()
  if(!cfg||cfg.book!==SpreadsheetApp.getActiveSpreadsheet().getId())return ui.alert('Use Create company in this sheet first.')
  const url=ScriptApp.getService().getUrl()
  if(!url)return ui.alert('In Apps Script, select Deploy → New deployment → Web app. Return here after deploying.')
  DriveApp.getFolderById(cfg.folder).getId()
  ui.alert('Deployment found','Copy this URL into Connect Google Sheets in MontX.\n\n'+url,ui.ButtonSet.OK)
}
function mxId_(){return Utilities.getUuid().toLowerCase()}
function mxSecret_(){return (mxId_()+mxId_()).replace(/-/g,'')}
function mxHash_(value){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8)
    .map(b=>('0'+(b&255).toString(16)).slice(-2)).join('')
}
function mxLocked_(fn){
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(10000))return {ok:false,status:503,code:'busy',error:'The sheet is busy. Retry in a moment.'}
  try{return fn()}
  finally{try{SpreadsheetApp.flush()}finally{lock.releaseLock()}}
}
function mxConfig_(){
  const raw=PropertiesService.getScriptProperties().getProperty('MONTX_P01')
  if(!raw)return null
  return JSON.parse(raw)
}
function mxCell_(value){
  // Guard spreadsheet formula prefixes and protect leading apostrophes on round trips.
  if(typeof value==='string'&&/^[=+@'~\-\s]/.test(value))return '~'+value
  return value
}
function mxRead_(v){
  return typeof v==='string'&&v[0]==='~'?v.slice(1):v
}
function mxPut_(sheet,headers,first,rows){
  if(!rows.length)return
  const end=first+rows.length-1
  const limit=sheet.getMaxRows()
  if(end>limit)sheet.insertRowsAfter(limit,Math.max(100,end-limit))
  const range=sheet.getRange(first,1,rows.length,headers.length)
  // Keep periods, identifiers and tokens as plain text. Numeric input stays numeric.
  range.setNumberFormats(rows.map(row=>headers.map(key=>typeof row[key]==='number'?(Number.isInteger(row[key])?'0':'0.00#'):'@')))
  range.setValues(rows.map(row=>headers.map(key=>mxCell_(row[key]))))
}
function mxStore_(cfg,book){
  const cache={},sheets={}
  function rows(name){
    if(!cache[name]){
      const headers=mxColumns[name]
      const sheet=book.getSheetByName(name)
      if(!headers||!sheet)throw new Error('Missing sheet')
      const values=sheet.getDataRange().getValues()
      const actual=values.shift()
      // Earlier field workbooks lack only these trailing columns. Refuse every other mismatch.
      if(JSON.stringify(actual)!==JSON.stringify(headers)){
        if(!['Sites','Vendors'].includes(name)||JSON.stringify(actual)!==JSON.stringify(headers.slice(0,-1)))throw new Error('Wrong headers')
        sheet.getRange(1,1,1,headers.length).setValues([headers]).setBackground('#25282D').setFontColor('#ffffff').setFontWeight('bold')
      }
      sheets[name]=sheet
      cache[name]=values.map(cells=>{
        const obj={}
        headers.forEach((key,i)=>{obj[key]=mxRead_(cells[i]??'')})
        return obj
      })
    }
    return cache[name]
  }
  function update(name,row,patch){
    const list=rows(name),i=list.indexOf(row)
    if(i<0)throw new Error('Invalid row')
    const next=Object.assign({},row,patch)
    mxPut_(sheets[name],mxColumns[name],i+2,[next])
    Object.assign(row,patch)
  }
  function append(name,row){
    const list=rows(name)
    mxPut_(sheets[name],mxColumns[name],list.length+2,[row])
    list.push(row)
  }
  function appendMany(name,items){
    const list=rows(name)
    mxPut_(sheets[name],mxColumns[name],list.length+2,items)
    list.push(...items)
  }
  function backup(payload){
    const folder=DriveApp.getFolderById(cfg.folder)
    const name='MontX-'+payload.company.id+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+mxId_().slice(0,8)+'.json'
    const blob=Utilities.newBlob(JSON.stringify(payload,null,2),'application/json',name)
    const file=folder.createFile(blob)
    return {name,url:file.getUrl()}
  }
  return {rows,update,append,appendMany,backup,release:mxReleaseStatus_,installation:cfg.installation,now:Math.floor(Date.now()/1000),id:mxId_,secret:mxSecret_,hash:mxHash_}
}
function setupMontX(){
  const ui=SpreadsheetApp.getUi()
  if(mxConfig_())return mxInstall_('',false)
  const result=ui.prompt('Create your company','Company name for this private Google Sheet',ui.ButtonSet.OK_CANCEL)
  if(result.getSelectedButton()!==ui.Button.OK)return
  const name=mxText(result.getResponseText(),70,'your company name')
  return mxInstall_(name,false)
}
function mxInstall_(name,fixture,silent){
  const book=SpreadsheetApp.getActiveSpreadsheet()
  const ui=SpreadsheetApp.getUi()
  const result=mxLocked_(function(){
    const installed=mxConfig_()
    if(installed){
      if(installed.book!==book.getId())throw new Error('Use a fresh spreadsheet and a new bound script.')
      return 'Already set up. Your existing records and keys are unchanged. Use the MontX Nexus menu to reset an account if needed.'
    }
    const tabs=book.getSheets()
    if(tabs.length!==1||tabs[0].getLastRow()!==0||tabs[0].getLastColumn()!==0)
      throw new Error('Start with a NEW blank spreadsheet. Existing records will not be changed.')
    const seed=mxSeed()
    if(!fixture){
      seed.Companies=[{id:'a',name}]
      seed.Memberships=seed.Memberships.filter(m=>m.company==='a').map(m=>Object.assign({},m,{sites:'*'}))
      seed.Users.forEach(u=>{u.name={admin:'Administrator',supervisor:'Site supervisor',viewer:'Viewer'}[u.uid]})
      seed.Sites=[]
    }
    const activation=[]
    seed.Users.forEach(user=>{
      const key=mxSecret_()
      user.recovery=mxHash_('recovery/'+key)
      activation.push(user.login+'\n'+key)
    })
    Object.keys(mxColumns).forEach((name,index)=>{
      const tab=index===0?tabs[0].setName(name):book.insertSheet(name)
      const headers=mxColumns[name]
      tab.getRange(1,1,1,headers.length).setValues([headers]).setBackground('#25282D').setFontColor('#ffffff').setFontWeight('bold')
      tab.setFrozenRows(1)
      tab.setColumnWidths(1,headers.length,145)
      if(name==='Sites')tab.setColumnWidth(7,380)
      mxPut_(tab,headers,2,seed[name])
    })
    const folder=DriveApp.createFolder('MontX Nexus · '+name+' · '+book.getId().slice(-6))
    const cfg={book:book.getId(),folder:folder.getId(),installation:mxId_()}
    SpreadsheetApp.flush()
    PropertiesService.getScriptProperties().setProperty('MONTX_P01',JSON.stringify(cfg))
    return 'Save these single-use keys privately. Each key sets one password.\n\n'+activation.join('\n\n')+
      '\n\nIn MontX, connect your web app URL, then use Set or reset password. Keep this sheet and Drive folder private.'
  })
  if(silent){if(typeof result!=='string')throw Error(result.error);return result}
  onOpen()
  ui.alert('MontX Nexus',typeof result==='string'?result:result.error,ui.ButtonSet.OK)
}
function resetMontXAccount(){
  // Only the spreadsheet owner should have editor access to this review workbook.
  const ui=SpreadsheetApp.getUi(),book=SpreadsheetApp.getActiveSpreadsheet()
  const response=ui.prompt('Reset an account','Enter admin, supervisor or viewer. This revokes the account’s password, sessions and device approvals.',ui.ButtonSet.OK_CANCEL)
  if(response.getSelectedButton()!==ui.Button.OK)return
  const login=response.getResponseText().trim().toLowerCase()
  const result=mxLocked_(function(){
    const cfg=mxConfig_()
    if(!cfg||cfg.book!==book.getId())throw new Error('Wrong workbook')
    const store=mxStore_(cfg,book)
    const user=store.rows('Users').find(u=>u.login===login)
    if(!user)return 'No such account. Nothing changed.'
    const key=mxSecret_()
    store.update('Users',user,{verifier:'',recovery:mxHash_('recovery/'+key),generation:user.generation+1,attempts:0,retryAt:0})
    store.rows('Devices').filter(d=>d.uid===user.uid&&d.state!=='retired').forEach(d=>store.update('Devices',d,{state:'retired',generation:d.generation+1}))
    return 'New single-use activation key for '+login+'\n\n'+key+'\n\nUse Set or reset password on the sign-in page.'
  })
  ui.alert('MontX Nexus',typeof result==='string'?result:result.error,ui.ButtonSet.OK)
}
function mxOutput_(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}
function doPost(event){
  let request
  try{
    const body=event.postData.contents
    if(typeof body!=='string'||body.length>12000)throw new Error('Invalid body')
    request=JSON.parse(body)
  }catch(e){return mxOutput_({ok:false,status:400,code:'request',error:'Invalid request.'})}
  try{
    const response=mxLocked_(function(){
      const cfg=mxConfig_()
      if(!cfg)return {ok:false,status:503,code:'setup',error:'Run setupMontX in a fresh Google Sheet first.'}
      const book=SpreadsheetApp.openById(cfg.book)
      const store=mxStore_(cfg,book)
      if(request&&['releaseStatus','setRelease'].includes(request.action)){
        store.rows('Companies')
        DriveApp.getFolderById(cfg.folder).getId()
        return mxReleaseControl_(request,cfg)
      }
      if(request&&request.action==='ping'){
        store.rows('Companies')
        DriveApp.getFolderById(cfg.folder).getId()
      }
      const result=mxServe(store,request)
      if(result.ok&&request.action==='workspace'){
        result.data.release=mxReleaseStatus_()
        const props=PropertiesService.getScriptProperties()
        if(result.data.release.paired&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(request.client||'')&&props.getProperty('MX_LAST_CLIENT')!==request.client)
          props.setProperty('MX_LAST_CLIENT',request.client)
      }
      return result
    })
    return mxOutput_(response)
  }catch(e){
    return mxOutput_({ok:false,status:503,code:'google',error:'The Google workspace is unavailable. Check its permissions, sheet headers and Drive folder.'})
  }
}

// Only the bound Sheet shows this sidebar. The web endpoint does not route to owner functions.
function montxSetupPanel(){
  const html=HtmlService.createHtmlOutput(mxSetupMarkup_).setTitle('Company setup')
  SpreadsheetApp.getUi().showSidebar(html)
}
function montxCreateCompany(name){
  return mxInstall_(mxText(name,70,'your company name'),false,true)
}
function mxOwnerStore_(){
  const cfg=mxConfig_(),book=SpreadsheetApp.getActiveSpreadsheet()
  if(!cfg||!book||book.getId()!==cfg.book)throw Error('Open the original company Sheet.')
  return mxStore_(cfg,book)
}
function montxSetupState(){
  const cfg=mxConfig_()
  if(!cfg)return {ready:false}
  const store=mxOwnerStore_()
  const name=store.rows('Companies').find(c=>c.id==='a').name
  const sites=Array.from(mxRecords(store,{company:'a',sites:'*'}).current.values()).map(s=>({id:s.id,name:s.name}))
  const access={}
  for(const uid of ['supervisor','viewer'])access[uid]=String(mxMember(store,'a',uid).sites)
  const url=ScriptApp.getService().getUrl()||''
  return {ready:true,name,access,sites,folder:DriveApp.getFolderById(cfg.folder).getId(),
    script:ScriptApp.getScriptId(),url:url.endsWith('/exec')?url:''}
}
function montxAssignSites(uid,all,ids){
  const result=mxLocked_(function(){
    const store=mxOwnerStore_()
    if(!['supervisor','viewer'].includes(uid)||typeof all!=='boolean'||!Array.isArray(ids))throw Error('Check the account and site selection.')
    const member=mxMember(store,'a',uid)
    const {current}=mxRecords(store,{company:'a',sites:'*'})
    if(!all&&(!ids.length||!ids.every(id=>current.has(id))))throw Error('Choose at least one site or allow all sites.')
    store.update('Memberships',member,{sites:all?'*':[...new Set(ids)].join(',')})
    return true
  })
  if(result!==true)throw Error(result.error)
  return true
}

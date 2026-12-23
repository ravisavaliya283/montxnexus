// Install only in a separate, private master Sheet. No web app deployment.
const masterHeaders=['Company','Installation','Target version','Mode','Backend','Last client','Approved version','Health','Checked']
function onOpen(){
 SpreadsheetApp.getUi().createMenu('MontX releases')
  .addItem('Pair company','pairCompany')
  .addItem('Sync companies','syncCompanies')
  .addItem('Enable hourly sync','scheduleSync')
  .addItem('Stop hourly sync','stopSync')
  .addItem('Forget selected company','forgetCompany').addToUi()
}
function registry_(){
 const props=PropertiesService.getScriptProperties()
 const book=props.getProperty('MX_BOOK')?SpreadsheetApp.openById(props.getProperty('MX_BOOK')):SpreadsheetApp.getActiveSpreadsheet()
 if(!book||book.getOwner()?.getEmail()!==Session.getEffectiveUser().getEmail())throw Error('Only the master Sheet owner can manage companies.')
 props.setProperty('MX_BOOK',book.getId())
 let sheet=book.getSheetByName('MontX releases')
 if(!sheet){
  sheet=book.insertSheet('MontX releases')
  sheet.getRange(1,1,1,masterHeaders.length).setValues([masterHeaders]).setFontWeight('bold').setBackground('#25282D').setFontColor('#ffffff')
  sheet.setFrozenRows(1);sheet.setColumnWidths(1,9,150);sheet.setColumnWidth(2,305)
 }else if(JSON.stringify(sheet.getRange(1,1,1,9).getValues()[0])!==JSON.stringify(masterHeaders))throw Error('Check the master Sheet headings.')
 return sheet
}
function consult_(pair,action,installation,target){
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]{12,240}\/exec$/.test(pair.url)||!/^[a-f0-9]{64}$/.test(pair.key))throw Error('Invalid pairing details.')
 const r=UrlFetchApp.fetch(pair.url,{method:'post',contentType:'application/json',payload:JSON.stringify({action,installation,target,key:pair.key}),muteHttpExceptions:true})
 const result=JSON.parse(r.getContentText())
 if(!result.ok)throw Error('Check deployment and pairing.')
 const data=result.data
 if(!/^[0-9a-f-]{36}$/.test(data.installation)||installation&&data.installation!==installation)throw Error('Installation changed.')
 for(const value of [data.backend,data.seen,data.target])if(value!==''&&!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value))throw Error('Invalid version.')
 return data
}
function pairCompany(){
 const sheet=registry_(),ui=SpreadsheetApp.getUi()
 function prompt(label){
  const r=ui.prompt('Pair a company',label,ui.ButtonSet.OK_CANCEL)
  if(r.getSelectedButton()!==ui.Button.OK)throw Error('Pairing cancelled.')
  return r.getResponseText().trim()
 }
 const name=prompt('Company label')
 if(!name||/^[=+@'-]/.test(name)||name.length>120)throw Error('Check the label.')
 const pair={url:prompt('Company deployment URL ending in /exec'),key:prompt('Private pairing key from that company’s Sheet')}
 const info=consult_(pair,'releaseStatus')
 const ids=sheet.getDataRange().getValues().map(row=>row[1])
 const existing=ids.indexOf(info.installation)
 PropertiesService.getScriptProperties().setProperty('MX_PAIR_'+info.installation,JSON.stringify(pair))
 sheet.getRange(existing<0?ids.length+1:existing+1,1,1,9).setValues([[name,info.installation,info.target,'Monitor',info.backend,info.seen,info.target,'Paired',new Date()]])
}
function syncCompanies(){
 const sheet=registry_(),lock=LockService.getScriptLock()
 if(!lock.tryLock(1000))return
 try{
  const props=PropertiesService.getScriptProperties()
  const rows=sheet.getDataRange().getValues()
  for(let i=1;i<rows.length;i++){
   const [,id,version,mode]=rows[i]
   if(!id)continue
   let status
   try{
    if(!['Monitor','Auto','Hold'].includes(mode)||mode==='Auto'&&!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version))throw Error('Invalid release')
    const pair=JSON.parse(props.getProperty('MX_PAIR_'+id))
    const info=consult_(pair,mode==='Monitor'?'releaseStatus':'setRelease',id,mode==='Auto'?String(version):'')
    status=[info.backend,info.seen,info.target,info.protocol!=='montx-sheets-field-v4'?'Check backend':info.target&&info.target!==info.seen?'Awaiting client':'Healthy']
   }catch{status=['','','','Check pairing or settings']}
   sheet.getRange(i+1,5,1,5).setValues([[...status,new Date()]])
  }
 }finally{lock.releaseLock()}
}
function forgetCompany(){
 const sheet=registry_(),cell=sheet.getActiveCell()
 if(SpreadsheetApp.getActiveSheet().getSheetId()!==sheet.getSheetId()||!cell||cell.getRow()<=1)throw Error('Select a company row.')
 const id=sheet.getRange(cell.getRow(),2).getValue()
 if(!id)return
 const props=PropertiesService.getScriptProperties()
 const ui=SpreadsheetApp.getUi()
 if(ui.alert('Forget this pairing?', 'Revoke the key in the company Sheet too.',ui.ButtonSet.YES_NO)!==ui.Button.YES)return
 props.deleteProperty('MX_PAIR_'+id)
 sheet.getRange(cell.getRow(),4,1,6).setValues([['Monitor','','','','Unpaired',new Date()]])
}
function stopSync(){
 registry_()
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='syncCompanies').forEach(t=>ScriptApp.deleteTrigger(t))
}
function scheduleSync(){stopSync();ScriptApp.newTrigger('syncCompanies').timeBased().everyHours(1).create()}

// Company owner controls. Pairing is optional. Only this Sheet can issue or revoke a key.
const mxRelease='1.0.0'
function montxPairMaster(){
  const ui=SpreadsheetApp.getUi(),cfg=mxConfig_()
  if(!cfg||cfg.book!==SpreadsheetApp.getActiveSpreadsheet().getId())throw Error('Set up this company first.')
  const key=mxSecret_()
  const result=mxLocked_(function(){
    const props=PropertiesService.getScriptProperties()
    props.setProperty('MX_MASTER',mxHash_('master/'+key))
    props.setProperty('MX_TARGET','')
    return {ok:true}
  })
  if(!result.ok)throw Error(result.error)
  ui.alert('Pair with a master Sheet','Copy this private key into the owner’s master Sheet pairing prompt. It replaces the previous key.\n\n'+key,ui.ButtonSet.OK)
}
function montxUnpairMaster(){
  const result=mxLocked_(function(){
    const props=PropertiesService.getScriptProperties()
    props.setProperty('MX_MASTER','')
    props.setProperty('MX_TARGET','')
    return {ok:true}
  })
  if(!result.ok)throw Error(result.error)
}
function mxReleaseStatus_(){
  const props=PropertiesService.getScriptProperties()
  return {backend:mxRelease,target:props.getProperty('MX_TARGET')||'',paired:!!props.getProperty('MX_MASTER')}
}
function mxReleaseControl_(req,cfg){
  const props=PropertiesService.getScriptProperties()
  if(!/^[0-9a-f]{64}$/.test(req.key||'')||!mxEqual(props.getProperty('MX_MASTER'),mxHash_('master/'+req.key))){
    return {ok:false,status:403,code:'master',error:'Pair this company first.'}
  }
  if(req.action==='setRelease'){
    if(req.installation!==cfg.installation||typeof req.target!=='string'||(req.target!==''&&!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(req.target))){
      return {ok:false,status:400,code:'release',error:'Check installation and release.'}
    }
    props.setProperty('MX_TARGET',req.target)
  }
  return {ok:true,data:{...mxReleaseStatus_(),protocol:mxProtocol,installation:cfg.installation,seen:props.getProperty('MX_LAST_CLIENT')||''}}
}

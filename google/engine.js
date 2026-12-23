import {validMaps} from './classic.js'
import {operationsColumns,createSite,fieldRecords,saveField} from './operations.js'
// The installer and the temporary preview share the same record shapes and access checks.
// The Apps Script adapter below this file is the only persistent implementation.
export const mxProtocol = 'montx-sheets-field-v4'
export const mxColumns = {
  Companies: ['id','name'],
  Users: ['uid','login','name','verifier','recovery','generation','attempts','retryAt'],
  Memberships: ['company','uid','role','sites'],
  Devices: ['company','uid','id','browserHash','label','state','created','generation'],
  Sessions: ['company','uid','device','digest','expires','accountGeneration','deviceGeneration'],
  Sites: ['company','id','name','location','progress','prior','note','version','updatedAt','updatedBy','author','previous','operation','changeId','status','mapUrl'],
  ...operationsColumns
}
export function mxSeed(){
  const tables = {
    Companies:[{id:'a',name:'Aarav Projects'},{id:'b',name:'Saffron Infra'}],
    Users:[['admin','Ravi Shah'],['supervisor','Mehul Patel'],['viewer','Nisha Desai']].map(([login,name])=>
      ({login,uid:login,name,verifier:'',recovery:'',generation:1,attempts:0,retryAt:0})),
    Memberships:[{company:'a',uid:'admin',role:'admin',sites:'*'},{company:'b',uid:'admin',role:'admin',sites:'*'},
      {company:'a',uid:'supervisor',role:'supervisor',sites:'vinzol'},{company:'a',uid:'viewer',role:'viewer',sites:'*'}],
    Devices:[],Sessions:[],Sites:[],Vendors:[],Register:[]
  }
  const sites=[
    ['a','vinzol','Vinzol','Ahmedabad, Gujarat',82,74,'The slab for level eight is complete. Staircase shuttering is next.'],
    ['a','khambhat','Khambhat','Anand, Gujarat',64,56,'The east wing is ready for brickwork.'],
    ['b','petlad','Petlad','Anand, Gujarat',52,47,'The site team has started plinth work.'],
    ['b','kalika','Kalika Bhavani','Kheda, Gujarat',91,88,'Final plaster inspection is under way.']
  ]
  sites.forEach(([company,site,name,location,progress,prior,note],j)=>{
    tables.Sites.push({company,id:site,name,location,progress,prior,note,version:1,updatedAt:0,updatedBy:'',author:'',previous:'',operation:'',changeId:'',status:'active',mapUrl:''})
  })
  return tables
}

function mxFail(status,code,message){throw Object.assign(new Error(message),{status,code})}
function mxAssert(valid,message){if(!valid)mxFail(400,'input',message)}
function mxEqual(a,b){
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length||!a)return false
  let diff=0
  for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
  return diff===0
}
function mxText(value,max,title,empty){
  const text=typeof value==='string'?value.trim():''
  mxAssert((empty||text.length>0)&&text.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text),'Check '+title+' and try again.')
  return text
}
function mxFields(s){return {name:s.name,location:s.location,progress:s.progress,note:s.note,status:s.status,mapUrl:s.mapUrl||''}}
function mxSite(row){return Object.assign({id:row.id,company:row.company,prior:row.prior,version:row.version},mxFields(row))}
function mxHistory(row){
  return {id:row.changeId,site:row.id,name:row.author,version:row.version,created:row.updatedAt,previous:JSON.parse(row.previous),payload:mxFields(row)}
}
function mxMember(store,company,uid){
  const m=store.rows('Memberships').find(x=>x.company===company&&x.uid===uid)
  if(!m||!['admin','supervisor','viewer'].includes(m.role)||!store.rows('Companies').some(c=>c.id===company))
    mxFail(403,'membership','This account cannot open this company.')
  return m
}
function mxPassword(store,uid,proof){
  mxAssert(typeof proof==='string'&&/^[a-f0-9]{64}$/.test(proof),'Enter a valid password.')
  return store.hash('password/'+uid+'/'+proof)
}
function mxVerify(store,user,ok){
  if(!user)mxFail(401,'login','Check your username and credentials.')
  if(user.retryAt>store.now)mxFail(429,'locked','Too many attempts. Try again in five minutes.')
  if(!ok){
    const attempts=user.attempts+1
    store.update('Users',user,{attempts:attempts>=6?0:attempts,retryAt:attempts>=6?store.now+300:0})
    mxFail(401,'login','Check your username and credentials.')
  }
  if(user.attempts||user.retryAt)store.update('Users',user,{attempts:0,retryAt:0})
}
function mxSignIn(store,action,p,browserHash) {
  const login=mxText(p.login,60,'your username').toLowerCase()
  const user=store.rows('Users').find(u=>u.login===login)
  if(action==='recover'){
    const code=mxText(p.code,128,'your activation or recovery key')
    mxVerify(store,user,user&&mxEqual(user.recovery,store.hash('recovery/'+code)))
    store.update('Users',user,{verifier:mxPassword(store,user.uid,p.password),recovery:'',generation:user.generation+1})
    return {changed:true}
  }
  mxVerify(store,user,user&&mxEqual(user.verifier,mxPassword(store,user.uid,p.password)))
  const uid=user.uid,company=p.company
  mxMember(store,company,uid)
  const devices=store.rows('Devices').filter(d=>d.uid===uid&&d.company===company&&d.state!=='retired')
  let device=devices.find(d=>d.browserHash===browserHash)
  if(!device){
    const state=devices.length?'pending':'active'
    device={company,uid,id:store.id(),browserHash,label:mxText(p.label,80,'the device name'),state,created:store.now,generation:1}
    store.append('Devices',device)
  }
  if(device.state!=='active')mxFail(403,'device',device.state==='pending'?'This browser is waiting for admin approval.':'An admin has blocked this browser.')
  const token=store.secret()
  const row={uid,company,device:device.id,digest:store.hash('session/'+token),expires:store.now+(p.remember===true?604800:28800),
    accountGeneration:user.generation,deviceGeneration:device.generation}
  const expired=store.rows('Sessions').find(s=>s.expires<=store.now)
  if(expired)store.update('Sessions',expired,row)
  else store.append('Sessions',row)
  return {token,expires:row.expires}
}
function mxAuthenticate(store,token,browserHash){
  const invalid=()=>mxFail(401,'session','Your session has ended. Sign in again.')
  if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))invalid()
  const digest=store.hash('session/'+token)
  const session=store.rows('Sessions').find(s=>mxEqual(s.digest,digest))
  if(!session||session.expires<=store.now)invalid()
  const {uid,company}=session
  const user=store.rows('Users').find(u=>u.uid===uid)
  const device=store.rows('Devices').find(d=>d.company===company&&d.uid===uid&&d.id===session.device)
  if(!user||!device||device.state!=='active'||device.browserHash!==browserHash||
    user.generation!==session.accountGeneration||device.generation!==session.deviceGeneration)invalid()
  return {user,session,member:mxMember(store,company,uid)}
}
function mxRecords(store,member){
  const ids=String(member.sites).split(',').map(s=>s.trim())
  const allowed=(id)=>ids.includes('*')||ids.includes(id)
  const versions=store.rows('Sites').filter(row=>row.company===member.company&&allowed(row.id))
  const current=new Map()
  versions.forEach(row=>{
    const old=current.get(row.id)
    if(!old||row.version>old.version)current.set(row.id,row)
  })
  return {versions,current}
}
function mxSave(store,actor,p,current,versions){
  if(!['admin','supervisor'].includes(actor.member.role))mxFail(403,'write','You have read-only access.')
  const base=current.get(p.id)
  if(!base)mxFail(403,'site','This site is unavailable.')
  mxAssert(typeof p.op==='string'&&/^[0-9a-f-]{36}$/.test(p.op)&&Number.isInteger(p.version),'Invalid change ID or version.')
  const v=p.edit||{}
  mxAssert(Number.isInteger(v.progress)&&v.progress>=0&&v.progress<=100,'Choose progress between 0 and 100.')
  const status=v.status??base.status
  mxAssert(['active','paused'].includes(status),'Choose an active or paused site.')
  if(actor.member.role!=='admin'&&status!==base.status)mxFail(403,'site','Only an admin can pause or resume a site.')
  const mapUrl=mxText(v.mapUrl??base.mapUrl??'',1500,'the Google Maps link',true)
  mxAssert(validMaps(mapUrl),'Enter a valid Google Maps HTTPS link.')
  const edit={name:mxText(v.name,150,'the site name'),location:mxText(v.location,200,'the location'),progress:v.progress,note:mxText(v.note,300,'the note',true),status,mapUrl}
  const saved=versions.find(s=>s.operation===p.op)
  if(saved){
    if(saved.id!==base.id||saved.updatedBy!==actor.user.uid||saved.version!==p.version+1||JSON.stringify(mxFields(saved))!==JSON.stringify(edit))
      mxFail(409,'reused','That change ID has already been used. Review the latest site.')
    return {historyId:saved.changeId,version:saved.version,replayed:true}
  }
  mxAssert(!Array.from(current.values()).some(x=>x.id!==base.id&&x.name.trim().toLowerCase().replace(/\s+/g,' ')===edit.name.toLowerCase().replace(/\s+/g,' ')),'This site name is already in use.')
  if(base.version!==p.version)mxFail(409,'stale','Someone updated this site. Review the latest changes.')
  // One appended row is both the new version and the history entry.
  const row=Object.assign({},base,edit,{version:base.version+1,updatedAt:store.now,updatedBy:actor.user.uid,
    author:actor.user.name,previous:JSON.stringify(mxFields(base)),operation:p.op,changeId:store.id()})
  store.append('Sites',row)
  return {historyId:row.changeId,version:row.version,replayed:false}
}
function mxDevices(store,member){
  const users=store.rows('Users'), sessions=store.rows('Sessions')
  return store.rows('Devices').filter(d=>d.state!=='retired'&&d.company===member.company&&(member.role==='admin'||d.uid===member.uid)).map(d=>{
    const u=users.find(x=>x.uid===d.uid)
    const active=sessions.filter(s=>u&&s.company===d.company&&s.uid===d.uid&&s.device===d.id&&s.expires>store.now&&
      s.accountGeneration===u.generation&&s.deviceGeneration===d.generation).length
    return {id:d.id,uid:d.uid,name:u?u.name:'Former member',label:d.label,state:d.state,created:d.created,active}
  })
}
function mxAction(store,req){
  mxAssert(req&&req.protocol===mxProtocol,'This client needs the matching MontX Apps Script.')
  const action=req.action,p=req.payload||{}
  if(action==='ping')return {protocol:mxProtocol,installation:store.installation}
  mxAssert(req.installation===store.installation,'The connection has changed. Connect Google Sheets again.')
  mxAssert(typeof req.device==='string'&&/^[a-f0-9-]{36}$/.test(req.device),'This browser needs a valid device ID.')
  const browserHash=store.hash('browser/'+req.device)
  if(action==='login'||action==='recover')return mxSignIn(store,action,p,browserHash)
  const actor=mxAuthenticate(store,req.token,browserHash)
  const {session,user,member}=actor
  const {uid,company,role}=member
  if(action==='logout'){
    store.update('Sessions',session,{expires:0,digest:''})
    return {signedOut:true}
  }
  if(action==='release')return store.release?store.release():{target:''}
  if(action==='profile'){
    store.update('Users',user,{name:mxText(p.name,58,'your display name')})
    return {changed:true}
  }
  if(action==='password'){
    mxVerify(store,user,mxEqual(user.verifier,mxPassword(store,uid,p.current)))
    if(p.keyOnly===true){
      const key=store.secret()
      store.update('Users',user,{recovery:store.hash('recovery/'+key)})
      return {key}
    }
    store.update('Users',user,{verifier:mxPassword(store,uid,p.password),recovery:'',generation:user.generation+1})
    return {changed:true}
  }
  if(action==='device'){
    const d=store.rows('Devices').find(row=>row.state!=='retired'&&row.company===company&&row.id===p.id)
    if(!d||d.id===session.device||(role!=='admin'&&(d.uid!==uid||p.action==='approve')))
      mxFail(403,'device','You cannot change this device.')
    mxAssert(['approve','block','revoke'].includes(p.action),'Unknown device action.')
    store.update('Devices',d,{state:p.action==='block'?'blocked':p.action==='approve'?'active':d.state,generation:d.generation+1})
    return {changed:true}
  }
  if(!['resume','workspace','readSite','site','newSite','record','backup'].includes(action))mxFail(404,'action','Unknown request.')
  if(action==='backup'&&(role!=='admin'||member.sites!=='*'))mxFail(403,'backup','A company admin is required.')
  const {versions,current}=mxRecords(store,member)
  if(action==='resume')return {protocol:mxProtocol,person:{uid,company,role,device:session.device,expires:session.expires},sites:Array.from(current.keys())}
  if(action==='readSite'){
    if(!current.has(p.id))mxFail(403,'site','This site is unavailable.')
    return mxSite(current.get(p.id))
  }
  if(action==='site')return mxSave(store,actor,p,current,versions)
  if(action==='newSite')return createSite(store,actor,p,current,versions)
  const field=fieldRecords(store,actor,current)
  if(action==='record')return saveField(store,actor,current,p,field)
  const {entries,vendors}=field
  const sites=Array.from(current.values()).map(mxSite)
  const history=versions.filter(r=>r.version>1).sort((a,b)=>b.updatedAt-a.updatedAt||b.version-a.version).map(mxHistory)
  if(action==='backup')return store.backup({format:mxProtocol,created:store.now,company:store.rows('Companies').find(c=>c.id===company),sites,history,vendors,entries})
  const person={uid,company,login:user.login,name:user.name,role,device:session.device,expires:session.expires}
  return {protocol:mxProtocol,person,companyName:store.rows('Companies').find(c=>c.id===company).name,sites,entries,vendors,history:history.slice(0,50),devices:mxDevices(store,member)}
}
export function mxServe(store,request){
  try{return {ok:true,data:mxAction(store,request)}}
  catch(err){
    if(err.status&&err.code)return {ok:false,status:err.status,code:err.code,error:err.message}
    throw err
  }
}

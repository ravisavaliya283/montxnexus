import {useState,useRef,useEffect,type FormEvent} from 'react'
import {motion} from 'motion/react'
import {ArrowRight,Building2,ChevronDown,CircleHelp,LoaderCircle,KeyRound,FileSpreadsheet,Check,UserRound} from 'lucide-react'
import {type ThemeProps,Logo,Secret,Field,ErrorLine,hint,ThemeButton} from './shell'
import {OneFlow} from './one-flow'
import {Setup} from './google'
import {signIn,request,connected,readLocal,writeLocal} from '@/lib/client'
import {companies,roles,samplePassword,type Role} from '@/lib/model'
import {Segmented,EXPO} from '@/components/ui/corbel-sales-dashboard'
type LoginProps=ThemeProps&{notice:string;enter:()=>Promise<void>}
type Step='username'|'password'|'recover'
type Panel='setup'|'help'|'company'
const sampleKey='sample-company'

export default function Login({enter,dark,toggle,notice}:LoginProps){
 const [panel,open]=useState<Panel|null>(null)
 const [step,setStep]=useState<Step>('username')
 const [company,change]=useState(()=>connected?'a':companies.find(c=>c.id===readLocal(sampleKey))?.id??'a')
 const [preferenceError,report]=useState('')
 const [rememberCompany,prefer]=useState(()=>!connected&&readLocal(sampleKey)===company)
 const [user,name]=useState(connected?'':'admin'),[pass,password]=useState('')
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const [remember,stay]=useState(false),[message,info]=useState(notice),[code,setCode]=useState(''),[confirm,again]=useState('')
 const form=useRef<HTMLFormElement>(null),previous=useRef(step)
 const recover=step==='recover'
 const companyName=connected?'Connected company':companies.find(c=>c.id===company)!.name
 const choices=(company==='a'?['admin','supervisor','viewer']:['admin']) as Role[]
 useEffect(()=>{
  if(previous.current!==step){
   previous.current=step
   form.current?.querySelector<HTMLInputElement>('input:not([type=hidden])')?.focus()
  }
 },[step])
 function sample(r:string){name(r);warn('');info('')}
 function go(next:Step){
  if(busy)return
  open(null);warn('');stay(false);password('');setCode('');again('');info('');setStep(next)
 }
 function selectCompany(id:string){
  if(rememberCompany)writeLocal(sampleKey,id)
  change(id);sample('admin');go('username')
 }
 async function submit(e:FormEvent){
  e.preventDefault();if(busy)return
  const login=user.trim()
  if(!login){warn('Enter your username.');return}
  if(step==='username'){
   name(login);go('password')
   if(!connected&&choices.includes(login as Role))password(samplePassword)
   return
  }
  wait(true);warn('');info('')
  try{
   if(recover){
    if(pass!==confirm)throw Error('Both passwords must match.')
    await request('recover',{login,code,password:pass})
    password('');setCode('');again('');setStep('password');info('Password reset. Sign in with your new password.')
   }else{
    await signIn(company,login,pass,remember)
    await enter()
   }
  }catch(e){warn((e as Error).message)}
  finally{wait(false)}
 }
 return <main className="access-layout">
  <section className="access-stage" inert={!!panel}>
   <header className="access-header">
    <button disabled={busy} className="cb-btn iconround" type="button" aria-label="Sign-in help" title="Sign-in help" onClick={()=>open('help')}><CircleHelp size={19}/></button>
    <ThemeButton dark={dark} toggle={toggle}/>
   </header>
   <div className="login-core">
    <Logo dark={dark}/>
    <h1>{recover?(connected?'Set password':'Reset password'):step==='username'?'Welcome back':'Enter password'}</h1>
    <p className="login-intro">{recover?(connected?'Use your activation key or a recovery key.':'Use the single-use key from your account.'):step==='password'?connected?'Sign in to your workspace.':'Sign in to the sample workspace.':connected?'Enter your username to continue.':'Sample workspace · Changes reset on reload'}</p>
    {!recover&&<button className="company-switch" disabled={busy} type="button" aria-label={'Change company, '+companyName} onClick={()=>open(connected?'setup':'company')}>
     <Building2 size={16}/>{companyName}<ChevronDown size={15}/>
    </button>}
    <motion.form ref={form} key={step} onSubmit={submit} className="login-fields" initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{duration:.26,ease:EXPO}}>
     <fieldset disabled={busy} className="login-stack">
      {step==='username'?<>
       <div className="login-user">
        <UserRound size={18} aria-hidden/>
        <input className="cb-input" aria-label="Username" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={60} placeholder="Username" value={user} onChange={e=>sample(e.target.value)}/>
        <button className="cb-btn cb-btn-ink" type="submit" aria-label="Continue" title="Continue"><ArrowRight size={21}/></button>
       </div>
       {!connected&&choices.length>1&&<div className="demo-chooser">
        <p className="sample-label"><span/>Choose a sample role<span/></p>
        <Segmented label="Fill in a sample account" value={user} onChange={sample} items={choices.map(id=>({id,label:roles[id]}))}/>
       </div>}
      </>:<>
       {recover?<><Field label="Username"><input className="cb-input" name="username" required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={60} placeholder="Enter your username" value={user} onChange={e=>name(e.target.value)}/></Field>
        <Field label={connected?'Activation or recovery key':'Recovery key'}><input className="cb-input" required value={code} onChange={e=>setCode(e.target.value)} placeholder="Paste your single-use key" autoComplete="one-time-code"/></Field></>:
        <div className="login-identity"><input type="hidden" name="username" autoComplete="username" value={user}/><UserRound size={16}/><b>{user}</b><button type="button" className="link" onClick={()=>go('username')}>Change</button></div>}
       <Secret label={recover?'New password':'Password'} value={pass} set={password} auto={recover?'new-password':'current-password'} hint={recover?hint:undefined}/>
       {recover?<Secret label="Confirm password" value={confirm} set={again}/>:connected&&<label className="login-remember"><input type="checkbox" checked={remember} onChange={e=>stay(e.target.checked)}/>Keep me signed in</label>}
      </>}
      <ErrorLine error={error}/>
      {message&&<p className="cb-well rounded-xl p-3 text-sm" role="status">{message}</p>}
      {step!=='username'&&<button type="submit" className="cb-btn cb-btn-ink sign-button" disabled={busy} aria-busy={busy}>{busy?<><LoaderCircle className="animate-spin" size={18}/>{recover?'Resetting…':'Signing in…'}</>:recover?(connected?'Save password':'Reset password'):<>Sign in <ArrowRight size={17}/></>}</button>}
     </fieldset>
    </motion.form>
    <button type="button" className="login-recover" disabled={busy} onClick={()=>go(recover?'username':'recover')}>{recover?'Back to sign in':connected?'Set or reset password':'Forgot password?'}</button>
   </div>
   <footer className="access-foot">
    <span>{connected?'Using another company?':'Have a company account?'}</span>
    <button disabled={busy} type="button" onClick={()=>open('setup')}>{connected?'Change company':'Connect company'}</button>
   </footer>
  </section>
  {panel&&<OneFlow title={panel==='company'?'Change company':panel==='setup'?connected?'Google connection':'Connect Google Sheets':'Sign-in help'} close={()=>open(null)}>
   {panel==='company'?<div className="company-options">
    <p className="cb-muted">Sample companies</p>
    {companies.map(c=><button key={c.id} type="button" className="company-choice cb-well" aria-pressed={company===c.id} onClick={()=>selectCompany(c.id)}>
     <Building2 size={18}/><span>{c.name}</span>{company===c.id&&<Check size={18}/>}
    </button>)}
    <label className="login-remember"><input type="checkbox" checked={rememberCompany} onChange={e=>{
     const checked=e.target.checked
     if(writeLocal(sampleKey,checked?company:'')){prefer(checked);report('')}else report('Company preference could not be saved on this browser.')
    }}/>Remember company on this device</label>
    <ErrorLine error={preferenceError}/>
    <button type="button" className="cb-btn cb-btn-ink" onClick={()=>open('setup')}><FileSpreadsheet size={16}/>Connect Google Sheets</button>
   </div>:panel==='setup'?<Setup/>:
    <div className="help-body"><h3>{connected?'Use an activation key':'Try a sample account'}</h3>
    <p>{connected?'Use your test username and the matching key from setupMontX to set a password. Sign in with that password.':'Choose Aarav Projects, select a role, press the arrow and choose Sign in. Saffron Infra has a separate admin workspace. Reload to reset the sample.'}</p>
    <button className="cb-btn" onClick={()=>{open('setup')}}><FileSpreadsheet size={16}/>{connected?'Manage Google connection':'Connect Google Sheets'}</button>
    <p>Admins manage rates, finance and access. Supervisors record field work for assigned sites. Viewers have read-only access.</p>
    {connected&&<><h3>Using another device</h3><p>Your first browser enrols automatically. To approve another browser, sign in as admin on a trusted device, open Devices and approve the new browser. Then retry sign-in here.</p></>}
    <h3>Recover your password</h3><p>Use the one-time key you created under My account. If you are still signed in, you can replace an old key there. Please use test details only.</p>
    <button className="cb-btn cb-btn-ink" onClick={()=>{go('recover')}}><KeyRound size={16}/>Use a recovery key</button>
    <a className="cb-btn" href="/theme.html" target="_blank" rel="noreferrer">Original Corbel demo</a></div>
  }</OneFlow>}
 </main>
}

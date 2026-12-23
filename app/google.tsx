import {signal} from '@/lib/sync'
import {useDecision} from './one-flow'
import {useState,type FormEvent} from 'react'
import {CloudUpload,FileSpreadsheet,Download,Copy,Check,LoaderCircle,ExternalLink,HardDrive,Unplug} from 'lucide-react'
import {connectGoogle,connection,connected,request,resetConnection} from '@/lib/client'
import {ErrorLine,Field} from './shell'
import {Land} from '@/components/ui/corbel-sales-dashboard'
export function Setup(){
 const ask=useDecision()
 const [url,setURL]=useState(connection?.endpoint??''),[error,warn]=useState(''),[busy,setBusy]=useState(false),[copied,copy]=useState(false)
 async function submit(e:FormEvent){
  e.preventDefault()
  if(busy)return
  setBusy(true);warn('')
  try{await connectGoogle(url)}catch(e){warn((e as Error).message);setBusy(false)}
 }
 async function script(){
  try{
   const r=await fetch('/MontX-Code.gs.txt')
   const text=await r.text()
   if(!r.ok||!text.includes('function setupMontX()'))throw Error()
   await navigator.clipboard.writeText(text);copy(true);warn('')
  }catch{warn('Copy was unavailable. Download Code.gs and copy its contents from your editor.')}
 }
 return <>
  <div className="cb-well rounded-2xl p-4 flex gap-3 items-center">
   <span className="mx-google-emblem" aria-hidden="true"><FileSpreadsheet size={22}/></span>
   <div><b className="text-base">Google Sheets &amp; Drive</b><p className="text-sm cb-muted mt-1">Records in Sheets · Backups in Drive</p></div>
  </div>
  <form className="grid gap-3.5" onSubmit={submit}>
   <Field label="Apps Script web app URL"><input className="cb-input" type="url" required autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="https://script.google.com/macros/s/…/exec" value={url} onChange={e=>setURL(e.target.value)}/></Field>
   <p className="text-sm cb-muted">Connect only a deployment you control. This saves its address in this browser and reloads the page.</p>
   <ErrorLine error={error}/>
   <button className="cb-btn cb-btn-ink h-12" disabled={busy} aria-busy={busy}>{busy?<><LoaderCircle className="animate-spin" size={16}/>Checking Sheets and Drive…</>:connected?'Test and reconnect':'Test and connect'}</button>
   {connected&&<button type="button" className="cb-btn" disabled={busy} onClick={()=>{ask({prompt:'Forget this connection on this browser? Your Google data will stay in place.',apply:resetConnection})}}><Unplug size={16}/>Disconnect this browser</button>}
  </form>
  <section className="mx-steps">
   <h3 className="font-bold text-lg">First-time setup</h3>
   <ol>
    <li><b>Start with a blank sheet</b><p>Use a new, private Google Sheet for this review. Leave your existing company files untouched.</p>
     <a className="link inline-flex gap-2 items-center mt-2" href="https://sheets.new" target="_blank" rel="noreferrer">New Google Sheet<ExternalLink size={14}/></a></li>
    <li><b>Install the script</b><p>Open Extensions → Apps Script in that sheet. Replace the starter text in Code.gs and save. Reload the Sheet and choose <strong>MontX Nexus → Setup and site access</strong>. Allow access, enter your company name and press Create company and Drive folder. Save the keys privately.</p>
     <div className="flex flex-wrap gap-2 mt-3">
      <button type="button" onClick={script} className="cb-btn">{copied?<Check size={15}/>:<Copy size={15}/>}{copied?'Copied':'Copy script'}</button>
      <a className="cb-btn" href="/MontX-Code.gs.txt" download="Code.gs"><Download size={15}/>Code.gs</a>
     </div></li>
    <li><b>Deploy the web app</b><p>In the Sheet setup panel, open Apps Script and choose Deploy → New deployment → Web app. Execute as yourself. For this test, “Anyone” lets people reach the endpoint without signing in to Google. Keep the sheet and folder private. Return to the panel and select Check deployment. Use test data only.</p></li>
    <li><b>Activate your account</b><p>Paste the /exec URL above. After connecting, choose Set or reset password. Enter admin, the admin key and a new test password.</p></li>
   </ol>
  </section>
 </>
}
export function Storage({admin,toast}:{admin:boolean;toast:(s:string)=>void}){
 const [busy,set]=useState(false),[link,open]=useState(''),[error,warn]=useState('')
 async function backup(){
   if(busy)return
   set(true);warn('');open('')
   try{
    signal('Saving backup to Drive…')
    const r=await request<{url:string}>('backup',{})
    if(typeof r.url!=='string'||!/^https:\/\/drive\.google\.com\//.test(r.url))throw Error('Check the backup folder in Drive.')
    open(r.url);toast('Backup saved to Google Drive')
   }catch(e){warn((e as Error).message)}finally{signal('');set(false)}
 }
 return <Land i={1} className="cb-pane p-5 sm:p-7 grid gap-3">
  <h2 className="text-lg font-bold flex gap-2 items-center"><HardDrive size={19}/>{connected?'Google Sheets & Drive':'Sample preview'}</h2>
  <p className="cb-muted text-[15px]">{connected?'Records are stored in your connected Google Sheet. '+(admin?'Save a JSON copy of this company’s sites, vendors, attendance, stock and accounts to the owner’s Drive folder.':'Your admin manages backups in Drive.'):'Changes last in this tab until you reload. Sign out and choose Connect Google Sheets to save records and enable Drive backups.'}</p>
  {connected&&admin&&<><ErrorLine error={error}/><div className="flex flex-wrap gap-2">
   <button disabled={busy} className="cb-btn" onClick={backup}>{busy?<LoaderCircle className="animate-spin" size={16}/>:<CloudUpload size={16}/>}{busy?'Saving…':'Save backup to Drive'}</button>
   {link&&<a className="cb-btn cb-btn-ink" target="_blank" href={link} rel="noreferrer">View in Drive<ExternalLink size={15}/></a>}</div></>}
 </Land>
}

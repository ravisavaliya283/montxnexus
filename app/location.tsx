import {useState} from 'react'
import {ArrowUpRight,Check,Copy,MapPin,MessageCircle,Share2} from 'lucide-react'
import {validMaps} from '@/google/classic.js'
import type {Site} from '@/lib/model'
import {siteLocation,shareLocation} from '@/lib/location'
import {Field} from './shell'

export function MapField({value,set,address}:{value:string;set:(s:string)=>void;address:string}){
 const invalid=!validMaps(value.trim())
 const {url}=siteLocation({name:'',location:address,mapUrl:value})
 return <div className="map-field">
  <Field label="Google Maps link (optional)">
   <input type="url" className="cb-input" maxLength={1500} placeholder="https://maps.app.goo.gl/…" value={value}
    aria-invalid={invalid} onChange={e=>set(e.target.value)}/>
  </Field>
  {invalid?<small role="alert" className="form-issue">Paste a Google Maps link starting with https:// or clear this field.</small>:
   url?<a className="link" target="_blank" rel="noopener noreferrer" href={url}>{value.trim()?'Check map link':'Check address in Google Maps'} <ArrowUpRight size={14}/></a>:
   <small className="cb-muted">Add a pin to share the exact site entrance.</small>}
 </div>
}

export function LocationPanel({site}:{site:Site}){
 const {name,address,url,hasLink,whatsapp}=siteLocation(site)
 const [status,setStatus]=useState<'idle'|'copied'|'manual'|'unavailable'>('idle')
 const [busy,setBusy]=useState(false)
 const canShare=typeof navigator!=='undefined'&&typeof navigator.share==='function'
 async function copy(){
  try{await navigator.clipboard.writeText(url);setStatus('copied')}
  catch{setStatus('manual')}
 }
 async function share(){
  setBusy(true)
  const result=await shareLocation(site,data=>navigator.share(data))
  setStatus(result==='unavailable'?'unavailable':'idle')
  setBusy(false)
 }
 return <div className="location-panel">
  <div className="location-summary cb-well">
   <span className="pin-disc"><MapPin size={20}/></span>
   <div><h3>{name}</h3><p className="cb-muted">{address}</p></div>
  </div>
  {url?<>{!hasLink&&<p className="cb-muted">No map pin saved. This link searches Google Maps for the address. Check it before sharing.</p>}
   <a className="cb-btn cb-btn-ink" href={url} target="_blank" rel="noopener noreferrer">Open in Google Maps <ArrowUpRight size={17}/></a>
   <div className="location-options">
    <a className="cb-btn" href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>WhatsApp</a>
    <button type="button" className="cb-btn" onClick={copy}>{status==='copied'?<Check size={17}/>:<Copy size={17}/>}{status==='copied'?'Copied':'Copy link'}</button>
    {canShare&&<button type="button" className="cb-btn share-device" onClick={share} disabled={busy}><Share2 size={16}/>Share via other apps</button>}
   </div>
   <div role="status" className="share-feedback">
    {status==='copied'&&'Map link copied.'}
    {status==='unavailable'&&'Device sharing is unavailable. Try Copy link or WhatsApp.'}
    {status==='manual'&&<Field label="Select and copy this map link"><textarea className="cb-input" readOnly rows={3} value={url} onFocus={e=>e.target.select()}/></Field>}
   </div>
  </>:<p role="status">Add an address or a map link to share this site.</p>}
 </div>
}

export function SiteAddress({site}:{site:Site}){
 const {url,address}=siteLocation(site)
 return url?<a className="location-link" href={url} target="_blank" rel="noopener noreferrer"><MapPin size={15}/><span>{address||'Open in Google Maps'}</span></a>:null
}

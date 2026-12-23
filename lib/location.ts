import {validMaps} from '../google/classic.js'
import type {Site} from './model'

export type LocationSource=Pick<Site,'name'|'location'|'mapUrl'>

export function siteLocation(site:LocationSource){
 const name=site.name.trim(),address=site.location.trim(),saved=site.mapUrl?.trim()||''
 const hasLink=!!saved&&validMaps(saved)
 const url=hasLink?saved:address?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address):''
 const text=[name,address].filter(Boolean).join('\n')
 return {name,address,url,hasLink,text,
  whatsapp:url?'https://wa.me/?text='+encodeURIComponent(text+'\n'+url):''}
}

export async function shareLocation(site:LocationSource,send:(data:ShareData)=>Promise<void>){
 const {name,text,url}=siteLocation(site)
 if(!url)return 'unavailable'
 try{
  await send({title:name,text,url})
  return 'shared'
 }catch(error){
  return (error as {name?:string})?.name==='AbortError'?'cancelled':'unavailable'
 }
}

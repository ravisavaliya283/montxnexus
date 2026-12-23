import {type ReactNode,type MouseEvent,useState} from 'react'
import {Moon,Sun,Eye,EyeOff} from 'lucide-react'
import {cn} from '@/lib/utils'
export type ThemeProps={dark:boolean;toggle:(event:MouseEvent<HTMLButtonElement>)=>void}
export function Logo({dark}:{dark:boolean}){
 return <img width="141" height="43" className="mx-logo" src={dark?'/mx-dark-horizontal.png':'/mx-light-horizontal.png'} alt="MontX Nexus"/>
}
export function ThemeButton({dark,toggle}:ThemeProps){
 return <button className="cb-btn iconround" aria-label={dark?'Use light theme':'Use dark theme'} title={dark?'Light theme':'Dark theme'} onClick={toggle}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
}
export function ErrorLine({error}:{error:string}){return error?<div role="alert" className="mx-error">{error}</div>:null}
export function Secret({label,value,set,hint,auto='new-password',children}:{label:string;value:string;set:(s:string)=>void;hint?:string;auto?:string;children?:ReactNode}){
 const [show,setShow]=useState(false)
 return <div className="mx-field"><div className="flex items-center justify-between"><span>{label}</span>{children}</div>
 <div className="relative"><input aria-label={label} className="cb-input pr-12!" required type={show?'text':'password'} value={value} maxLength={128} placeholder={'Enter '+label.toLowerCase()} onChange={e=>set(e.target.value)} autoComplete={auto}/>
 <button type="button" className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-full cb-muted" onClick={()=>setShow(!show)} aria-label={(show?'Hide ':'Show ')+label.toLowerCase()}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
 {hint&&<small className="cb-muted">{hint}</small>}</div>
}
export function Field({label,children,className}:{label:string;children:ReactNode;className?:string}){return <label className={cn("mx-field",className)}><span>{label}</span>{children}</label>}
export const hint='Use 10–128 characters with uppercase, lowercase, a number and a symbol.'
export const time=(seconds:number)=>new Date(seconds*1000).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})+' IST'

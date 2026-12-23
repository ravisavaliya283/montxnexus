import {dayIST} from '../google/operations.js'
export type Role = 'admin' | 'supervisor' | 'viewer'
export const roles: Record<Role,string> = {admin:'Admin',supervisor:'Supervisor',viewer:'Viewer'}
export const companies=[{id:'a',name:'Aarav Projects'},{id:'b',name:'Saffron Infra'}]
export const YEAR=Number(dayIST().slice(0,4))
export const MONTH=Number(dayIST().slice(5,7))-1
export const samplePassword='Nexus!Demo26'
export type Person = { uid:string; company:string; login:string; name:string; role:Role; device:string; expires:number }
export type Site = {id:string; company:string; name:string; location:string; mapUrl:string; progress:number; prior:number; note:string; version:number; status:'active'|'paused'}
export type Edit = Pick<Site,'name'|'location'|'mapUrl'|'progress'|'note'|'status'>
export type Monthly = {site:string;period:string;labour:number;materials:number;equipment:number;other:number;days:number;hours:number;deliveries:number;shifts:number[][]}
export type HistoryItem={id:string;site:string;name:string;version:number;created:number;previous:Edit;payload:Edit}
export type Device={id:string;uid:string;name:string;label:string;state:'active'|'pending'|'blocked';created:number;active:number}
export type Data={protocol?:string;release?:{paired:boolean;target:string;backend:string};companyName:string;vendors:Vendor[];entries:Entry[];person:Person;sites:Site[];history:HistoryItem[];devices:Device[]}
export type Write={id:string;op:string;version:number;edit:Edit}
export function fields(s: Edit):Edit {return {name:s.name,location:s.location,mapUrl:s.mapUrl||'',progress:s.progress,note:s.note,status:s.status}}
export const companyName=(id:string)=>companies.find(c=>c.id===id)?.name??''
export const money=(v:number)=>'₹'+v.toLocaleString('en-IN',{maximumFractionDigits:2})
export const total=(m:Monthly)=>m.materials+m.labour+m.equipment+m.other
export type Trade='Labour'|'Supplier'|'Machinery'|'General'
export type Supply={material:string;variant:string;unit:string;since:string;rate:number|null}
export type Vendor={catalog?:Supply[];id:string;version:number;name:string;type:Trade;phone:string;description?:string;hasKarigar?:boolean;hasMajur?:boolean;jcbRate?:number;tractorRate?:number;sites:string[];karigar?:number;majur?:number;status:'active'|'inactive';author:string;created:number}
export type Kind='salary'|'attendance'|'request'|'receipt'|'use'|'waste'|'expense'|'payment'|'income'|'machine'
export type Operation=Kind|'newSite'|'vendor'
export type Entry={id:string;version:number;site:string;vendor:string;kind:Kind;date:string;title:string;note:string;quantity:number;unit:string;amount?:number;rate?:number;reference:string;link:string;created:number;author:string;
  detail:{stage?:string;expected?:string;reason?:string;events?:{stage:string;by:string;at:number}[];type?:'payment'|'withdrawal';payee?:string;start?:string;end?:string;start2?:string;end2?:string;minutes?:number;groupId?:string;
   variant?:string;stockVariant?:string;brand?:string;gross?:number;tare?:number;lines?:{size:string;qty:number;rate?:number|null}[];unpriced?:boolean;amounts?:number[];rates?:number[];karigar?:number[];majur?:number[];category?:string;vehicle?:string;inwardUnit?:string;mode?:string}}
export type Draft={variant?:string;supply?:Supply;kind:Operation;site?:string;vendor?:string;date?:string;entry?:Entry;editVendor?:Vendor;order?:Entry;title?:string;unit?:string}
export type Tab='overview'|'sites'|'attendance'|'vendors'|'materials'|'equipment'|'finance'|'activity'|'devices'|'account'
export type Launch=(draft:Draft)=>void
export type ViewProps={d:Data;scope:string;shareSite:(id:string)=>void;launch:Launch;go:(t:Tab,group?:string,date?:string,filter?:string)=>void;edit:(s:Site)=>void;filter:(id:string)=>void}

export const rupees=(amount:number)=>'₹'+amount.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
export const formatDays=(value:number)=>value.toLocaleString('en-IN',{maximumFractionDigits:2})

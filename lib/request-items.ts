import {loadItems,units} from '../google/operations.js'
import type {Data} from './model'

type Item={title:string;unit:string}
const defaults:Record<string,string[]>={
 Materials:['Cement','Steel','Sand','Grit','Kapachi','Metal','Rubble','Bricks'],
 Hardware:['Nails','Screws','Bolts','Hinges','Door handles','Locks','Washers','Binding wire'],
 Electrical:['Wire','Cable','Switches','Sockets','Conduit','MCB','LED lights','Junction boxes'],
 Plumbing:['PVC pipe','CPVC pipe','Elbows','Tees','Valves','Taps','Couplers','Water tank'],
 Tools:['Hammer','Shovel','Spanner','Drill','Measuring tape','Trowel','Pliers','Cutting disc'],
 Safety:['Helmet','Gloves','Safety shoes','Safety vest','Goggles','Harness','Dust mask','Barricade tape'],
 'Spare parts':['Oil filter','Air filter','Bearing','V-belt','Hydraulic hose','Seal kit','Tyre','Battery'],
 Equipment:['JCB','Tractor','Concrete mixer','Vibrator','Generator','Water pump','Compactor','Scaffolding'],
 Other:['Tarpaulin','Rope','Cleaning supplies','Drinking water','Broom','Bucket','Marker','Stationery']
}
export const materials=defaults.Materials
const clean=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ')
const unitGroups:Record<string,string[]>={
 Bags:['Cement'],Ton:['Steel','Sand','Grit','Kapachi','Metal','Rubble'],Box:['Screws','Washers'],
 Kg:['Nails','Binding wire'],m:['Wire','Cable','Conduit','PVC pipe','CPVC pipe','Hydraulic hose','Rope','Barricade tape'],
 Set:['Gloves','Safety shoes','Seal kit','Scaffolding','Cleaning supplies','Stationery'],L:['Drinking water']
}
export function itemUnit(title:string){
 return Object.keys(unitGroups).find(unit=>unitGroups[unit].some(item=>clean(item)===clean(title)))||'Nos.'
}
export function requestItems(d:Data,site:string,category:string):Item[]{
 const items=(defaults[category]||[]).map(title=>({title,unit:itemUnit(title)}))
 const seen=new Set(items.map(x=>clean(x.title)))
 const recent:Item[]=[]
 for(const e of d.entries){
  if(e.kind!=='request'||e.site!==site||e.detail.category!==category||!e.title.trim()||seen.has(clean(e.title))||['Cancelled','Rejected'].includes(e.detail.stage||''))continue
  const unit=e.detail.inwardUnit||e.unit
  recent.push({title:e.title,unit:units.includes(unit)?unit:itemUnit(e.title)})
  seen.add(clean(e.title))
  if(recent.length===3)break
 }
 return [...items,...recent]
}
const variants:Record<string,string[]>={cement:['OPC','PPC','PSC'],sand:['River Sand','M-Sand'],grit:['10 mm','20 mm'],kapachi:['10 mm','20 mm','40 mm']}
export function itemVariants(d:Data,site:string,title:string,date:string,unit:string){
 const values=new Map<string,string>()
 for(const v of d.vendors){
  if(v.type!=='Supplier'||v.status!=='active'||!v.sites.includes(site))continue
  for(const line of v.catalog||[]){
   if(line.since<=date&&line.unit===unit&&clean(line.material)===clean(title)&&line.variant.trim())values.set(clean(line.variant),line.variant)
  }
 }
 for(const variant of variants[clean(title)]||[])if(!values.has(clean(variant)))values.set(clean(variant),variant)
 return [...values.values()].slice(0,6)
}
export function requestRules(category:string,title:string,unit:string,qty:string){
 const load=category==='Materials'&&loadItems.includes(clean(title))
 const cement=clean(title)==='cement'
 const whole=load||['Nos.','Bags','Box','Set'].includes(unit)
 const n=Number(qty)
 const issue=!qty?'':!Number.isFinite(n)||n<=0||n>1e8?'Enter a quantity above 0 and up to 10,00,00,000.':
  whole&&!Number.isInteger(n)?'Enter a whole number of '+(load?'loads':unit)+'.':
  Number(n.toFixed(3))!==n?'Use up to three decimal places.':''
 return {load,cement,whole,issue,valid:!!title.trim()&&title.trim().length<=90&&!!qty&&!issue&&units.includes(unit)&&(!cement||unit==='Bags')}
}

import {Plus,Trash2} from 'lucide-react'
import {materialCost,netWeight} from '@/google/classic.js'
import {type Entry} from '@/lib/model'
import {Field} from './shell'
import {Select} from './classic'

const sizes=['8 mm','10 mm','12 mm','16 mm','20 mm','25 mm','32 mm']
const variants:Record<string,string[]>={sand:['River Sand','M-Sand','Other'],kapachi:['10 mm','20 mm','40 mm'],cement:['OPC','PPC','PSC']}
const blank=()=>({size:'',qty:'',rate:''})
export function inwardDraft(e?:Entry){
 return {variant:e?.detail.variant||'',brand:e?.detail.brand||'',weigh:!!e?.detail.gross,
  gross:String(e?.detail.gross??''),tare:String(e?.detail.tare??''),
  lines:e?.detail.lines?.map(l=>({size:l.size,qty:String(l.qty),rate:String(l.rate??'')}))||[blank()]}
}
type InwardState=ReturnType<typeof inwardDraft>
export function inwardValues(data:InwardState,name:string,unit:string,quantity:string,rate:string){
 const steel=name.toLowerCase().trim()==='steel'&&unit==='Ton'
 const weigh=!steel&&data.weigh&&unit==='Ton'
 const lines=steel?data.lines.map(l=>({size:l.size,qty:Number(l.qty),rate:l.rate===''?(rate===''?null:Number(rate)):Number(l.rate)})):undefined
 const qty=weigh?netWeight(+data.gross,+data.tare):Number(quantity)
 const price=rate===''?null:+rate
 const totals=materialCost(lines||[{qty,rate:price}])
 return {steel,weigh,totals,payload:{quantity:totals.quantity,rate:price,gross:weigh?+data.gross:undefined,tare:weigh?+data.tare:undefined,lines,variant:data.variant,brand:data.brand}}
}
export function Inward({data,set,values,name,unit,quantity,setQty,rate,setRate,existing,locked,supplier}:{
 locked:boolean;supplier:React.ReactNode;
 data:InwardState;set:(d:InwardState)=>void;values:ReturnType<typeof inwardValues>;name:string;unit:string;quantity:string;setQty:(s:string)=>void;rate:string;setRate:(s:string)=>void;existing?:Entry
}){
 const {steel,weigh}=values
 const patch=(next:Partial<InwardState>)=>set({...data,...next})
 const line=(index:number,next:Partial<ReturnType<typeof blank>>)=>patch({lines:data.lines.map((l,i)=>index===i?{...l,...next}:l)})
 const key=name.toLowerCase().trim()
 const step=['Nos.','Bags','Box','Set'].includes(unit)?'1':'.001'
 const num=(label:string,v:string,change:(s:string)=>void,step:string,optional=false,locked=false,min=optional?'0':step)=>
   <Field label={label}><input type="number" className="cb-input" inputMode="decimal" min={min} step={step} required={!optional} disabled={locked} placeholder={optional?'Unknown':'0'} value={v} onChange={e=>change(e.target.value)}/></Field>
 return <>
  {!existing&&<Field label="Material variant"><input className="cb-input" list="delivery-variants" maxLength={80} disabled={locked} value={data.variant} placeholder="Plain item" onChange={e=>patch({variant:e.target.value})}/><datalist id="delivery-variants">{variants[key]?.map(v=><option key={v}>{v}</option>)}</datalist></Field>}
  {!existing&&key==='cement'&&<Field label="Cement brand"><input className="cb-input" maxLength={80} value={data.brand} onChange={e=>patch({brand:e.target.value})}/></Field>}
  {supplier}
  {steel?<div className="work-part"><b>Steel diameter &amp; weight</b>
    {data.lines.map((l,i)=><div className="steel-row" key={i}>
     <Select label="Size" emptyLabel="Size" value={l.size} disabled={!!existing} options={sizes} change={size=>line(i,{size})}/>
     {num('Ton',l.qty,qty=>line(i,{qty}),'.001',false,!!existing)}
     {num('₹ / Ton',l.rate||rate,rate=>line(i,{rate}),'.01',!existing,existing?.detail.lines?.[i]?.rate!=null,'0')}
     {!existing&&data.lines.length>1&&<button type="button" aria-label={'Remove size '+(i+1)} className="cb-btn iconround" onClick={()=>patch({lines:data.lines.filter((_,j)=>i!==j)})}><Trash2 size={16}/></button>}
    </div>)}
    {!existing&&<button type="button" className="cb-btn" onClick={()=>patch({lines:[...data.lines,blank()]})}><Plus size={16}/>Add steel size</button>}
  </div>:<>
   {!existing&&unit==='Ton'&&<label className="choice-line"><input type="checkbox" checked={data.weigh} onChange={e=>patch({weigh:e.target.checked})}/>Calculate from gross and tare weight</label>}
   {!existing&&weigh&&<div className="form-split">{num('Gross weight (Ton)',data.gross,gross=>patch({gross}),'.001')}{num('Empty vehicle (Ton)',data.tare,tare=>patch({tare}),'.001',false,false,'0')}</div>}
   <div className="form-split">
    {num(unit==='Ton'?'Net weight (Ton) *':'Quantity ('+unit+') *',weigh?String(values.totals.quantity):quantity,setQty,step,false,!!existing||weigh)}
    {num('Purchase rate (₹ per unit)',rate,setRate,'.01',!existing,false,'0')}
   </div>
  </>}
  {!existing&&<small className="cb-muted">Leave an unknown rate blank. Add it from the saved delivery before settling the supplier balance.</small>}
 </>
}

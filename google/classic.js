// MontX V23 business rules, shared by the entry preview and the bound Sheet.
// Existing field records store half before full. The form presents full first.
export const classicShifts=[
  {index:1,label:'Full Day',hours:9,multiplier:1},
  {index:0,label:'Half Day',hours:4.5,multiplier:.5},
  {index:2,label:'Full & Half',hours:12,multiplier:1.5},
  {index:3,label:'Double',hours:15,multiplier:2}
]
export const salaryModes=['Cash','UPI / GPay','Bank Transfer','Cheque','Other']
export const expenseModes=['Cash','UPI / GPay','Bank Transfer','Cheque','Credit / Due','Other']
export const expenseTypes=['Materials','Transport','Equipment / Rent','Fuel','Food / Accommodation','Repairs / Maintenance','Utilities','Office / Admin','Safety / PPE','Other']
export const incomeTypes=['Client Payment','Project Advance','Milestone Payment','Reimbursement','Material Sale','Other Income','Office Transfer']
export function validMaps(url){
 return !url||/^https:\/\/(?:(?:www\.)?google\.com\/maps(?:[/?#]|$)|maps\.google\.com(?:[/?#]|$)|maps\.app\.goo\.gl\/|goo\.gl\/maps\/)[^\s\\<>]*$/i.test(url)
}
export function labourLine(group,rate=0){
 const count=group[0]+group[1]+group[2]+group[3]
 const shiftDays=classicShifts.reduce((sum,s)=>sum+group[s.index]*s.multiplier,0)
 const hours=group[4]*group[5]
 const shift=count?shiftDays/count:1
 return {count,shift,shiftDays,hours,workers:count+group[4],days:shiftDays+hours/9,amount:count*shift*rate+hours*rate/9}
}
export function payroll(entries,labourIds,period){
 const rows=new Map()
 for(const e of entries){
  const month=e.date.slice(0,7)
  if(month>period||!labourIds.includes(e.vendor)||!['attendance','salary','payment'].includes(e.kind))continue
  const key=JSON.stringify([e.site,e.vendor])
  if(!rows.has(key))rows.set(key,{site:e.site,vendor:e.vendor,opening:0,karigar:0,majur:0,hours:0,earned:0,withdrawn:0,paid:0,balance:0})
  const r=rows.get(key),amount=Math.round(e.amount*100)
  if(month<period)r.opening+=e.kind==='attendance'?amount:-amount
  else if(e.kind==='attendance'){
    const a=labourLine(e.detail.karigar),b=labourLine(e.detail.majur)
    r.karigar+=a.shiftDays;r.majur+=b.shiftDays;r.hours+=a.hours+b.hours
    r.earned+=amount
  }else if(e.detail.type==='withdrawal')r.withdrawn+=amount
  else r.paid+=amount
 }
 return Array.from(rows.values()).filter(r=>r.opening||r.earned||r.withdrawn||r.paid||r.karigar||r.majur||r.hours).map(r=>{
   r.balance=r.opening+r.earned-r.withdrawn-r.paid
   for(const k of ['opening','earned','withdrawn','paid','balance'])r[k]/=100
   return r
 })
}
// Original V23 equipmentCost formula. A second interval contributes its own working minutes.
export function equipmentCost(type,rate,start='',end='',start2='',end2='',quantity=1){
 if(!Number.isFinite(rate)||rate<0||rate>1e8)throw Error('Set a valid equipment rate in Vendors.')
 if(type==='Tractor'){
  if(start||end||start2||end2)throw Error('Tractor uses a daily rate.')
  if(!Number.isInteger(quantity)||quantity<1||quantity>10000)throw Error('Enter a whole tractor count from 1 to 10,000.')
  return {minutes:0,amount:Math.round(rate*quantity*100)/100}
 }
 if(type!=='JCB'||quantity!==1)throw Error('Choose one JCB.')
 function mins(t){
  if(typeof t!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Enter valid start and end times.')
  return Number(t.slice(0,2))*60+Number(t.slice(3))
 }
 function session(from,to){
  const a=mins(from),b=mins(to)
  if(b<=a)throw Error('End time must be after start time.')
  return [a,b]
 }
 const sessions=[session(start,end)]
 if(start2||end2){
  if(!start2||!end2)throw Error('Enter both times for session 2.')
  const second=session(start2,end2)
  if(second[0]<sessions[0][1])throw Error('Session 2 overlaps or precedes session 1.')
  sessions.push(second)
 }
 const minutes=sessions.reduce((n,[a,b])=>n+b-a-Math.max(0,Math.min(b,840)-Math.max(a,780)),0)
 if(minutes<=0)throw Error('No billable work time.')
 return {minutes,amount:Math.round(minutes*rate/60*100)/100}
}
export function netWeight(gross,tare){return Math.round((gross-tare)*1000)/1000}
export function materialCost(lines){
 const quantity=Math.round(lines.reduce((s,l)=>s+l.qty,0)*1000)/1000
 const unpriced=lines.some(l=>l.rate==null)
 const amount=lines.reduce((s,l)=>s+(l.rate==null?0:Math.round(l.qty*l.rate*100)),0)/100
 return {quantity,unpriced,amount}
}

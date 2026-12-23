import {dayIST,saveField,fieldRecords} from '../google/operations.js'
// These synthetic rows live only in the disconnected preview. Use the actual validation/calculation path.
export function seedOperations(store:{rows:(name:string)=>any[];id:()=>string;now:number}){
  for(const company of ['a','b']){
    const member={company,uid:'admin',role:'admin',sites:'*'}
    const actor={user:{name:'Ravi Shah',uid:'admin'},member}
    const current=new Map(store.rows('Sites').filter(x=>x.company===company).map(x=>[x.id,x]))
    const sites=[...current.keys()]
    const [site,second]=sites
    function add(kind:string,data:object,days=0){
      const date=dayIST(store.now*1000-days*86400000)
      const clock={...store,now:store.now-days*86400}
      return saveField(clock,actor,current,{kind,site,date,op:store.id(),...data},fieldRecords(clock,actor,current)).id
    }
    const labour=add('vendor',{name:'Patel Civil Works',sites,type:'Labour',karigar:950,majur:650,status:'active'},18)
    const secondLabour=add('vendor',{name:'Shivam Contractors',sites:[second],type:'Labour',karigar:900,majur:600,status:'active'},17)
    const materials=add('vendor',{name:'Shreeji Traders',sites,type:'Supplier',status:'active',
      catalog:[{material:'Cement',variant:'',unit:'Bags',rate:365,since:'2020-01-01'},{material:'Sand',variant:'',unit:'Ton',rate:650,since:'2020-01-01'}]},15)
    const digger=add('vendor',{name:'Krishna Earthmovers',sites,type:'Machinery',jcbRate:1100,tractorRate:1500,status:'active'},13)
    const now=new Date(dayIST())
    for(let i=1;i<=12;i++){
      const date=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,10))
      const days=Math.round((now.getTime()-date.getTime())/86400000)
      // Closed historical sample records supply real comparisons without changing open balances.
      const karigar=[42,37,60,33,48,25,40,30,35,27,22,30][i-1]
      const majur=karigar+37
      const bags=[87,69,80,89,68,53,62,58,49,46,53,69][i-1]
      const hours=[7,5,3,6,5,4,3,5,2,3,4,2][i-1]
      add('attendance',{vendor:labour,karigar:[0,karigar,0,0,0,0],majur:[0,majur,0,0,0,0]},days)
      add('payment',{vendor:labour,amount:karigar*950+majur*650,mode:'Bank'},days)
      add('receipt',{title:'Cement',unit:'Bags',vehicle:'GJ 01 AX 2406',vendor:materials,quantity:bags,rate:365,reference:'HIST-'+i},days)
      add('use',{title:'Cement',unit:'Bags',quantity:bags},days)
      add('payment',{vendor:materials,amount:bags*365,mode:'Bank'},days)
      add('machine',{equipment:{jcb:{vendor:digger,start:'08:00',end:String(8+hours+(hours>5?1:0))+':00'}}},days)
      add('payment',{vendor:digger,amount:hours*1100,mode:'Bank'},days)
      add('expense',{title:'Site logistics',category:'Transport',mode:'Bank',amount:[74500,103000,115900,64500,97500,58700,80400,110600,73800,69500,52400,44000][i-1]},days)
      add('expense',{site:second,title:'Equipment rental',category:'Rent',mode:'Bank',amount:Math.round((15-i)*3650)},days)
    }
    add('income',{amount:280000,title:'Client instalment',mode:'Bank'},10)
    for(let i=7;i>=1;i--){
      add('attendance',{vendor:labour,karigar:[0,6+i%4,1,0,0,0],majur:[1,9+i%5,0,0,0,0]},i)
    }
    add('payment',{vendor:labour,amount:45000,mode:'Bank'},4)
    add('expense',{title:'Diesel for site generator',category:'Fuel',amount:3500,mode:'UPI'},3)
    const order=add('request',{title:'Cement',unit:'Bags',quantity:150,category:'Materials'},2)
    for(const [index,stage] of ['Acknowledged','Ordered','Dispatched'].entries())add('flow',{stage,version:index+1,id:order,vendor:materials,expected:dayIST(),vehicle:'GJ 01 AX 2406'},2)
    add('receipt',{vehicle:'GJ 01 AX 2406',link:order,quantity:100,rate:365,vendor:materials,reference:'CH-018'},1)
    add('use',{title:'Cement',unit:'Bags',quantity:26},1)
    add('machine',{equipment:{jcb:{vendor:digger,start:'08:00',end:'13:00',start2:'14:00',end2:'14:30'}}},1)
    add('request',{site:second,title:'Sand',quantity:3,inwardUnit:'Ton',category:'Materials'},1)
    add('attendance',{site:second,vendor:secondLabour,karigar:[1,7,0,0,0,0],majur:[2,12,0,0,0,0]})
  }
}

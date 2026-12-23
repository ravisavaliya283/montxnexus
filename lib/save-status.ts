import type {snapshot} from './sync'

type State=ReturnType<typeof snapshot>
type Status={label:string;tone:'ok'|'busy'|'waiting'|'error'|'sample';description:string}

export function saveStatus(s:State,connected:boolean):Status{
 const count=s.list.length
 const review=s.list.some(job=>job.issue)
 if(s.activity)return {tone:'busy',label:s.activity,description:'Please keep this tab open.'}
 if(connected&&s.offline)return {tone:'waiting',label:count?'Waiting for internet':'No internet',
  description:review?'Keep this tab open. Some entries need review when you reconnect.':count?'Keep this tab open. Pending saves will retry when you reconnect.':'You are viewing the last available data.'}
 if(review)return {tone:'error',label:'Review needed',description:'Some entries could not be saved. Check the details below before retrying.'}
 if(count)return {tone:'waiting',label:count===1?'1 pending save':count+' pending saves',description:'Keep this tab open. We’ll try again automatically.'}
 if(s.problem)return {tone:'error',label:'Update failed',description:'The latest records could not be loaded. Check your connection and try again.'}
 if(!connected)return {tone:'sample',label:'Sample mode',description:'Sample changes last until you reload or sign out.'}
 if(!s.last)return {tone:'busy',label:'Checking…',description:'Checking for the latest records.'}
 return {tone:'ok',label:'All changes saved',description:'No entries are waiting to be saved.'}
}

export const updateEvery=60_000
export function canAutoUpdate(s:State,visible:boolean,editing:boolean){
 return visible&&!editing&&!s.activity&&!s.offline&&!s.list.some(job=>!job.issue)
}

import {useLayoutEffect,useRef,type KeyboardEvent,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {PillTabs,Segmented} from '@/components/ui/corbel-sales-dashboard'

// Keep the selected item visible without moving the register's vertical scroll.
function Strip({value,children,glass=false}:{value:string;children:ReactNode;glass?:boolean}){
 const root=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  const host=root.current!
  const scroller=glass?host.querySelector('nav')!:host
  const track=scroller.firstElementChild!
  const edges=()=>{
   const left=scroller.scrollLeft>1
   const right=scroller.scrollWidth-scroller.clientWidth-scroller.scrollLeft>1
   host.dataset.fade=left&&right?'both':left?'left':right?'right':'none'
  }
  const reveal=()=>{
   const item=scroller.querySelector<HTMLElement>('button[aria-current="page"],button[aria-pressed="true"]')
   if(!item)return
   const frame=scroller.getBoundingClientRect(),selected=item.getBoundingClientRect()
   const diff=selected.left<frame.left+18?selected.left-frame.left-18:
    selected.right>frame.right-18?selected.right-frame.right+18:0
   if(diff)scroller.scrollLeft+=diff
   edges()
  }
  reveal()
  const resize=new ResizeObserver(reveal)
  resize.observe(scroller)
  resize.observe(track)
  scroller.addEventListener('scroll',edges,{passive:true})
  return ()=>{resize.disconnect();scroller.removeEventListener('scroll',edges)}
 },[value,glass])
 function navigate(e:KeyboardEvent<HTMLDivElement>){
  if(!glass||e.altKey||e.ctrlKey||e.metaKey)return
  const buttons=Array.from(e.currentTarget.querySelectorAll('button'))
  const i=buttons.indexOf(e.target as HTMLButtonElement)
  if(i<0)return
  const index=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowRight'?(i+1)%buttons.length:e.key==='ArrowLeft'?(i+buttons.length-1)%buttons.length:-1
  if(index<0)return
  e.preventDefault()
  buttons[index].focus({preventScroll:true})
  buttons[index].click()
 }
 return <div ref={root} onKeyDown={navigate} className={'section-strip cb-noscroll '+(glass?'section-glass':'section-filter')}>{children}</div>
}
type Item={id:string;label:string;count?:number;sr?:string}
export function SectionMenu({host,label,items,value,select}:{host?:HTMLElement|null;label:string;items:Item[];value:string;select:(v:string)=>void}){
 const menu=<Strip glass value={value}>
  <PillTabs variant="glass" label={label} items={items} value={value} onSelect={select}/>
 </Strip>
 return host?createPortal(menu,host):menu
}
export function FilterTabs({label,options,value,select,counts}:{label:string;options:string[];value:string;select:(v:string)=>void;counts?:Record<string,number>}){
 return <Strip value={value}>
  <Segmented label={label} items={options.map(id=>({id,label:id}))} value={value} onChange={select} counts={counts}/>
 </Strip>
}

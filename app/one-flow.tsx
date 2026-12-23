import {motion,useIsPresent,useReducedMotion} from 'motion/react'
import {createContext,useContext,useLayoutEffect,useState,useRef,type ReactNode} from 'react'
import {X} from 'lucide-react'
import {SyncLine} from './sync'
type Choice={prompt:string;apply:()=>void}
const Decision=createContext<(choice:Choice)=>void>(()=>{})
const Question=createContext<{choice:Choice|null;answer:(accept:boolean)=>void}|null>(null)
export function useDecision(){return useContext(Decision)}
export function Decisions({children}:{children:ReactNode}){
 const [choice,ask]=useState<Choice|null>(null)
 function answer(yes:boolean){ask(null);if(yes)choice?.apply()}
 const inside=!!choice&&!!document.querySelector('dialog[open]:not(.question-only)')
 return <Decision.Provider value={ask}><Question.Provider value={{choice,answer}}>
  {children}
  {choice&&!inside&&<OneFlow questionOnly title="Confirm" close={()=>answer(false)}/>}
 </Question.Provider></Decision.Provider>
}
export function OneFlow({title,close,children,wide=false,questionOnly=false,anchor=false,statusPanel=false}:{
 title:string;close:()=>void;children?:ReactNode;wide?:boolean;questionOnly?:boolean;anchor?:boolean;statusPanel?:boolean
}){
 const present=useIsPresent(),reduce=useReducedMotion()
 const ref=useRef<HTMLDialogElement>(null)
 const current=useContext(Question),choice=current?.choice
 const trigger=useRef(document.activeElement as HTMLElement|null)
 const leave=()=>choice?current?.answer(false):close()
 useLayoutEffect(()=>{
  const el=ref.current!,prior=document.body.style.overflow
  document.body.style.overflow='hidden'
  el.showModal()
  return ()=>{el.close();document.body.style.overflow=prior;trigger.current?.focus({preventScroll:true})}
 },[])
 useLayoutEffect(()=>{
  const el=ref.current!
  el.querySelector('.cb-scroll')?.scrollTo(0,0)
  ;(el.querySelector<HTMLElement>(choice?'.keep':'.flow-close'))?.focus({preventScroll:true})
  function position(){
   const rect=trigger.current?.getBoundingClientRect()
   if(!anchor||!rect?.width||innerWidth<=760||el.offsetHeight>innerHeight-48){el.style.removeProperty('margin');return}
   const left=Math.max(16,Math.min(rect.right-el.offsetWidth,innerWidth-el.offsetWidth-16))
   const top=rect.bottom+10+el.offsetHeight<=innerHeight-16?rect.bottom+10:Math.max(16,Math.min(rect.top-10-el.offsetHeight,innerHeight-el.offsetHeight-16))
   el.style.margin=top+'px 0 0 '+left+'px'
  }
  const observer=new ResizeObserver(position)
  observer.observe(el);window.addEventListener('resize',position);position()
  return ()=>{observer.disconnect();window.removeEventListener('resize',position)}
 },[choice,title,anchor])
 return <motion.dialog ref={ref} inert={!present} data-leaving={!present} initial={false}
  exit={{opacity:0,y:reduce?0:6,transition:{duration:reduce?0:.13,ease:'easeIn'}}} className={'classic-modal cb-float '+(wide?'wide':'compact')+(questionOnly?' question-only':'')+(statusPanel?' status-panel':'')} aria-labelledby="flow-title" onCancel={e=>{e.preventDefault();leave()}} onClick={e=>{
  if(e.target!==ref.current)return
  const rect=ref.current.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)leave()
 }}>
  <header><h2 id="flow-title">{choice?'Confirm':title}</h2><button className="cb-btn iconround flow-close" type="button" aria-label="Close" onClick={leave}><X size={19}/></button></header>
  {!statusPanel&&<SyncLine/>}
  {choice&&<div className="decision"><p>{choice.prompt}</p><div className="row-buttons justify-end">
   <button type="button" className="cb-btn keep" onClick={()=>current?.answer(false)}>Go back</button>
   <button type="button" className="cb-btn cb-btn-ink" onClick={()=>current?.answer(true)}>Confirm</button>
  </div></div>}
  <div className={'classic-body cb-scroll'+(wide?'':' flow-content')} hidden={!!choice}>{children}</div>
 </motion.dialog>
}

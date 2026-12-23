import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {siteLocation,shareLocation} from '../lib/location.ts'
import {LocationPanel,MapField} from '../app/location.tsx'
import {Sites} from '../app/registers.tsx'
import {SiteEditor} from '../app/records.tsx'
import Dashboard from '../app/dashboard.tsx'
import {dashboardData} from '../lib/notifications.ts'
import {fields} from '../lib/model.ts'

const site={name:'Tower A & B',location:'Gate #4, અમદાવાદ + West',mapUrl:'https://maps.app.goo.gl/xyz?foo=1&bar=2',id:'v1',company:'a',progress:82,prior:77,version:1,note:'Private note',status:'active'}
const render=(component,props)=>renderToStaticMarkup(createElement(component,props))

test('saved map link and WhatsApp draft use only the public location fields',async()=>{
 const loc=siteLocation(site)
 assert.equal(loc.url,site.mapUrl)
 const intent=new URL(loc.whatsapp)
 assert.equal(intent.origin,'https://wa.me')
 assert.equal(intent.searchParams.get('text'),[site.name,site.location,site.mapUrl].join('\n'))
 let sent
 assert.equal(await shareLocation(site,async data=>{sent=data}),'shared')
 assert.deepEqual(sent,{title:site.name,text:site.name+'\n'+site.location,url:site.mapUrl})
 assert.doesNotMatch(render(LocationPanel,{site}),/Private note|82%/)
})
test('address fallback safely encodes non-English addresses and rejects untrusted map hosts',()=>{
 for(const mapUrl of ['',undefined,'javascript:alert(1)','https://maps.google.com.example.com/a','https://google.com/mapsx','https://maps.app.goo.gl@evil.test/']){
  const loc=siteLocation({...site,mapUrl})
  assert.equal(loc.hasLink,false)
  assert.equal(new URL(loc.url).origin,'https://www.google.com')
  assert.equal(new URL(loc.url).searchParams.get('query'),site.location)
 }
 assert.match(render(LocationPanel,{site:{...site,mapUrl:''}}),/No map pin saved/)
 assert.match(render(MapField,{value:'https://invalid.example',address:site.location}),/role="alert"/)
})
test('cancelled sharing does not trigger another send and missing locations are unavailable',async()=>{
 let calls=0
 assert.equal(await shareLocation(site,async()=>{calls++;throw new DOMException('Cancel','AbortError')}),'cancelled')
 assert.equal(await shareLocation({...site,location:'',mapUrl:''},async()=>{calls++}),'unavailable')
 assert.equal(calls,1)
 assert.equal(await shareLocation(site,async()=>{throw Error('Unsupported')}),'unavailable')
})
test('dashboard, site cards and editor retain scope and remove completion controls',()=>{
 for(const role of ['admin','supervisor','viewer']){
  const d={person:{role},sites:[site],vendors:[],entries:[],devices:[]}
  const summary=dashboardData(d,'all','2026-12-23')
  const cards=render(Sites,{d})
  const dashboard=render(Dashboard,{d,scope:'all',summary,inbox:{items:[]}})
  for(const markup of [cards,dashboard]){
   assert.match(markup,/Share location for Tower A &amp; B/)
   assert.doesNotMatch(markup,/Site progress|completion|82%/i)
  }
  assert.equal((dashboard.match(/<article/g)||[]).length,4)
  if(role==='viewer')assert.doesNotMatch(cards,/Add new site|Edit site|Total cost/)
  const edit=render(SiteEditor,{site,d})
  assert.doesNotMatch(edit,/type="range"|Progress/)
  assert.equal(fields(site).progress,82)
 }
})

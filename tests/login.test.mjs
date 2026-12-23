import test from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import Login from '../app/login.tsx'

const view=dark=>renderToStaticMarkup(createElement(Login,{dark,notice:'Session expired',enter:async()=>{},toggle:()=>{}}))
test('both themes start with a username step, sample roles and recovery',()=>{
 for(const dark of [false,true]){
  const html=view(dark)
  assert.match(html,/aria-label="Username"/)
  assert.match(html,/aria-label="Continue"/)
  assert.match(html,/Forgot password/)
  assert.match(html,/Change company, Aarav Projects/)
  assert.match(html,/Supervisor/)
  assert.match(html,/Session expired/)
  assert.match(html,dark?/mx-dark-horizontal/:/mx-light-horizontal/)
  assert.doesNotMatch(html,/type="password"|crane.webp|Apps Script web app URL/)
 }
})
test('remembered sample company cannot inject a company or offer unavailable roles',()=>{
 try{
  globalThis.localStorage={getItem:key=>key.endsWith('sample-company')?'b':null}
  const html=view(false)
  assert.match(html,/Saffron Infra/)
  assert.doesNotMatch(html,/Supervisor|Viewer/)
  globalThis.localStorage={getItem:()=> 'unknown'}
  assert.match(view(true),/Aarav Projects/)
 }finally{delete globalThis.localStorage}
})

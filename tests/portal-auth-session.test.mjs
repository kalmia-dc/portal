import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import * as lifecycle from '../portal-lifecycle-model.mjs';
import {watchLaborBoundary} from '../labor-access-watch.mjs';
import * as diagnostics from '../portal-auth-diagnostic.mjs';

for(const stopBy of ['member','lifecycle','onboarding','initial-onboarding','auth-absent','auth-changed','read-permission','read-network','read-unknown','verify-denied','verify-changed'])test('real auth enforces '+stopBy+' restriction',async()=>{
  const store=new Map(),listeners=new Map();let signouts=0,cleared=0,lastCard='',notifyAuth;
  const raw={staffId:'tanaka',name:'田中',role:'staff',active:true};
  const user={uid:'u',email:'test@example.test',providerData:[{providerId:'google.com'}],getIdToken:async()=>'test-token'};
  const elements=new Map();
  const el=()=>({append(){},replaceChildren(){},setAttribute(){},addEventListener(){},remove(){elements.delete('portal-auth-overlay')},set innerHTML(value){lastCard=value},set id(value){elements.set(value,this)}});
  const storage={setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  const page={style:{visibility:''},inert:false,value:'未保存の入力'};
  const document={addEventListener(){},removeEventListener(){},title:'test',head:el(),body:{children:[page],append(){},replaceChildren(){cleared++}},createElement:el,getElementById:id=>elements.get(id),querySelectorAll:()=>[]};
  let serverResolve, redirect;
  const href='https://kalmia-dc.github.io/portal/task-manager.html';
  const context=vm.createContext({document,sessionStorage:storage,localStorage:storage,window:{addEventListener(){},removeEventListener(){},dispatchEvent(){}},CustomEvent:class{},location:{href,pathname:new URL(href).pathname,replace(path){redirect=path},reload(){throw Error('Unexpected reload')},assign(){}},console,setTimeout,clearTimeout,URL,AbortController,fetch:url=>url.includes('/onboardingAccess/')?Promise.resolve({ok:true,json:async()=>stopBy==='initial-onboarding'?{pending:true}:null}):new Promise(resolve=>{serverResolve=resolve})});
  const auth={getAuth:()=>({}),GoogleAuthProvider:class{},browserLocalPersistence:'local',getRedirectResult:async()=>null,
    onAuthStateChanged:(a,fn)=>{notifyAuth=fn;queueMicrotask(()=>fn(user));return()=>{}},setPersistence:async()=>{},signInWithPopup:async()=>{},signInWithRedirect:async()=>{},signOut:async()=>{signouts++}};
  const database={getDatabase:()=>({}),get:async path=>{if(path.startsWith('.info/'))throw Error('Invalid token in path');return {val:()=>path.startsWith('staffLifecycle')?null:raw}} ,ref:(db,path)=>path,serverTimestamp:()=>123,update:async()=>{},onValue:(path,next,error,options)=>{if(options?.onlyOnce){queueMicrotask(()=>next({val:()=>0}));return()=>{}}listeners.set(path,{next,error});return()=>{}}};
  const synthetic=exports=>new vm.SyntheticModule(Object.keys(exports),function(){for(const [key,value] of Object.entries(exports))this.setExport(key,value)},{context});
  const authModule=synthetic(auth),dbModule=synthetic(database),lifecycleModule=synthetic(lifecycle);
  const functionsModule=synthetic({getFunctions:()=>({}),httpsCallable:()=>async()=>{}});
  const diagnosticsModule=synthetic(diagnostics);
  const watcher=new vm.SourceTextModule(fs.readFileSync(new URL('../portal-session-watch.mjs',import.meta.url),'utf8'),{context});
  await watcher.link(id=>id.endsWith('portal-auth-diagnostic.mjs')?diagnosticsModule:undefined);
  const server=new vm.SourceTextModule(fs.readFileSync(new URL('../portal-server-profile.mjs',import.meta.url),'utf8'),{context});
  await server.link(id=>id.endsWith('portal-auth-diagnostic.mjs')?diagnosticsModule:undefined);
  const entry=new vm.SourceTextModule(fs.readFileSync(new URL('../portal-auth.js',import.meta.url),'utf8'),{context,initializeImportMeta(meta){meta.url='https://kalmia-dc.github.io/portal/portal-auth.js'}});
  const boundary=synthetic({watchLaborBoundary:options=>watchLaborBoundary({...options,schedule:(fn,ms)=>{const timer=setTimeout(fn,ms);timer.unref();return timer;}})});
  await entry.link(id=>id.endsWith('portal-auth-diagnostic.mjs')?diagnosticsModule:id.endsWith('labor-access-watch.mjs')?boundary:id.endsWith('firebase-auth.js')?authModule:id.endsWith('firebase-database.js')?dbModule:id.endsWith('firebase-functions.js')?functionsModule:id.endsWith('portal-server-profile.mjs')?server:id.endsWith('portal-lifecycle-model.mjs')?lifecycleModule:watcher);
  await entry.evaluate();
  const loading=entry.namespace.startPortalAuth({options:{databaseURL:'https://demo.firebasedatabase.app'}},{});
  if(stopBy==='initial-onboarding') {
    await new Promise(setImmediate);
    assert.equal(redirect,'/portal/staff-onboarding.html');
    assert.equal(store.has('portalUser'),false);
    return;
  }
  const profile=await loading;
  assert.equal(profile.staffId,'tanaka');assert.ok(store.has('portalUser'));
  if(stopBy==='onboarding') {
    listeners.get('onboardingAccess/u').next({val:()=>({pending:true})});
    assert.equal(redirect,'/portal/staff-onboarding.html');
    assert.equal(store.has('portalUser'),false);
    return;
  }
  listeners.get('portalAccess/users/u').next({val:()=>raw});listeners.get('staffLifecycle/tanaka').next({val:()=>null});
  listeners.get('.info/connected').next({val:()=>false});
  assert.equal(signouts,0);assert.equal(page.inert,true);assert.equal(page.style.visibility,'hidden');assert.match(lastCard,/CONNECTION_LOST/);
  listeners.get('.info/connected').next({val:()=>true});
  assert.equal(signouts,0);assert.equal(page.inert,true);
  await new Promise(setImmediate);
  serverResolve({status:200,ok:true,json:async()=>raw});await new Promise(setImmediate);
  serverResolve({status:200,ok:true,json:async()=>null});await new Promise(setImmediate);
  assert.equal(signouts,0);assert.equal(page.inert,false);assert.equal(page.style.visibility,'');assert.equal(page.value,'未保存の入力');
  const expected={member:'PROFILE_CHANGED',lifecycle:'PROFILE_CHANGED','auth-absent':'AUTH_ABSENT','auth-changed':'AUTH_CHANGED','read-permission':'PERMISSION_DENIED','read-network':'NETWORK_UNAVAILABLE','read-unknown':'READ_FAILED','verify-denied':'ACCESS_DENIED','verify-changed':'PROFILE_CHANGED'};
  if(stopBy==='member')listeners.get('portalAccess/users/u').next({val:()=>({...raw,active:false})});
  else if(stopBy==='lifecycle')listeners.get('staffLifecycle/tanaka').next({val:()=>({state:'stopped'})});
  else if(stopBy==='auth-absent')notifyAuth(null);
  else if(stopBy==='auth-changed')notifyAuth({...user,uid:'different-secret-uid'});
  else if(stopBy.startsWith('read-'))listeners.get('portalAccess/users/u').error({code:stopBy==='read-permission'?'permission-denied':stopBy==='read-network'?'network-request-failed':'unexpected-secret-code',message:'private raw error'});
  else {
    listeners.get('.info/connected').next({val:()=>false});
    listeners.get('.info/connected').next({val:()=>true});await new Promise(setImmediate);
    serverResolve(stopBy==='verify-denied'?{status:403,ok:false}:{status:200,ok:true,json:async()=>({...raw,active:false})});
    await new Promise(setImmediate);
    if(stopBy==='verify-changed'){serverResolve({status:200,ok:true,json:async()=>null});await new Promise(setImmediate);}
  }
  assert.match(lastCard,new RegExp(expected[stopBy]+' \\| [0-9:T.-]+\\+09:00 \\| task-manager.html'));
  assert.doesNotMatch(lastCard,/test@example.test|test-token|private raw error|different-secret-uid|unexpected-secret-code/);
  const d=entry.namespace.authNoticeDetails('secret-reason','/portal/secret-filename.html',new Date('2026-12-31T00:00:00Z'));
  assert.equal(d.code,'UNCLASSIFIED');assert.equal(d.page,'portal');assert.equal(d.timestamp,'2026-12-31T09:00:00.000+09:00');
  assert.equal(store.has('portalUser'),false);assert.equal(context.window.portalAuth,undefined);
  assert.equal(cleared,1);assert.equal(signouts,1);assert.ok(elements.has('portal-auth-overlay'));
});

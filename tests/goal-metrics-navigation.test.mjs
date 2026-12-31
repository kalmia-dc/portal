import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveMetricsView,configureMetricsNavigation} from '../goal-metrics-navigation.mjs';

test('effective mode tracks rendered page, requested input, and permissions',()=>{
  for(const requested of [null,'goals','input','analysis','unknown']){
    assert.equal(resolveMetricsView('goals',requested,true),'goals');
    assert.equal(resolveMetricsView('goals',requested,false),'goals');
    assert.equal(resolveMetricsView('private',requested,true),requested==='input'?'input':'analysis');
    assert.equal(resolveMetricsView('private',requested,false),'goals');
  }
});

test('navigation state, visible analysis and original query remain consistent',()=>{
  const element=()=>({attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v},append(x){this.children.push(x)},remove(){}});
  for(const page of ['goals','private'])for(const query of ['', '?view=input','?view=analysis','?view=unknown','?view=goals','?embedded=1&view=input','?month=2026-10&item=%E5%88%9D%E8%A8%BA&view=input'])for(const manager of [true,false]){
    const analysis=element(),breakEven=element(),head=element();let nav=null;
    globalThis.location={search:query};
    globalThis.document={createElement:element,head,body:{classList:{add(){}},querySelector:()=>({after(x){nav=x}})},querySelector:s=>s==='.analysis-panel'&&page==='private'?analysis:s==='.break-even-panel'&&page==='goals'?breakEven:null};
    const profile={portalRole:manager?'admin':'staff',staffId:manager?'sugihira':'staff-fixture'};
    const params=new URLSearchParams(query),view=resolveMetricsView(page,params.get('view'),manager);
    configureMetricsNavigation(profile,{add(){}},page);
    if(params.get('embedded')==='1')assert.equal(nav,null);
    else{
      const links=nav.children,active=links.filter(l=>l.attrs['aria-current']==='page');
      assert.equal(links.length,manager?3:1);
      assert.equal(active.length,1);assert.ok(active[0].href.endsWith('#'+view));
      for(const link of links){const href=new URL(link.href,'https://fixture.test/');assert.equal(href.searchParams.has('view'),false);assert.equal(href.searchParams.has('embedded'),false);for(const k of ['month','item'])assert.equal(href.searchParams.get(k),params.get(k));}
    }
    if(page==='private')assert.equal('hidden' in analysis.attrs,view==='input');
    if(page==='goals')assert.equal('hidden' in breakEven.attrs,!manager);
  }
  delete globalThis.location;delete globalThis.document;
});

test('both real HTML entry points explicitly select their page type and refresh module cache',()=>{
  for(const [file,page] of [['goal-manager.html','goals'],['private-metrics.html','private']]){
    const html=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    assert.ok(html.includes("configureMetricsNavigation(authenticatedProfile,pageLifecycle,'"+page+"');"));
    assert.match(html,/goal-metrics-navigation\.mjs\?v=20261231-1/);
  }
});
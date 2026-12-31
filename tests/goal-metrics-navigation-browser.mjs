import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.METRICS_PLAYWRIGHT||'playwright');
const base='http://127.0.0.1:10675';
const paths=new Set(['goal-metrics.html','goal-metrics-shell.mjs','goal-manager.html','private-metrics.html','goal-metrics-navigation.mjs','goal-metrics-model.mjs','portal-page-lifecycle.mjs','portal-person-display.mjs','portal-staff-usage.mjs','portal-staff-usage.js','portal-business-roster.mjs','portal-default-staff.mjs','portal-lifecycle-model.mjs','portal-common.css','portal-common.js']);
const dbModule=`
export const getDatabase=()=>({}), ref=(db,path='')=>path;
const read=p=>{(window.fixtureReads??=[]).push(p);return {val:()=>p==='.info/connected'?true:{}}};
export const get=async p=>read(p),onValue=(p,fn)=>{queueMicrotask(()=>fn(read(p)));return ()=>{}};
const forbidden=()=>{throw Error('fixture writes prohibited')};
export const push=forbidden,set=forbidden,remove=forbidden,update=forbidden;
`;
const browser=await chromium.launch({executablePath:process.env.METRICS_CHROME,headless:true});
let passed=0;
try{
  for(const width of [1280,390,320])for(const manager of [true,false]){
    const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
    const seen=[];
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url()),file=u.pathname.slice(1);
      if(u.hostname==='www.gstatic.com'&&file.endsWith('firebase-app.js'))return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'text/javascript',body:'export const initializeApp=()=>({});'});
      if(u.hostname==='www.gstatic.com'&&file.endsWith('firebase-database.js'))return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'text/javascript',body:dbModule});
      if(u.origin!==base)return route.abort();
      if(file==='portal-auth.js')return route.fulfill({contentType:'text/javascript',body:'export async function startPortalAuth(){return '+JSON.stringify({uid:'fixture',staffId:manager?'sugihira':'fixture-staff',portalRole:manager?'admin':'staff',isAdmin:manager,name:'Fixture'})+';}'});
      if(!paths.has(file)&&!/^portal-[a-z-]+\.(?:js|mjs)$/.test(file)){console.log('unserved',file);return route.fulfill({status:404});}
      return route.fulfill({contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':'text/javascript; charset=utf-8',
        body:await readFile(new URL('../'+file,import.meta.url))});
    });
    const page=await context.newPage(); page.on('pageerror',e=>(seen.push(e.message),console.log('PAGEERROR',e.message)));page.setDefaultTimeout(6000);
    const active=page.locator('.metrics-navigation [aria-current=page]');
    const go=async(path,view,analysis)=>{
      await page.goto(base+'/'+path);await active.waitFor();
      assert.equal(await active.count(),1);
      assert.ok((await active.getAttribute('href')).endsWith('#'+view));
      if(analysis!==undefined)assert.equal(await page.locator('.analysis-panel').isVisible(),analysis);
      assert.equal(await page.locator('.metrics-navigation a').count(),manager?3:1);
      ++passed;
    };
    if(manager){
      await go('goal-metrics.html#goals','goals');
      await go('goal-metrics.html#analysis','analysis',true);
      await go('private-metrics.html','analysis',true);
      await go('private-metrics.html?view=analysis','analysis',true);
      await go('private-metrics.html?view=unknown','analysis',true);
      await go('private-metrics.html?view=goals','analysis',true);
      await go('private-metrics.html?view=input','input',false);
      await go('goal-manager.html?view=analysis','goals');
      await go('goal-metrics.html?month=2026-10&item='+encodeURIComponent('自費率')+'#input','input',false);
      assert.equal(await page.locator('#monthFilter').inputValue(),'2026-10');
      await page.locator('.summary-actions button.primary').click();
      assert.equal(await page.locator('#fItem').inputValue(),'保険点数');
      await page.locator('#metricModal .icon-btn').click();
      await page.locator('.metrics-navigation a[href$="#analysis"]').click();await active.waitFor();
      await page.waitForURL('**/private-metrics.html?**view=analysis');
      assert.ok((await active.getAttribute('href')).endsWith('#analysis'));
      await page.goBack();await active.waitFor();
      assert.ok((await active.getAttribute('href')).endsWith('#input'));
      await page.reload();await active.waitFor();assert.ok((await active.getAttribute('href')).endsWith('#input'));
      await page.goto(base+'/private-metrics.html?embedded=1&view=input');await page.locator('body.metrics-embedded').waitFor();
      assert.equal(await page.locator('.metrics-navigation').count(),0);assert.equal(await page.locator('.analysis-panel').isVisible(),false);++passed;
      await go('private-metrics.html','analysis',true);
      await page.evaluate(()=>window.dispatchEvent(new Event('portalAccessLost')));
      assert.equal(await page.locator('.metrics-navigation').count(),0);
      assert.equal(await page.locator('main').evaluate(el=>el.children.length),0);++passed;
    }else{
      await go('goal-metrics.html#input','goals');assert.equal(await page.locator('.break-even-panel').isVisible(),false);
      assert.ok(!(await page.evaluate(()=>window.fixtureReads??=[])).includes('privateMetrics'));
      await go('goal-metrics.html#analysis','goals');
      await go('private-metrics.html','goals',false);
      assert.ok(!(await page.evaluate(()=>window.fixtureReads??=[])).includes('privateMetrics'));
      assert.equal(await page.locator('#modeBadge').textContent(),'閲覧不可');
    }
    assert.deepEqual(seen,[]);console.log('PASS',width,manager?'admin':'staff');
    await context.close();
  }
  console.log('PASS fixture entry cases:',passed);
}finally{await browser.close();}
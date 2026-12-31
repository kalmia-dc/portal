import {canManage} from './goal-metrics-model.mjs?v=20261023-1';
export function resolveMetricsView(page,requestedView,manager) {
  return page==='private'&&manager?(requestedView==='input'?'input':'analysis'):'goals';
}
export function configureMetricsNavigation(profile,life,page) {
  const params=new URLSearchParams(location.search),embedded=params.get('embedded')==='1',manager=canManage(profile);
  const view=resolveMetricsView(page,params.get('view'),manager);
  if(embedded){document.body.classList.add('metrics-embedded');}
  else{
    const nav=document.createElement('nav');nav.className='metrics-navigation';nav.setAttribute('aria-label','目標・実績');
    for(const [linkView,label] of [['goals','目標と実績'],...(manager?[['input','月次入力'],['analysis','経営分析']]:[])]){
      const link=document.createElement('a');link.textContent=label;const query=new URLSearchParams(location.search);query.delete('embedded');query.delete('view');link.href='./goal-metrics.html?'+query+'#'+linkView;if(view===linkView)link.setAttribute('aria-current','page');nav.append(link);
    }
    document.body.querySelector('header')?.after(nav);
  }
  if(view==='input')document.querySelector('.analysis-panel')?.setAttribute('hidden','');
  if(!manager)document.querySelector('.break-even-panel')?.setAttribute('hidden','');
  const style=document.createElement('style');
  style.textContent='.metrics-navigation{display:flex;gap:16px;padding:12px 22px;background:#fff}.metrics-navigation a{color:#176b4b;font-weight:bold}.metrics-navigation a[aria-current=page]{text-decoration:none;border-bottom:3px solid #176b4b}.metrics-embedded>header{display:none}[hidden]{display:none!important}';
  document.head.append(style);
  life.add(()=>{document.querySelector('main')?.replaceChildren();document.querySelectorAll('.modal-backdrop').forEach(el=>el.remove());document.querySelector('.metrics-navigation')?.remove();});
}


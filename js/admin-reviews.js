(() => {
  'use strict';
  const by = id => document.getElementById(id);
  const dashboard = by('dashboardView'), list = by('reviewList'), notice = by('reviewNotice'), filter = by('reviewEvent'), refresh = by('reviewRefresh');
  if (!dashboard || !list) return;
  const tabs = [...document.querySelectorAll('#reviewStatuses button')];
  const links = [...dashboard.querySelectorAll('.admin-rail nav a')];
  const labels = {pending:'На проверке', published:'Опубликован', hidden:'Скрыт'};
  const titles = {'dabro-2026-12-03':'Музыкальный вечер «ДаБро»', project:'О проекте'};
  const counters = {pending:'reviewCountPending', published:'reviewCountPublished', hidden:'reviewCountHidden'};
  const select = 'id,display_name,event_slug,body,status,created_at,updated_at,reviewed_at';
  const dateFormatter = new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Moscow'});
  let rows = null, state = 'all', generation = 0, patching = false;
  const active = () => !dashboard.classList.contains('hidden');
  function node(tag, cls, value) {const el=document.createElement(tag);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el;}
  function message(value='',error=false){notice.textContent=value;notice.dataset.error=String(error);}
  function render() {
    const eventRows=(rows||[]).filter(r=>!filter.value||r.event_slug===filter.value);
    for(const [key,id] of Object.entries(counters))by(id).textContent=rows?String(eventRows.filter(r=>r.status===key).length):'—';
    for(const button of tabs)button.setAttribute('aria-pressed',String(button.dataset.status===state));
    list.replaceChildren();
    if(!rows)return;
    const visible=eventRows.filter(r=>state==='all'||r.status===state);
    if(!visible.length){list.append(node('p','review-empty',rows.length?'Нет отзывов с такими фильтрами.':'Пока нет отзывов.'));return;}
    for(const r of visible){
      const card=node('article','review-item'), left=node('div'), head=node('div','review-item-head'), actions=node('div','review-actions');
      const badge=node('span','review-badge',Object.hasOwn(labels,r.status)?labels[r.status]:'Неизвестный статус');badge.dataset.state=r.status;
      const date=new Date(r.created_at), sub=[Object.hasOwn(titles,r.event_slug)?titles[r.event_slug]:'',Number.isNaN(date.getTime())?'':dateFormatter.format(date)].filter(Boolean).join(' · ');
      head.append(node('strong','',r.display_name||'Гость'),badge);left.append(head,node('small','',sub),node('p','',r.body||''));
      for(const [target,label,cl] of [['published','Опубликовать',' review-action-primary'],['hidden','Скрыть','']]){
        if(r.status===target||!Object.hasOwn(labels,r.status))continue;
        const b=node('button','secondary-btn'+cl,label);b.type='button';b.disabled=patching;
        b.addEventListener('click',()=>void moderate(r.id,target));actions.append(b);
      }
      card.append(left,actions);list.append(card);
    }
  }
  async function load(){
    if(!active()||patching)return;
    const ticket=++generation;refresh.disabled=true;message('Загружаем отзывы…');
    try{
      const session=await ensureSession();if(!session?.access_token)throw Error('Missing session');
      const data=[];const step=100;
      for(let offset=0;;offset+=step){
        if(!active()||ticket!==generation)return;
        const page=await restGet('/rest/v1/event_reviews?'+new URLSearchParams({select,order:'created_at.desc,id.desc',limit:String(step),offset:String(offset)}),session.access_token);
        if(!Array.isArray(page))throw Error('Invalid response');data.push(...page);if(page.length<step)break;
      }
      if(ticket!==generation||!active())return;
      rows=data;render();message();
    }catch{if(ticket===generation&&active())message('Не удалось загрузить отзывы. Проверьте подключение и доступ, затем обновите список.',true);}
    finally{if(ticket===generation)refresh.disabled=false;}
  }
  async function moderate(id,target){
    if(!active()||patching||refresh.disabled||!['published','hidden'].includes(target))return;
    const ticket=generation;patching=true;refresh.disabled=true;
    const shouldFocus=list.contains(document.activeElement);
    list.querySelectorAll('button').forEach(x=>x.disabled=true);
    message(target==='published'?'Публикуем отзыв…':'Скрываем отзыв…');
    try{
      const session=await ensureSession();if(!session?.access_token)throw Error('Missing session');
      const query=new URLSearchParams({id:'eq.'+id,select});
      const response=await fetch(SUPABASE_URL+'/rest/v1/event_reviews?'+query,{method:'PATCH',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({status:target})});
      const data=await response.json().catch(()=>null);
      if(!response.ok||!Array.isArray(data)||data.length!==1||data[0].id!==id||data[0].status!==target)throw Error('Status not confirmed');
      if(!active()||ticket!==generation)return;
      rows=(rows||[]).map(r=>r.id===id?data[0]:r);
      message(target==='published'?'Отзыв опубликован.':'Отзыв скрыт с сайта.');
    }catch{if(active()&&ticket===generation)message('Не удалось подтвердить изменение статуса. Обновите список и попробуйте снова.',true);}
    finally{patching=false;if(active()&&ticket===generation){refresh.disabled=false;render();if(shouldFocus)tabs.find(b=>b.dataset.status===state)?.focus();}else if(active())void load();}
  }
  function applyHash(){const hash=location.hash||'#admin-overview';for(const a of links){if(a.hash===hash)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');}if(hash==='#admin-archive')by('admin-archive').open=true;}
  links.find(a=>a.hash==='#admin-archive')?.addEventListener('click',()=>{by('admin-archive').open=true;});
  addEventListener('hashchange',applyHash);refresh.addEventListener('click',load);by('refreshButton')?.addEventListener('click',load);filter.addEventListener('change',render);
  tabs.forEach(b=>b.addEventListener('click',()=>{state=b.dataset.status;render();}));
  let prior;function verifyView(){const now=active();if(now===prior)return;prior=now;if(now){applyHash();void load();}else{++generation;rows=null;state='all';filter.selectedIndex=0;message();render();}}
  new MutationObserver(verifyView).observe(dashboard,{attributes:true,attributeFilter:['class']});
  applyHash();verifyView();
})();

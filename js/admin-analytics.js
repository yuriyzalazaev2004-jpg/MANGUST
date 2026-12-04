(() => {
  'use strict';
  const dashboard = document.getElementById('dashboardView');
  const list = document.getElementById('siteVisitList');
  const today = document.getElementById('siteVisitToday');
  const status = document.getElementById('siteVisitStatus');
  if (!dashboard || !list || !today || !status) return;
  const date = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'});
  const number = new Intl.NumberFormat('ru-RU');
  let generation = 0;
  let wasVisible = false;
  const text = (tag, what='') => { const a=document.createElement(tag);a.textContent=what;return a; };
  const visible = () => !dashboard.classList.contains('hidden');
  async function load() {
    if (!visible()) return;
    const run=++generation;
    status.textContent='Загружаем статистику…';
    try {
      const s=await ensureSession();
      if(!s?.access_token) throw new Error('Missing session');
      const response=await fetch(SUPABASE_URL+'/rest/v1/rpc/get_site_visits',{
        method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},
        body:'{}',cache:'no-store'
      });
      if(!response.ok) throw new Error('Statistics unavailable');
      const data=await response.json();
      if(!Array.isArray(data)||data.length!==7||data.some(x=>!/^\d{4}-\d{2}-\d{2}$/.test(x.visit_day)||!Number.isSafeInteger(Number(x.visitors))||Number(x.visitors)<0))throw new Error('Unexpected statistics shape');
      if(!visible()||run!==generation)return;
      const rows=data.sort((a,b)=>a.visit_day.localeCompare(b.visit_day,'en')).map(x=>({...x,visitors:Number(x.visitors)}));
      const peak=Math.max(1,...rows.map(x=>x.visitors));
      today.textContent=number.format(rows.at(-1).visitors);
      list.replaceChildren(...rows.map(x=>{
        const item=text('li');const day=text('time',date.format(new Date(x.visit_day+'T12:00:00Z')));day.dateTime=x.visit_day;
        const bar=text('span');bar.className='analytics-bar';bar.setAttribute('aria-hidden','true');
        const fill=text('i');fill.style.width=(100*x.visitors/peak)+'%';bar.append(fill);
        item.append(day,bar,text('strong',number.format(x.visitors)));return item;
      }));
      status.textContent='';
    } catch { if(visible()&&run===generation)status.textContent='Не удалось загрузить статистику. Попробуйте обновить данные.'; }
  }
  function check(){
    const next=visible();
    if(next===wasVisible)return;
    wasVisible=next;
    if(next)void load();else{++generation;today.textContent='—';list.replaceChildren();status.textContent='';}
  }
  new MutationObserver(check).observe(dashboard,{attributes:true,attributeFilter:['class']});
  document.getElementById('refreshButton')?.addEventListener('click',load);
  check();
})();

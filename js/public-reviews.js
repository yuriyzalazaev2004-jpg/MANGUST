(() => {
  'use strict';
  const config = window.APP_CONFIG || {};
  const endpoint = String(config.SUPABASE_URL || '').replace(/\/$/, '');
  const key = String(config.SUPABASE_PUBLISHABLE_KEY || '');
  const labels = {'dabro-2026-12-03': 'Музыкальный вечер «ДаБро»', project: 'О проекте'};
  const list = document.getElementById('reviewList');
  const empty = document.getElementById('reviewsEmpty');
  const review = document.getElementById('reviewForm');
  const contact = document.getElementById('siteContactForm');
  const menu = document.getElementById('menu');
  const menuToggle = document.querySelector('.nav-toggle');
  const step = 6;
  let offset = 0;
  let lastSubmit = 0;
  const limiterKey = 'dabro-review-last-sent';

  const element = (tag, cls, content) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  async function request(path, options = {}) {
    if (!/^https:\/\/[a-z\d-]+\.supabase\.co$/i.test(endpoint) || !key || /PASTE_|YOUR_KEY/.test(key)) throw new Error('Review API not configured.');
    const {headers={},...params} = options;
    return fetch(endpoint + path, {...params, headers:{apikey:key, ...(!key.startsWith('sb_publishable_')?{Authorization:'Bearer '+key}:{}), ...headers}});
  }
  function status(form, message, error = false) {
    const el = form.querySelector('.form-status');
    el.textContent = message;
    el.dataset.error = error ? 'true' : 'false';
  }
  const pager = element('button','button outline home-review-pager','Показать ещё');
  pager.type = 'button';
  pager.hidden = true;
  if (list) list.after(pager);
  pager.addEventListener('click', () => void load());
  const formatter = new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'Europe/Moscow'});

  async function load() {
    if (!list || !empty) return;
    pager.disabled = true;
    try {
      const q = new URLSearchParams({select:'id,event_slug,display_name,body,created_at',status:'eq.published',order:'created_at.desc,id.desc',limit:String(step+1),offset:String(offset)});
      const response = await request('/rest/v1/event_reviews?' + q, {cache:'no-store'});
      const rows = response.ok ? await response.json() : null;
      if (!Array.isArray(rows)) throw new Error('Invalid review list');
      for (const row of rows.slice(0,step)) {
        const card = element('article','public-review');
        const date = new Date(row.created_at);
        const info = [Object.hasOwn(labels,row.event_slug)?labels[row.event_slug]:'',Number.isNaN(date.getTime())?'':formatter.format(date)].filter(Boolean).join(' · ');
        card.append(element('h3','',row.display_name),element('small','',info),element('p','',row.body));
        list.append(card);
      }
      offset += Math.min(rows.length,step);
      empty.hidden = offset > 0;
      empty.removeAttribute('data-load-error');
      pager.hidden = rows.length <= step;
    } catch {
      if (!offset) {
        empty.dataset.loadError = 'true';
        empty.querySelector('h3').textContent = 'Не удалось загрузить отзывы';
        empty.querySelector('p').textContent = 'Попробуйте обновить страницу немного позже.';
      }
    } finally { pager.disabled = false; }
  }

  review?.addEventListener('submit',async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const display = String(fd.get('name') || '').trim();
    const body = String(fd.get('review') || '').trim();
    const event = String(fd.get('event') || '');
    if (fd.get('website')) return;
    if (display.length < 2 || body.length < 10 || !Object.hasOwn(labels,event) || !fd.has('consent')) {
      status(form,'Укажите имя, напишите не меньше 10 символов и подтвердите согласие на публикацию.',true);return;
    }
    try { lastSubmit = Math.max(lastSubmit,Number(localStorage.getItem(limiterKey)) || 0); } catch {}
    if (Date.now() - lastSubmit < 30000) { status(form,'Подождите немного, прежде чем отправить ещё один отзыв.',true); return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    status(form,'Отправляем…');
    try {
      const response = await request('/rest/v1/event_reviews',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({event_slug:event,display_name:display,body,consent_to_publish:true})});
      if (response.status === 409) { status(form,'Похоже, такой отзыв уже отправлен.',true); return; }
      if (!response.ok) throw new Error('Submission failed');
      lastSubmit = Date.now();
      try { localStorage.setItem(limiterKey,String(lastSubmit)); } catch {}
      form.reset();
      status(form,'Спасибо! Отзыв отправлен. Он появится на сайте после проверки организаторами.');
    } catch { status(form,'Не удалось отправить отзыв. Проверьте подключение и попробуйте ещё раз.',true); }
    finally {button.disabled = false;}
  });

  contact?.addEventListener('submit',async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const data = {p_full_name:String(fd.get('name') || '').trim(),p_phone:String(fd.get('phone') || '').trim(),p_message:String(fd.get('message') || '').trim()};
    if (Object.values(data).some(x => !x)) { status(form,'Заполните все поля.',true); return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    status(form,'Отправляем…');
    try {
      const response = await request('/rest/v1/rpc/send_organizer_message',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
      if (!response.ok) throw new Error('Submission failed');
      form.reset();
      status(form,'Сообщение отправлено организаторам.');
    } catch { status(form,'Не удалось отправить сообщение. Попробуйте ещё раз или напишите нам в Telegram.',true); }
    finally {button.disabled = false;}
  });
  const toggleMenu = (open) => {
    menuToggle?.setAttribute('aria-expanded',String(open));
    menuToggle?.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');
    menu?.classList.toggle('open',open);
  };
  menuToggle?.addEventListener('click', () => toggleMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
  menu?.querySelectorAll('a').forEach(x => x.addEventListener('click', () => toggleMenu(false)));
  document.addEventListener('keydown', e => { if(e.key==='Escape') toggleMenu(false); });
  document.querySelectorAll('[data-dialog]').forEach(x => x.addEventListener('click', () => document.getElementById(x.dataset.dialog)?.showModal()));
  document.querySelectorAll('[data-close]').forEach(x => x.addEventListener('click', () => x.closest('dialog')?.close()));
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if(e.target === d) d.close(); }));
  const track = document.querySelector('.team-grid');
  const scrollers = [...document.querySelectorAll('[data-scroll]')];
  function syncScroll(){ if(!track)return; scrollers.forEach(b => b.disabled = b.dataset.scroll === '-1' ? track.scrollLeft < 3 : track.scrollLeft + track.clientWidth >= track.scrollWidth - 3); }
  scrollers.forEach(x => x.addEventListener('click', () => track?.scrollBy({left:Number(x.dataset.scroll)*(track.querySelector('article').offsetWidth+14),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})));
  track?.addEventListener('scroll',syncScroll,{passive:true});
  window.addEventListener('resize',syncScroll);
  syncScroll();
  void load();
})();

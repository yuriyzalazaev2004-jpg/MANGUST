(() => {
  'use strict';
  const dnt = navigator.doNotTrack || window.doNotTrack;
  if (dnt === '1' || dnt === 'yes' || navigator.globalPrivacyControl === true ||
      navigator.webdriver || !window.crypto?.randomUUID || /bot\b|spider|crawler/i.test(navigator.userAgent)) return;
  const cfg = window.APP_CONFIG || {};
  const endpoint = String(cfg.SUPABASE_URL || '').replace(/\/$/,'');
  const key = String(cfg.SUPABASE_PUBLISHABLE_KEY || '');
  if (!/^https:\/\/[a-z\d-]+\.supabase\.co$/i.test(endpoint) || !key || /PASTE_|YOUR_KEY/.test(key)) return;
  const storageKey = 'dabro.daily_visit.v1';
  const dateFormatter = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'});
  let busy = false;
  async function countVisit() {
    if (busy || document.visibilityState !== 'visible') return;
    busy = true;
    try {
      const day = dateFormatter.format(new Date());
      let visit;
      try { visit = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { visit = null; }
      if (visit?.day === day && visit.sent === true) return;
      if (visit?.day !== day || !/^[0-9a-f-]{36}$/i.test(visit?.token || '')) {
        visit = {day, token:crypto.randomUUID()};
        localStorage.setItem(storageKey,JSON.stringify(visit));
      }
      const response = await fetch(endpoint+'/rest/v1/site_daily_visits',{
        method:'POST',
        headers:{apikey:key,...(!key.startsWith('sb_publishable_')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json',Prefer:'return=minimal'},
        body:JSON.stringify({token:visit.token}),keepalive:true,referrerPolicy:'no-referrer',credentials:'omit'
      });
      if (response.ok || response.status === 409) {
        const latest = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (latest?.token === visit.token) localStorage.setItem(storageKey,JSON.stringify({...visit,sent:true}));
      }
    } catch { /* No effect on the page if counting is unavailable or refused. */ }
    finally { busy = false; }
  }
  document.addEventListener('visibilitychange',countVisit,{passive:true});
  window.addEventListener('pageshow',countVisit,{passive:true});
  if (document.readyState === 'complete') void countVisit();
})();

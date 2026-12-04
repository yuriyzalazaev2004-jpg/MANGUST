(() => {
  'use strict';
  const dashboard = document.getElementById('dashboardView');
  if (!dashboard) return;
  const panels = new Map([...dashboard.querySelectorAll('[data-workspace-panel]')].map(panel => [panel.id, panel]));
  const nav = [...dashboard.querySelectorAll('[data-workspace-nav] a')];
  const defaultView = 'admin-overview';

  function route(id = location.hash.slice(1), focus = false) {
    const next = panels.has(id) ? id : defaultView;
    panels.forEach((panel, key) => { panel.hidden = key !== next; });
    nav.forEach(link => {
      if (link.hash === '#' + next) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (focus && !dashboard.classList.contains('hidden')) {
      const title = document.getElementById(panels.get(next).getAttribute('aria-labelledby'));
      title?.focus({preventScroll: true});
      window.scrollTo(0, 0);
    }
  }

  dashboard.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    const next = link?.hash.slice(1);
    if (!panels.has(next)) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    route(next, true);
  });
  // Watch hash links and browser history, without changing the existing login lifecycle.
  // The legacy moderation script also reads the hash to maintain aria-current.
  window.addEventListener('hashchange', () => route(location.hash.slice(1), true));
  window.addEventListener('popstate', () => route(location.hash.slice(1), true));
  new MutationObserver(() => route()).observe(dashboard, {attributes:true, attributeFilter:['class']});
  route();

  dashboard.querySelectorAll('[data-workspace-mirror]').forEach(target => {
    const source = document.getElementById(target.dataset.workspaceMirror);
    if (!source) return;
    const sync = () => { target.textContent = source.textContent.trim() || '—'; };
    new MutationObserver(sync).observe(source, {childList:true, characterData:true, subtree:true});
    sync();
  });
})();

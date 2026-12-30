import { ShiraStore } from '../core/00-storage.js';
/* Режимы «Подготовка / За столом / Всё» и меню «Ещё» для скрытых в подготовке разделов. */
(function(){
  const KEY = 'shirma_mode_v1';
  const HIDDEN = ['battle', 'music'];
  const switchEl = document.getElementById('modeSwitch');
  const moreBtn = document.getElementById('tabMoreBtn');
  const menu = document.getElementById('tabMoreMenu');

  function storedMode(){
    try { return ShiraStore.text(KEY, 'prep') === 'all' ? 'all' : 'prep'; }
    catch(e){ return 'prep'; }
  }
  let mode = storedMode();

  function syncMore(){
    if(!moreBtn) return;
    const active = document.querySelector('.tab.active');
    const hiddenActive = !!(active && HIDDEN.includes(active.dataset.tab));
    moreBtn.classList.toggle('on', mode === 'prep' && hiddenActive);
  }
  function apply(){
    document.body.dataset.mode = mode;
    if(switchEl){
      switchEl.querySelectorAll('[data-mode]').forEach(btn => {
        const on = btn.dataset.mode === mode;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
        btn.tabIndex = on ? 0 : -1;
      });
    }
    syncMore();
  }
  function closeMenu(){
    if(!menu) return;
    menu.hidden = true;
    moreBtn?.setAttribute('aria-expanded', 'false');
  }
  function fillMenu(){
    if(!menu || menu.dataset.ready) return;
    menu.dataset.ready = '1';
    menu.innerHTML = HIDDEN.map(id => {
      const tab = document.querySelector(`.tabbar [data-tab="${id}"]`);
      const label = tab?.querySelector('.tab-label')?.textContent || id;
      const icon = tab?.querySelector('.gi')?.outerHTML || '';
      return `<button type="button" role="menuitem" data-tab="${id}">${icon}<span>${label}</span></button>`;
    }).join('');
  }
  function openMenu(){
    if(!menu || !moreBtn) return;
    fillMenu();
    const r = moreBtn.getBoundingClientRect();
    menu.hidden = false;
    moreBtn.setAttribute('aria-expanded', 'true');
    const mw = menu.offsetWidth || 210;
    const mh = menu.offsetHeight || 90;
    let left = r.left;
    if(left + mw > window.innerWidth - 8) left = window.innerWidth - mw - 8;
    let top = r.bottom + 6;
    if(top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    menu.style.left = Math.max(8, left) + 'px';
    menu.style.top = Math.max(8, top) + 'px';
  }
  function setMode(next){
    if(next === 'table'){
      closeMenu();
      const btn = document.getElementById('btnTableMode');
      if(btn && !document.body.classList.contains('table-mode')) btn.click();
      return;
    }
    mode = next === 'all' ? 'all' : 'prep';
    try { ShiraStore.setText(KEY, mode); } catch(e){}
    closeMenu();
    apply();
  }

  if(switchEl){
    switchEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-mode]');
      if(btn) setMode(btn.dataset.mode);
    });
    switchEl.addEventListener('keydown', e => {
      if(e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const list = [...switchEl.querySelectorAll('[data-mode]')];
      const i = list.indexOf(document.activeElement);
      if(i < 0) return;
      e.preventDefault();
      const next = list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
      next.focus();
      if(next.dataset.mode !== 'table') setMode(next.dataset.mode);
    });
  }
  if(moreBtn){
    moreBtn.addEventListener('click', e => {
      e.stopPropagation();
      if(menu && !menu.hidden) closeMenu(); else openMenu();
    });
  }
  if(menu){
    menu.addEventListener('click', e => {
      const item = e.target.closest('[data-tab]');
      if(!item) return;
      const id = item.dataset.tab;
      closeMenu();
      const tab = document.querySelector(`.tabbar [data-tab="${id}"]`);
      if(tab) tab.click();
      else if(typeof showTab === 'function') showTab(id);
      setTimeout(syncMore, 0);
    });
  }
  document.addEventListener('click', e => {
    if(menu && !menu.hidden && !e.target.closest('#tabMoreMenu') && !e.target.closest('#tabMoreBtn')) closeMenu();
    if(e.target.closest('.tab')) setTimeout(syncMore, 0);
  });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', closeMenu);
  window.addEventListener('shirma:tab-changed', syncMore);
  apply();
  window.ShiraModes = { get:() => mode, set:setMode, apply };
})();

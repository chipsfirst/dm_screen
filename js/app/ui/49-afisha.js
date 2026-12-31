import { ShiraStore } from '../core/00-storage.js';
/* Режимы «Подготовка / За столом / Всё» и меню «Ещё» для скрытых в подготовке разделов. */
(function(){
  const KEY = 'shirma_mode_v1';
  const TABS_KEY = 'shirma_prep_tabs_v1';
  const tabs = [...document.querySelectorAll('.tabbar .tab[data-tab]')];
  const defaults = tabs.filter(t => !['battle','music'].includes(t.dataset.tab)).map(t => t.dataset.tab);
  const saved = ShiraStore.json(TABS_KEY, null);
  const valid = tabs.map(t => t.dataset.tab).filter(id => Array.isArray(saved) && saved.includes(id));
  let pinned = valid.length && valid.length <= 5 ? valid : defaults;
  function labelOf(tab){ return tab.getAttribute('aria-label') || tab.dataset.tab; }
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
    const hiddenActive = !!(active && !pinned.includes(active.dataset.tab));
    moreBtn.classList.toggle('on', mode === 'prep' && hiddenActive);
  }
  function apply(){
    document.body.dataset.mode = mode;
    tabs.forEach(tab => tab.classList.toggle('prep-hidden', !pinned.includes(tab.dataset.tab)));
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
    menu.replaceChildren();
    for(const tab of tabs){
      if(pinned.includes(tab.dataset.tab)) continue;
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role','menuitem');
      item.dataset.tab = tab.dataset.tab;
      const icon = tab.querySelector('.gi');
      if(icon) item.append(icon.cloneNode(true));
      item.append(labelOf(tab));
      menu.append(item);
    }
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.setAttribute('role','menuitem');
    edit.textContent = 'Настроить вкладки';
    edit.className = 'prep-edit';
    edit.addEventListener('click', () => {
      settings.hidden = false;
      menu.querySelectorAll(':scope > button').forEach(button => { button.hidden = true; });
      positionMenu();
      settings.querySelector('input').focus();
    });
    const settings = document.createElement('div');
    settings.hidden = true;
    settings.innerHTML = '<strong>Подготовка · до 5 вкладок</strong>';
    const draft = new Set(pinned);
    for(const tab of tabs){
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = tab.dataset.tab;
      check.checked = draft.has(check.value);
      check.addEventListener('change', () => {
        if(check.checked) draft.add(check.value);
        else draft.delete(check.value);
        update();
      });
      label.append(check, labelOf(tab));
      settings.append(label);
    }
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Сохранить';
    save.addEventListener('click', () => {
      pinned = Array.from(draft);
      if(!ShiraStore.setJson(TABS_KEY, pinned)) toast('Настройки доступны до перезагрузки');
      apply();
      closeMenu();
      moreBtn.focus();
    });
    function update(){
      save.disabled = !draft.size;
      settings.querySelectorAll('input').forEach(el => { el.disabled = !el.checked && draft.size >= 5; });
    }
    update();
    settings.append(save);
    menu.append(edit, settings);
  }
  function openMenu(){
    if(!menu || !moreBtn) return;
    fillMenu();
    positionMenu();
  }
  function positionMenu(){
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
      const item = e.target.closest('button[data-tab]');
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

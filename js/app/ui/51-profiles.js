import { ShiraHtml } from '../core/00-html.js';

/* Окно «Кампании и профили»: переключение, создание, переименование и удаление. */
(function(){
  const esc = ShiraHtml.esc;
  let modal = null;

  function fmtDate(ts){
    const d = new Date(Number(ts) || Date.now());
    const two = n => String(n).padStart(2, '0');
    return two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function profilesApi(){
    return (window.ShiraProfiles && typeof window.ShiraProfiles.list === 'function') ? window.ShiraProfiles : null;
  }

  function ensureModal(){
    if(modal) return modal;
    modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'profilesModal';
    modal.hidden = true;
    modal.innerHTML = `<div class="modal-box modal-md pf-box" role="dialog" aria-modal="true" aria-labelledby="pfTitle">
      <div class="modal-head"><strong id="pfTitle">Кампании и профили</strong><button type="button" class="modal-close" data-pf-close="1" aria-label="Закрыть">✕</button></div>
      <div class="pf-body">
        <p class="hint">У каждой кампании свои карточки, сессии, карта, бой, заметки, плейлисты и настройки мастера. Файлы изображений и аудио общие. Текущая кампания сохраняется перед переключением.</p>
        <div class="pf-new">
          <input id="pfNewName" type="text" maxlength="80" placeholder="Название новой кампании" aria-label="Название новой кампании" autocomplete="off">
          <button type="button" id="pfCreate" class="pf-primary">Новая кампания</button>
        </div>
        <div class="pf-list" id="pfList"></div>
        <div class="pf-foot">
          <button type="button" id="pfExport">Экспорт всех данных</button>
          <button type="button" id="pfImport">Импорт резервной копии</button>
        </div>
      </div>
    </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', e => {
      if(e.target === modal) close();
      const t = e.target;
      if(!t || !t.closest) return;
      if(t.closest('[data-pf-close]')){ close(); return; }
      const sw = t.closest('[data-pf-switch]');
      if(sw){ switchTo(sw.dataset.pfSwitch); return; }
      const rn = t.closest('[data-pf-rename]');
      if(rn){ rename(rn.dataset.pfRename); return; }
      const del = t.closest('[data-pf-del]');
      if(del){ remove(del.dataset.pfDel); return; }
      if(t.closest('#pfCreate')){ create(); return; }
      if(t.closest('#pfExport')){ close(); const b = document.getElementById('btnExport'); if(b) b.click(); return; }
      if(t.closest('#pfImport')){ close(); const b = document.getElementById('btnImport'); if(b) b.click(); return; }
    });
    modal.querySelector('#pfNewName')?.addEventListener('keydown', e => {
      if(e.key === 'Enter'){ e.preventDefault(); create(); }
    });
    return modal;
  }

  function render(){
    const api = profilesApi();
    const listEl = document.getElementById('pfList');
    if(!listEl) return;
    if(!api){ listEl.innerHTML = '<div class="lib-empty">Профили недоступны в этом браузере.</div>'; return; }
    const activeId = api.activeId();
    const rows = api.list().map(p => {
      const on = p.id === activeId;
      return `<div class="pf-row${on ? ' active' : ''}" data-pf-id="${esc(p.id)}">
        <div class="pf-main">
          <b>${esc(on ? '● ' + p.name : p.name)}</b>
          <span>${on ? 'активная · ' : ''}блоков: ${+p.blocks || 0} · сессий: ${+p.sessions || 0} · изменена ${esc(fmtDate(p.updatedAt))}</span>
        </div>
        <div class="pf-btns">
          ${on ? '' : `<button type="button" data-pf-switch="${esc(p.id)}">Открыть</button>`}
          <button type="button" data-pf-rename="${esc(p.id)}">Имя</button>
          <button type="button" class="pf-del" data-pf-del="${esc(p.id)}" ${api.list().length <= 1 ? 'disabled title="Нельзя удалить единственную кампанию"' : 'title="Удалить кампанию"'}>✕</button>
        </div>
      </div>`;
    }).join('');
    const home = document.getElementById('homeTitle');
    listEl.innerHTML = rows || '<div class="lib-empty">Кампаний пока нет.</div>';
    if(home) home.dataset.profile = api.activeId();
  }

  async function refresh(){
    const api = profilesApi();
    if(api && typeof api.saveCurrent === 'function'){
      try{ await api.saveCurrent(); }catch(e){}
    }
    render();
  }
  function open(){
    const m = ensureModal();
    render();
    if(typeof window.openModal === 'function') window.openModal(m, document.getElementById('btnProfiles') || document.getElementById('coverProfiles'));
    else m.hidden = false;
    refresh();
  }
  function close(){
    const m = ensureModal();
    if(typeof window.closeModal === 'function') window.closeModal(m);
    else m.hidden = true;
  }
  async function switchTo(id){
    const api = profilesApi();
    if(!api || !id || id === api.activeId()) return;
    const p = api.list().find(x => x.id === id);
    const ok = await window.uiConfirm(`Открыть кампанию «${p ? p.name : ''}»? Текущая кампания сохранится.`, { ok: 'Открыть' });
    if(!ok) return;
    try{
      const done = await api.switch(id);
      if(!done){ if(typeof toast === 'function') toast('Не удалось переключить кампанию'); close(); }
    }catch(e){ if(typeof toast === 'function') toast('Не удалось переключить кампанию'); }
  }
  async function create(){
    const api = profilesApi();
    if(!api) return;
    const input = document.getElementById('pfNewName');
    const name = String(input && input.value || '').trim();
    if(!name){ if(typeof toast === 'function') toast('Введите название новой кампании'); if(input) input.focus(); return; }
    const ok = await window.uiConfirm(`Создать кампанию «${name}»? Текущая кампания сохранится, откроется пустая.`, { ok: 'Создать' });
    if(!ok) return;
    try{
      const done = await api.create(name);
      if(!done){ if(typeof toast === 'function') toast('Не удалось создать кампанию'); close(); }
    }catch(e){ if(typeof toast === 'function') toast('Не удалось создать кампанию'); }
  }
  async function rename(id){
    const api = profilesApi();
    if(!api) return;
    const p = api.list().find(x => x.id === id);
    if(!p) return;
    const name = await window.uiPrompt('Название кампании:', p.name, { title: 'Переименовать кампанию' });
    if(name == null) return;
    const clean = String(name).trim();
    if(!clean){ if(typeof toast === 'function') toast('Название не может быть пустым'); return; }
    if(api.rename(id, clean)){ render(); if(typeof toast === 'function') toast('Кампания переименована'); }
  }
  async function remove(id){
    const api = profilesApi();
    if(!api) return;
    const list = api.list();
    if(list.length <= 1){ if(typeof toast === 'function') toast('Нельзя удалить единственную кампанию'); return; }
    const p = list.find(x => x.id === id);
    const ok = await window.uiConfirm(`Удалить кампанию «${p ? p.name : ''}»? Её карточки, сессии и заметки будут удалены без возможности отмены.`, { ok: 'Удалить' });
    if(!ok) return;
    try{
      const wasActive = id === api.activeId();
      const done = await api.remove(id);
      if(!done){ if(typeof toast === 'function') toast('Не удалось удалить кампанию'); return; }
      if(wasActive){ if(typeof toast === 'function') toast('Кампания удалена'); }
      else { render(); if(typeof toast === 'function') toast('Кампания удалена'); }
    }catch(e){ if(typeof toast === 'function') toast('Не удалось удалить кампанию'); }
  }

  ['btnProfiles', 'coverProfiles'].forEach(id => {
    const b = document.getElementById(id);
    if(b) b.addEventListener('click', open);
  });
  window.openProfiles = open;
  window.closeProfiles = close;
})();

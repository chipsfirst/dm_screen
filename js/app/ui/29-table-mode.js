import { ShiraStore } from '../core/00-storage.js';
/* Режим «За столом»: компактный рабочий экран и крупная навигация без верхней панели. */
function initTableMode(){
  const btn = document.getElementById('btnTableMode');
  const bar = document.getElementById('tableBar');
  if(!btn || !bar) return;
  const exit = document.getElementById('tableExit');
  const KEY = 'shirma_table_mode_v1';

  function currentTab(){
    const t = document.querySelector('.tab.active');
    return t ? t.dataset.tab : 'chars';
  }
  function deskOpen(){
    return !!(window.ShiraTableDesk && typeof window.ShiraTableDesk.isOpen === 'function' && window.ShiraTableDesk.isOpen());
  }
  function sync(){
    const desk = deskOpen();
    const cur = currentTab();
    bar.querySelectorAll('[data-tm-tab]').forEach(b => {
      const active = desk ? b.dataset.tmTab === 'desk' : b.dataset.tmTab === cur;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }
  function open(){
    document.body.classList.add('table-mode');
    bar.hidden = false;
    btn.setAttribute('aria-pressed', 'true');
    if(window.ShiraTableDesk && typeof window.ShiraTableDesk.open === 'function') window.ShiraTableDesk.open();
    else if(typeof showTab === 'function') showTab('chars');
    sync();
    try{
      const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      if(p && p.catch) p.catch(()=>{});
    }catch(e){}
  }
  function close(){
    document.body.classList.remove('table-mode');
    if(window.ShiraTableDesk && typeof window.ShiraTableDesk.close === 'function') window.ShiraTableDesk.close();
    bar.hidden = true;
    btn.setAttribute('aria-pressed', 'false');
    if(document.fullscreenElement && document.exitFullscreen){
      try{ document.exitFullscreen().catch(()=>{}); }catch(e){}
    }
  }
  btn.addEventListener('click', ()=>{
    if(document.body.classList.contains('table-mode')) close();
    else open();
  });
  if(exit) exit.addEventListener('click', close);
  bar.addEventListener('click', e=>{
    const tab = e.target.closest('[data-tm-tab]');
    if(tab){
      if(tab.dataset.tmTab === 'desk'){
        if(window.ShiraTableDesk && typeof window.ShiraTableDesk.open === 'function') window.ShiraTableDesk.open();
      }else{
        if(window.ShiraTableDesk && typeof window.ShiraTableDesk.close === 'function') window.ShiraTableDesk.close();
        if(typeof showTab === 'function') showTab(tab.dataset.tmTab);
        setTimeout(sync, 0);
      }
      sync();
      return;
    }
    if(e.target.closest('[data-tm-action="rules"]')){
      if(typeof window.openRulesPanel === 'function') window.openRulesPanel('all');
      else document.getElementById('btnRules')?.click();
      return;
    }
    if(e.target.closest('[data-tm-action="improv"]')){
      if(typeof window.openImprov === 'function') window.openImprov();
      return;
    }
    if(e.target.closest('[data-tm-action="escape"]')){
      if(typeof window.openEscapePanel === 'function') window.openEscapePanel();
    }
  });
  window.addEventListener('shirma:table-desk', sync);
  document.addEventListener('keydown', e=>{
    if(e.key !== 'Escape' || !document.body.classList.contains('table-mode')) return;
    if(document.querySelector('.modal:not([hidden]), .td-sheet:not([hidden]), #diceTrayPanel:not([hidden]), #gameTimerPanel:not([hidden]), .menu-panel:not([hidden])')) return;
    close();
  }, true);
  document.addEventListener('fullscreenchange', ()=>{
    if(!document.fullscreenElement && document.body.classList.contains('table-mode')){
      close();
    }
  });
  try{ if(ShiraStore.text(KEY) === '1' && !sessionStorage.getItem(KEY)) open(); }catch(e){}
  window.addEventListener('beforeunload', ()=>{ try{ ShiraStore.setText(KEY, document.body.classList.contains('table-mode') ? '1' : '0'); }catch(e){} });
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initTableMode, { once:true });
} else {
  initTableMode();
}

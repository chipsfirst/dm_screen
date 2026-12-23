import { ShiraStore } from '../core/00-storage.js';

/* ═══ Layout toggle (кнопка убрана, режим всегда «лента») ═══ */

/* ═══ Темы ═══ */
const THEME_KEY = 'shirma_theme_v1';
const THEMES = [
  { id:'dark',      name:'Золотая тьма'  },
  { id:'light',     name:'Пергамент'     },
  { id:'matrix',    name:'Матрица'       },
  { id:'dracula',   name:'Dracula'       },
  { id:'nord',      name:'Nord'          },
  { id:'solarized', name:'Solarized Dark'},
  { id:'gruvbox',   name:'Gruvbox'       },
  { id:'monokai',   name:'Monokai'       },
  { id:'tokyo',     name:'Tokyo Night'   },
  { id:'onedark',   name:'One Dark'      },
];
function themeById(id){ return THEMES.find(t=> t.id===id) || null; }
function applyTheme(t){
  const th = themeById(t) || themeById('dark');
  if(th.id === 'dark') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', th.id);
  const b = document.getElementById('btnTheme');
  if(b){
    b.title = 'Тема: '+th.name;
    b.setAttribute('aria-label', 'Тема: '+th.name);
  }
  try{
    document.querySelectorAll('[data-theme-pick]').forEach(el=>{
      const id = el && el.dataset ? el.dataset.themePick : null;
      if(!id) return;
      el.classList.toggle('active', id === th.id);
      el.setAttribute('aria-checked', id === th.id ? 'true' : 'false');
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if(meta){
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      if(bg) meta.setAttribute('content', bg);
    }
  }catch(e){}
}
function currentTheme(){
  const t = window.ShiraStore.text(THEME_KEY, 'light');
  return themeById(t) ? t : 'light';     // по умолчанию — светлая «пергаментная» тема
}
function setTheme(id){
  if(!themeById(id)) return;
  window.ShiraStore.setText(THEME_KEY, id);
  applyTheme(id);
}
function initThemeUI(){
  applyTheme(currentTheme());
  const b = document.getElementById('btnTheme');
  const menu = document.getElementById('themeMenu');
  if(!menu) return;
  const inline = menu.dataset.inline === 'true';
  const close = ()=>{
    if(inline) return;
    menu.classList.remove('open');
    if(b) b.setAttribute('aria-expanded','false');
  };
  if(b){
    b.addEventListener('click', e=>{
      if(e && e.stopPropagation) e.stopPropagation();
      const open = menu.classList.toggle('open');
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  menu.addEventListener('click', e=>{
    const item = e.target && e.target.closest ? e.target.closest('[data-theme-pick]') : null;
    if(!item) return;
    setTheme(item.dataset.themePick);
    close();
  });
  if(!inline){
    document.addEventListener('click', e=>{
      if(!menu.classList.contains('open')) return;
      const t = e && e.target;
      if(menu.contains(/** @type {Node} */ (t)) || (b && b.contains(/** @type {Node} */ (t)))) return;
      close();
    });
    document.addEventListener('keydown', e=>{ if(e && e.key === 'Escape') close(); });
  }
}

/* ═══ Масштаб интерфейса (шрифт всей ширмы) ═══ */
const ZOOM_KEY = 'shirma_ui_zoom_v1';
function uiZoomGet(){
  let v = parseFloat(window.ShiraStore.text(ZOOM_KEY, '1')) || 1;
  return Math.min(1.6, Math.max(0.8, v));
}
function uiZoomApply(v){
  const z = Math.min(1.6, Math.max(0.8, Math.round(v*100)/100));
  const target = document.body || document.documentElement;
  target.style.zoom = String(z);
  window.ShiraStore.setText(ZOOM_KEY, z);
  const b=document.getElementById('btnFontPlus'), m=document.getElementById('btnFontMinus');
  if(m) m.disabled = z<=0.8;
  if(b) b.disabled = z>=1.6;
  const lbl=document.getElementById('uiZoomVal');
  if(lbl) lbl.textContent = Math.round(z*100)+'%';
  // перерисовываем карту отложенно: на старте currentTab ещё не объявлен
  setTimeout(()=>{ try{
    const vm=document.getElementById('view-map');
    if(vm && !vm.hidden) renderMap();
  }catch(e){} }, 0);
  return z;
}
function initUiZoom(){
  try{ uiZoomApply(uiZoomGet()); }catch(e){ /* масштаб не должен ломать запуск */ }
  const plus=document.getElementById('btnFontPlus');
  const minus=document.getElementById('btnFontMinus');
  if(plus) plus.addEventListener('click', ()=> uiZoomApply(uiZoomGet()+0.05));
  if(minus) minus.addEventListener('click', ()=> uiZoomApply(uiZoomGet()-0.05));
  document.getElementById('uiZoomVal')?.addEventListener('click', ()=> uiZoomApply(1));
  document.addEventListener('keydown', e=>{
    if(!(e.ctrlKey||e.metaKey)) return;
    if(e.key==='='||e.key==='+'){ e.preventDefault(); uiZoomApply(uiZoomGet()+0.05); }
    else if(e.key==='-'){ e.preventDefault(); uiZoomApply(uiZoomGet()-0.05); }
    else if(e.key==='0'){ e.preventDefault(); uiZoomApply(1); }
  });
}

/* ═══ Полноэкранный режим ═══ */
(function(){
  const btn=document.getElementById('btnFullscreen');
  if(!btn) return;
  function ref(){
    const label = btn.querySelector('.fs-label');
    if(label) label.textContent = document.fullscreenElement ? 'Выйти' : 'Экран';
    else btn.textContent = '⛶';
    btn.title = document.fullscreenElement? 'Выйти из полноэкранного режима' : 'Полноэкранный режим';
    btn.setAttribute('aria-label', document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'Полноэкранный режим');
  }
  btn.addEventListener('click', ()=>{
    if(document.fullscreenElement){ document.exitFullscreen&&document.exitFullscreen().catch(()=>{}); }
    else { const el=document.documentElement; (el.requestFullscreen||el.webkitRequestFullscreen||function(){}).call(el); }
  });
  document.addEventListener('fullscreenchange', ref);
  document.addEventListener('webkitfullscreenchange', ref);
})();

/* ═══ Меню команд (☰) ═══ */
(function(){
  const btn=document.getElementById('btnMenu');
  const panel=document.getElementById('menuPanel');
  const search=document.getElementById('menuSearch');
  const empty=document.getElementById('menuEmpty');
  if(!btn||!panel) return;

  const TAB_TITLES={ view:'Вид', print:'Печать', data:'Данные' };
  const tabBtns=[...panel.querySelectorAll('[data-menu-tab]')];
  const panes=[...panel.querySelectorAll('[data-menu-pane]')];
  const quickBox=panel.querySelector('.menu-quick');
  const tabsBox=panel.querySelector('.menu-tabs');
  const toolsLink=panel.querySelector('.menu-tools-link');
  let activeTab='view';
  function groupOf(b){
    const pane=b.closest('[data-menu-pane]');
    if(pane && TAB_TITLES[pane.dataset.menuPane]) return TAB_TITLES[pane.dataset.menuPane];
    const quick=b.closest('.menu-quick');
    if(quick) return 'Быстрые действия';
    return '';
  }
  panel.querySelectorAll('button').forEach(b=>{
    if(b.matches('[data-menu-tab]') || b.closest('.menu-search')) return;
    const group=groupOf(b);
    if(group) b.dataset.menuGroup=group;
  });
  function activateTab(name, focus){
    if(!TAB_TITLES[name]) name='view';
    activeTab=name;
    tabBtns.forEach(t=>{
      const on=t.dataset.menuTab===name;
      t.classList.toggle('active',on);
      t.setAttribute('aria-selected',on?'true':'false');
      if(on && focus) t.focus();
    });
    panes.forEach(p=>{ p.hidden=p.dataset.menuPane!==name; });
  }
  activateTab('view', false);

  function clearMenuHits(){
    panel.querySelectorAll('button[data-search-html]').forEach(b=>{
      b.innerHTML=b.dataset.searchHtml;
      delete b.dataset.searchHtml;
    });
  }
  function markMenuHit(b,q){
    if(!b || !q) return;
    if(!b.dataset.searchHtml) b.dataset.searchHtml=b.innerHTML;
    b.innerHTML=b.dataset.searchHtml;
    const walker=document.createTreeWalker(b, NodeFilter.SHOW_TEXT, null);
    const nodes=[];
    while(walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node=>{
      const text=node.nodeValue||'';
      const low=text.toLowerCase();
      let at=low.indexOf(q);
      if(at<0) return;
      const frag=document.createDocumentFragment();
      let pos=0;
      while(at>=0){
        frag.appendChild(document.createTextNode(text.slice(pos,at)));
        const mk=document.createElement('mark');
        mk.textContent=text.slice(at,at+q.length);
        frag.appendChild(mk);
        pos=at+q.length;
        at=low.indexOf(q,pos);
      }
      frag.appendChild(document.createTextNode(text.slice(pos)));
      if(node.parentNode) node.parentNode.replaceChild(frag,node);
    });
  }

  function menuText(el){
    if(!el) return '';
    return ((el.textContent||'')+' '+(el.title||'')+' '+((el.dataset&&el.dataset.search)||''))
      .toLowerCase().replace(/\s+/g,' ');
  }
  function visibleMenuButtons(){
    return [...panel.querySelectorAll('button')].filter(b=>b.offsetParent!==null && !b.closest('.menu-search') && !b.matches('[data-menu-tab]'));
  }
  function resetMenuSearch(){
    if(search) search.value='';
    clearMenuHits();
    panel.classList.remove('searching');
    panel.querySelectorAll('[hidden]').forEach(el=>{ if(el!==empty) el.hidden=false; });
    panes.forEach(p=>{ p.hidden=p.dataset.menuPane!==activeTab; });
    if(tabsBox) tabsBox.hidden=false;
    if(quickBox) quickBox.hidden=false;
    if(toolsLink) toolsLink.hidden=false;
    if(empty) empty.hidden=true;
  }
  function applyMenuSearch(raw){
    const q=(raw||'').trim().toLowerCase().replace(/\s+/g,' ');
    if(!q){ resetMenuSearch(); return; }
    clearMenuHits();
    panel.classList.add('searching');
    if(empty) empty.hidden=true;
    let any=false;

    panel.querySelectorAll('button').forEach(b=>{ b.hidden=true; });
    panel.querySelectorAll('.menu-settings').forEach(box=>{ box.hidden=true; });

    Array.from(panel.children).forEach(el=>{
      if(el.matches('.menu-tools-link')) return;
      if(el.matches('button')){
        if(menuText(el).includes(q)){ el.hidden=false; any=true; markMenuHit(el,q); }
        return;
      }
      if(!el.matches('.menu-quick, .menu-pane')) return;
      const pane=el.dataset.menuPane;
      const paneTitle=TAB_TITLES[pane]||'';
      const settingsBoxes=[...el.querySelectorAll('.menu-settings')];
      let hit=false;
      el.querySelectorAll('button').forEach(b=>{
        if(menuText(b).includes(q)){ b.hidden=false; hit=true; markMenuHit(b,q); }
      });
      settingsBoxes.forEach(box=>{
        if(!menuText(box).includes(q)) return;
        box.hidden=false;
        box.querySelectorAll('button').forEach(b=>{ b.hidden=false; });
        box.querySelectorAll('input,label').forEach(x=>{ x.hidden=false; });
        hit=true;
      });
      const titleHit=!!(pane && (paneTitle.toLowerCase().includes(q) || (paneTitle==='Вид' && /настройк|оформлен/.test(q))));
      if(titleHit){
        el.querySelectorAll('button').forEach(b=>{ b.hidden=false; });
        settingsBoxes.forEach(box=>{ box.hidden=false; box.querySelectorAll('input,label').forEach(x=>{ x.hidden=false; }); });
        hit=true;
      }
      el.hidden=!hit;
      if(hit) any=true;
    });
    if(tabsBox) tabsBox.hidden=true;
    if(quickBox) quickBox.hidden=!quickBox.querySelector('button:not([hidden])');
    if(toolsLink) toolsLink.hidden=!menuText(toolsLink).includes(q);
    if(empty) empty.hidden=any;
  }

  function setMenu(open){
    panel.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('menu-open', open);
    if(!open) resetMenuSearch();
    if(open){
      const dicePanel=document.getElementById('diceTrayPanel');
      if(dicePanel && !dicePanel.hidden) document.getElementById('diceTrayToggle')?.click();
    }
  }
  btn.addEventListener('click', e=>{
    e.stopPropagation();
    setMenu(!panel.classList.contains('open'));
  });
  document.addEventListener('click', e=>{
    if(!e.target.closest('.menu-wrap')) setMenu(false);
  });
  panel.addEventListener('click', e=>{
    const t = e.target;
    if(t && t.closest){
      const tab=t.closest('[data-menu-tab]');
      if(tab){ activateTab(tab.dataset.menuTab, false); return; }
      if(t.closest('[data-menu-close]')){ setMenu(false); return; }
      if(t.closest('[data-menu-keep]')) return;
      if(t.closest('.menu-tab')) return;
    }
    setMenu(false);
  });
  tabBtns.forEach(t=>{
    t.addEventListener('keydown', e=>{
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
      e.preventDefault();
      const i=tabBtns.indexOf(t);
      const next=tabBtns[(i+(e.key==='ArrowRight'?1:-1)+tabBtns.length)%tabBtns.length];
      if(next) activateTab(next.dataset.menuTab, true);
    });
  });
  if(search){
    search.addEventListener('input', ()=>applyMenuSearch(search.value));
    search.addEventListener('keydown', e=>{
      if(e.key==='Escape' && search.value){
        e.preventDefault(); e.stopPropagation(); resetMenuSearch();
      }
      else if(e.key==='ArrowDown'){
        const list=visibleMenuButtons();
        if(list.length){ e.preventDefault(); list[0].focus(); }
      }
      else if(e.key==='Enter' && panel.classList.contains('searching')){
        const list=visibleMenuButtons();
        if(list.length===1){ e.preventDefault(); list[0].click(); }
        else if(list.length){ e.preventDefault(); list[0].focus(); }
      }
    });
  }
  panel.addEventListener('keydown', e=>{
    if(e.key!=='ArrowDown' && e.key!=='ArrowUp') return;
    const t=e.target;
    if(!t || t.tagName!=='BUTTON') return;
    const list=visibleMenuButtons();
    const i=/** @type {any[]} */ (list).indexOf(t);
    if(i<0) return;
    e.preventDefault();
    const next=list[(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length];
    if(next) next.focus();
  });
  document.addEventListener('keydown', e=>{
    if(e.key!=='/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t=e.target;
    if(t && (t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable)) return;
    e.preventDefault();
    if(!panel.classList.contains('open')) setMenu(true);
    if(search) search.focus();
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape' && panel.classList.contains('open')) setMenu(false);
  });
})();

/* ═══ Верхняя панель больше не сворачивается — сбрасываем сохранённое состояние ═══ */
function initTopCollapsed(){
  try{ ShiraStore.remove('shirma_topcollapsed_v1'); }catch(e){}
  document.body.classList.remove('top-collapsed');
}

function onUiReady(fn){
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', fn, { once:true });
  } else {
    fn();
  }
}
onUiReady(initThemeUI);
onUiReady(initUiZoom);
onUiReady(initTopCollapsed);

Object.assign(window, {
  setTheme
});
export {};

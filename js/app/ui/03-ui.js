/* ═══ Делегирование событий канваса ═══
   Один набор слушателей на #canvas вместо повторного биндинга после каждого рендера;
   карточки обновляются точечно через renderBlockOnly(). */
let canvasEventsInited = false;
function initCanvasEvents(){
  if(canvasEventsInited) return;
  canvasEventsInited = true;
  // Импорт файлов перетаскиванием на холст
  const canvasEl = document.getElementById('canvas');
  if(canvasEl){
    ['dragover','dragenter'].forEach(ev => canvasEl.addEventListener(ev, e=>{
      if(e.dataTransfer && Array.from(e.dataTransfer.types||[]).includes('Files')) e.preventDefault();
    }));
    canvasEl.addEventListener('drop', e=>{
      const dt = e.dataTransfer; if(!dt) return;
      const files = Array.from(dt.files||[]);
      if(!files.length) return;
      e.preventDefault();
      files.forEach(f=> importFile(f));
    });
  }
  const canvas = document.getElementById('canvas');

  canvas.addEventListener('click', e=>{
    const t = e.target;
    if(t.closest('[data-drawer-close]') || t.closest('.card-drawer-scrim')){ closeCardDrawer(); return; }
    if(t.closest('.card-drawer')) return;
    if(typeof freeLayout !== 'undefined' && freeLayout && (e.shiftKey || e.metaKey || e.ctrlKey)) return;
    // на свободном холсте клик по карточке выделяет её, панель открывается двойным кликом
    const freeCard = typeof freeLayout !== 'undefined' && freeLayout && t.closest('.canvas-free-wrap') && !window.matchMedia('(pointer:coarse)').matches;
    // клик по заголовку или шапке блока открывает карточку в панели
    if(t.closest('[data-toggle]') && !t.closest('[data-action]') && !t.closest('[data-session-open]') && !t.closest('[data-link-open]') && !t.closest('[data-map-open]')){
      const blockEl=t.closest('.block');
      if(blockEl){ if(!freeCard) openCardDrawer(blockEl.dataset.id); return; }
    }
    if(t.closest('.block-title')){
      const blockEl=t.closest('.block');
      if(blockEl && !freeCard) openCardDrawer(blockEl.dataset.id);
      return;
    }
    const statMod = t.closest('.stat .mod');
    if(statMod){
      const b=findBlock(statMod.dataset.rollId); if(!b) return;
      const idx=ITEMS_FOR_9.indexOf(statMod.dataset.rollStat);
      const m=idx>=0?modf(b.stats[idx]):0;
      doRoll('d20',1, (m>=0?`+${m}`:m));
      return;
    }
    const linkOpen = t.closest('[data-link-open]');
    if(linkOpen){ openLinkedBlock(linkOpen.dataset.linkOpen); return; }
    const sessOpen = t.closest('[data-session-open]');
    if(sessOpen){ openSessionById(sessOpen.dataset.sessionOpen); return; }
    const mapOpen = t.closest('[data-map-open]');
    if(mapOpen){ openMapMarker(mapOpen.dataset.mapOpen, mapOpen.dataset.mapMarker); return; }
    const linkEdit = t.closest('[data-link-edit]');
    if(linkEdit){ openLinksDialog(linkEdit.dataset.linkEdit); return; }
    const rollAll = t.closest('[data-action="rollAll"]');
    if(rollAll){
      const b=findBlock(rollAll.dataset.rollId); if(!b) return;
      let out='';
      b.stats.forEach((s,i)=>{ out+=`${ITEMS_FOR_9[i]}: ${doOneD20()+modf(s)}  `; });
      document.getElementById('rollResult').textContent = 'Бросок всех: '+out;
      rollHistory.push('Бросок всех ПК: '+out);
      return;
    }
    const hpBtn = t.closest('[data-hp-op]');
    if(hpBtn){ hpApply(hpBtn.dataset.hpId, hpBtn.dataset.hpOp); return; }
    // кнопки действий блока: delete / collapse / expand
    const act = t.closest('[data-action]');
    if(act){
      const blockEl=act.closest('.block'); if(!blockEl) return;
      const id = act.dataset.id || blockEl.dataset.id;
      if(act.dataset.action==='delete'){ uiConfirm('Удалить блок?').then(ok=>{ if(ok) removeBlock(id); }); }
      else if(act.dataset.action==='collapse'){ collapsed.add(id); renderBlockOnly(id); save(); }
      else if(act.dataset.action==='expand'){ collapsed.delete(id); renderBlockOnly(id); save(); }
      else if(act.dataset.action==='battle'){ addBlockToBattle(findBlock(act.dataset.battleId)); }
      else if(act.dataset.action==='map'){ addBlockToMap(findBlock(act.dataset.mapId)); }
      else if(act.dataset.action==='tpl'){ saveBlockAsTemplate(findBlock(act.dataset.tplId)); }
      else if(act.dataset.action==='print'){ openPrintCard(findBlock(act.dataset.printId)); }
      return;
    }
    const resBtn = t.closest('[data-res-op]');
    if(resBtn){
      const r=findBlockRes(resBtn.dataset.resId, +resBtn.dataset.resI); if(!r) return;
      r.cur = resBtn.dataset.resOp==='inc'
        ? Math.min(r.max, r.cur+1)
        : Math.max(0, r.cur-1);
      const chip=resBtn.closest('.res-chip');
      const valEl=chip && chip.querySelector('.res-val');
      if(valEl) valEl.textContent = `${r.cur}/${r.max}`;
      if(chip) chip.classList.toggle('empty', r.cur<=0);
      save();
      return;
    }
    const resAdd = t.closest('[data-res-add]');
    if(resAdd){
      const b=findBlock(resAdd.dataset.resAdd); if(!b) return;
      if(!Array.isArray(b.res)) b.res=[];
      b.res.push({ name:'Ресурс', cur:3, max:3 });
      if(b.res.length>20) b.res.shift();
      save(); renderBlockOnly(b.id);
      return;
    }
    const resDel = t.closest('[data-res-del]');
    if(resDel){
      const b=findBlock(resDel.dataset.resDel); if(!b) return;
      b.res.splice(+resDel.dataset.resI, 1);
      save(); renderBlockOnly(b.id);
      return;
    }
  });

  canvas.addEventListener('input', e=>{
    const t = e.target;
    if(t.matches('[data-field="text"]')){
      const b=findBlock(t.dataset.id); if(b){ b.text=t.value; save(); }
      return;
    }
    if(t.matches('[data-attack]')){
      const b=findBlock(t.dataset.attack); if(b){ b.attack=t.value; save(); }
      return;
    }
    if(t.matches('[data-damage]')){
      const b=findBlock(t.dataset.damage); if(b){ b.damage=t.value; save(); }
      return;
    }
    if(t.matches('.stat input.val')){
      const b=findBlock(t.dataset.statsId); if(!b) return;
      const idx=+t.dataset.statIndex;
      b.stats[idx]=Math.max(1,Math.min(30,parseInt(t.value)||10));
      const modEl=t.parentElement.querySelector('.mod');
      if(modEl) modEl.textContent = signed(Math.floor((b.stats[idx]-10)/2));
      save();
      return;
    }
    if(t.matches('.prop input.v')){
      const b=findBlock(t.dataset.propId); if(!b) return;
      b.props[t.dataset.propKey]=t.value; save();
      return;
    }
  });

  canvas.addEventListener('change', e=>{
    const t = e.target;
    if(t.matches('.stat input.val')){
      const b=findBlock(t.dataset.statsId); if(!b) return;
      const idx=+t.dataset.statIndex;
      const v=Math.max(1,Math.min(30,parseInt(t.value)||10));
      b.stats[idx]=v; t.value=v; save();
      return;
    }
    if(t.matches('[data-width]')){
      const b=findBlock(t.dataset.width); if(!b) return;
      const v=Math.max(180,Math.min(1600,parseInt(t.value)||820));
      t.value=v; b.w=v; save();
      const el=document.querySelector('.block[data-id="'+t.dataset.width+'"]');
      if(el) el.style.width=v+'px';
      return;
    }
    if(t.matches('.hp-dmg-in')){
      hpInputDamage(t);
      return;
    }
  });

  canvas.addEventListener('focusout', e=>{
    const t = e.target;
    if(t.matches('.block-title')){
      const b=findBlock(t.dataset.title); if(!b) return;
      const val=t.textContent.trim();
      t.contentEditable='false';
      if(!val){ t.textContent=b.title||''; return; }
      b.title=val; save(); render();
      return;
    }
    if(t.matches('[data-res-name]')){
      const b=findBlock(t.dataset.resName); if(!b) return;
      const r=(b.res||[])[+t.dataset.resI]; if(!r) return;
      r.name = t.textContent.trim().slice(0,40) || 'Ресурс';
      save();
      return;
    }
  });

  canvas.addEventListener('keydown', e=>{
    const t = e.target;
    if((t.matches('.block-title') || t.matches('[data-res-name]')) && e.key==='Enter'){ e.preventDefault(); t.blur(); }
    if(t.matches('.hp-dmg-in') && e.key==='Enter'){ e.preventDefault(); t.blur(); }
  });

  canvas.addEventListener('mousedown', e=>{
    const t = e.target;
    // переименование не должно начинать drag
    if(t.closest('.block-title') || t.closest('[data-res-name]')){ e.stopPropagation(); return; }
    if(t.closest('select,input,textarea,a,button')) return;
    const handle = t.closest('[data-resize]');
    if(handle){ startBlockResize(e, handle); return; }
    if(freeLayout){
      const head = t.closest('.block-head');
      if(head) startBlockDrag(e, head);
    }
  });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeCardDrawer(); });
}

/* Точечная перерисовка одной карточки (и внешнего wrapper в свободном холсте) */
function closeCardDrawer(){
  document.querySelectorAll('#canvas .card-drawer,#canvas .card-drawer-scrim').forEach(el=> el.remove());
}
function refreshCardDrawer(id){
  const drawer=document.querySelector('#canvas .card-drawer[data-id="'+id+'"]');
  if(!drawer) return;
  const b=findBlock(id); if(!b) return;
  const body=drawer.querySelector('.card-drawer-body');
  if(body) body.innerHTML=bodyHtml(b);
}
function openCardDrawer(id){
  const host=document.getElementById('canvas');
  const b=findBlock(id); if(!b || !host) return;
  closeCardDrawer();
  const scrim=document.createElement('div'); scrim.className='card-drawer-scrim';
  const drawer=document.createElement('aside');
  drawer.className='block card-drawer'; drawer.dataset.id=id;
  drawer.innerHTML='<div class="card-drawer-head">'+
    '<input class="drawer-title" data-drawer-title="'+escapeHtml(b.id)+'" value="'+escapeHtml(b.title||'')+'" aria-label="Название карточки">'+
    '<span class="type-tag '+b.type+'">'+escapeHtml(TYPE_LABEL[b.type]||'Карточка')+'</span>'+
    '<button type="button" data-drawer-close="1" aria-label="Закрыть карточку">✕</button></div>'+
    '<div class="card-drawer-body">'+bodyHtml(b)+'</div>';
  host.appendChild(scrim); host.appendChild(drawer);
  const z = canvasZoomFactor();
  if(z !== 1) drawer.style.zoom = String(1 / z);
  const input=drawer.querySelector('[data-drawer-title]');
  if(input){
    input.addEventListener('input', ()=>{ b.title=input.value; save(); const t=host.querySelector('.block[data-id="'+id+'"] .block-title'); if(t) t.textContent=input.value; });
    input.addEventListener('keydown', e=>{ if(e.key==='Enter') input.blur(); });
  }
}
function renderBlockOnly(id){
  const b=findBlock(id); if(!b) return;
  const el=document.querySelector('#canvas .block[data-id="'+id+'"]');
  if(!el){ render(); return; }
  const freeWrap = freeLayout ? el.parentElement : null;
  if(freeWrap && freeWrap.classList.contains('canvas-free-wrap')){
    freeWrap.innerHTML = blockCard(b);
    freeWrap.style.width = (b.w||360)+'px';
  } else {
    el.outerHTML = blockCard(b);
  }
  refreshCardDrawer(id);
}
function canvasZoomFactor(){
  return typeof window.canvasZoomFactor === 'function' ? window.canvasZoomFactor() : 1;
}
function startBlockResize(e, handle){
  e.stopPropagation();
  const block=handle.closest('.block'), id=block.dataset.id, b=findBlock(id); if(!b) return;
  const z=canvasZoomFactor();
  const startX=e.clientX, startW=b.w||block.offsetWidth||820;
  block.classList.add('dragging');
  pointerDrag(e, ev=>{
    const nw=Math.max(180,Math.min(1600, startW + (ev.clientX-startX)/z));
    block.style.width=nw+'px'; b.w=nw;
  }, ()=>{
    block.classList.remove('dragging'); save();
    const inp=block.querySelector('.resize-input'); if(inp) inp.value=b.w;
  });
}
function startBlockDrag(e, head){
  const block=head.closest('.block');
  const id=block.dataset.id, b=findBlock(id); if(!b) return;
  const z=canvasZoomFactor();
  const selected = window.canvasSelected;
  const ids = (selected && selected.has(id)) ? [...selected] : [id];
  const items = [];
  ids.forEach(bid=>{
    const it = findBlock(bid);
    if(!it) return;
    const el = document.querySelector('#canvas .block[data-id="'+bid+'"]');
    const wrap = el && el.parentElement;
    if(!wrap || !wrap.classList.contains('canvas-free-wrap')) return;
    items.push({ b:it, wrap, block:el, x:it.x!=null?it.x:wrap.offsetLeft, y:it.y!=null?it.y:wrap.offsetTop });
  });
  if(!items.length){
    const wrap=block.parentElement;
    items.push({ b, wrap, block, x:b.x!=null?b.x:wrap.offsetLeft, y:b.y!=null?b.y:wrap.offsetTop });
  }
  const startX=e.clientX, startY=e.clientY;
  items.forEach(it=>{
    it.block.classList.add('dragging');
    it.b._z = Math.max(1,(it.b._z||0)+1);
    it.wrap.style.zIndex = it.b._z;
  });
  let undoPushed = false;
  pointerDrag(e, ev=>{
    const dx=(ev.clientX-startX)/z, dy=(ev.clientY-startY)/z;
    if(Math.abs(dx) > 1 || Math.abs(dy) > 1) window.canvasJustDragged = true;
    if(!undoPushed && (Math.abs(dx) > 1 || Math.abs(dy) > 1)){
      if(typeof pushUndo === 'function') pushUndo('перемещение карточек');
      undoPushed = true;
    }
    const snap = window.canvasSnapEnabled ? 24 : 1;
    items.forEach(it=>{
      it.b.x = Math.max(0, Math.round((it.x + dx)/snap)*snap);
      it.b.y = Math.max(0, Math.round((it.y + dy)/snap)*snap);
      it.wrap.style.left = it.b.x + 'px';
      it.wrap.style.top = it.b.y + 'px';
    });
  }, ()=>{
    items.forEach(it=> it.block.classList.remove('dragging'));
    save();
    setTimeout(()=>{ window.canvasJustDragged = false; }, 0);
  });
}
function toggleBlock(id){
  if(collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
  renderBlockOnly(id);
  save();
}
function removeBlock(id){
  const victim=blocks.find(b=>b.id===id);
  pushUndo('удаление блока «'+((victim&&victim.title)||'')+'»');
  blocks = blocks.filter(b=>b.id!==id);
  blocks.forEach(b=>{
    const was = Array.isArray(b.links) ? b.links : [];
    const next = was.filter(x=> x!==id && !(victim && x===victim.title && !blocks.some(o=>o.id!==id && o.title===victim.title)));
    if(next.length!==was.length) b.links = next;
  });
  try{
    if(typeof sessions !== 'undefined' && Array.isArray(sessions)){
      let changed = false;
      sessions.forEach(s=>{
        if(!Array.isArray(s.links)) return;
        const next = s.links.filter(x=> x!==id);
        if(next.length !== s.links.length){ s.links = next; changed = true; }
      });
      if(changed && typeof persistSessions === 'function') persistSessions();
    }
  }catch(e){}
  if(activeParentId===id) activeParentId=null;
  save(); render();
}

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

  panel.querySelectorAll('button').forEach(b=>{
    if(b.closest('.menu-settings')) return;
    const summary=b.closest('details.menu-group')?.querySelector('summary');
    const group=summary ? summary.textContent.replace('▾','').replace(/\s+/g,' ').trim() : 'Быстрые действия';
    b.dataset.menuGroup=group;
  });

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
    return [...panel.querySelectorAll('button')].filter(b=>b.offsetParent!==null && !b.closest('.menu-search'));
  }
  function resetMenuSearch(){
    if(search) search.value='';
    clearMenuHits();
    panel.classList.remove('searching');
    panel.querySelectorAll('[hidden]').forEach(el=>{ if(el!==empty) el.hidden=false; });
    panel.querySelectorAll('details.menu-group').forEach(d=>{ d.open=false; });
    if(empty) empty.hidden=true;
  }
  function applyMenuSearch(raw){
    const q=(raw||'').trim().toLowerCase().replace(/\s+/g,' ');
    if(!q){ resetMenuSearch(); return; }
    clearMenuHits();
    panel.classList.add('searching');
    if(empty) empty.hidden=true;
    let any=false;

    Array.from(panel.children).forEach(el=>{ if(el.matches('button, details')) el.hidden=true; });
    panel.querySelectorAll('button').forEach(b=>{ b.hidden=true; });
    panel.querySelectorAll('.menu-settings').forEach(box=>{ box.hidden=true; });

    Array.from(panel.children).forEach(el=>{
      if(!el.matches('button')) return;
      if(menuText(el).includes(q)){ el.hidden=false; any=true; markMenuHit(el,q); }
    });

    panel.querySelectorAll('details.menu-group').forEach(d=>{
      const groupMatch=menuText(d.querySelector('summary')).includes(q);
      let hit=false;
      d.querySelectorAll('button').forEach(b=>{
        if(groupMatch || menuText(b).includes(q)){
          b.hidden=false; hit=true;
          if(menuText(b).includes(q)) markMenuHit(b,q);
        }
      });
      const settings=d.querySelector('.menu-settings');
      if(settings){
        const settingsMatch=groupMatch || menuText(settings).includes(q);
        if(settingsMatch){
          settings.hidden=false;
          settings.querySelectorAll('button').forEach(b=>{ b.hidden=false; });
          hit=true;
        }
      }
      if(hit){ d.hidden=false; d.open=true; any=true; }
      else { d.hidden=true; d.open=false; }
    });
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
      if(t.closest('summary')) return;
      if(t.closest('[data-menu-close]')){ setMenu(false); return; }
      if(t.closest('[data-menu-keep]')) return;
    }
    setMenu(false);
  });
  panel.querySelectorAll('details.menu-group').forEach(d=>{
    d.addEventListener('toggle', ()=>{
      if(!d.open || panel.classList.contains('searching')) return;
      panel.querySelectorAll('details.menu-group').forEach(o=>{ if(o!==d) o.open=false; });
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

/* ═══ Звуки (Web Audio, синтез — файлов нет) ═══ */
const SOUND_KEY = 'shirma_sound_v1';
const ALARM_VOL_KEY = 'shirma_sound_alarm_v1';
let soundOn = true;
let alarmVol = 1;
function initSoundPrefs(){
  try{
    soundOn = ShiraStore.text(SOUND_KEY) !== '0';
    const a = parseFloat(ShiraStore.text(ALARM_VOL_KEY));
    if(isFinite(a)) alarmVol = Math.min(1, Math.max(0, a));
  }catch(e){}
}
let audioCtx = null;
let soundScale = 1;
function audioReady(){
  try{
    if(!soundOn) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return null;
    if(!audioCtx) audioCtx = new AC();
    if(audioCtx.state==='suspended') audioCtx.resume();
    return audioCtx;
  }catch(e){ return null; }
}
function beep(freq, dur, type, vol, delay){
  try{
    const ctx=audioReady(); if(!ctx) return;
    const t0 = ctx.currentTime + (delay||0);
    const o=ctx.createOscillator(), g=ctx.createGain();
    o.type = type||'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(Math.max(.0001,(vol||.07)*soundScale), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0+dur+0.05);
  }catch(e){}
}
function alarmSound(){
  try{
    for(let i=0;i<4;i++){
      beep(880,.13,'square',.05,i*.42);
      beep(1320,.13,'square',.045,i*.42+.14);
    }
    beep(660,.18,'triangle',.04,1.74);
  }catch(e){}
}
function playSound(name){
  if(!soundOn) return;
  soundScale = name==='alarm' ? alarmVol : 1;
  if(name==='turn'){ beep(500,.08,'triangle'); beep(760,.11,'triangle',.05,.08); }
  else if(name==='crit'){ beep(660,.09,'square',.05); beep(880,.09,'square',.05,.09); beep(1320,.16,'square',.04,.18); }
  else if(name==='tick'){ beep(880,.04,'sine',.03); }
  else if(name==='round'){ beep(560,.09,'sine'); beep(560,.09,'sine',.06,.15); }
  else if(name==='ding'){ beep(980,.14,'sine'); beep(1470,.22,'sine',.05,.12); }
  else if(name==='alarm'){ alarmSound(); }
  soundScale = 1;
}
const soundBtn = document.getElementById('btnSound');
const soundMenu = document.getElementById('soundMenu');
const soundEnabled = document.getElementById('soundEnabled');
const soundAlarmVol = document.getElementById('soundAlarmVol');
function soundBtnState(){
  if(!soundBtn) return;
  soundBtn.title = soundOn ? 'Звуки включены — громкость' : 'Звуки выключены — включить';
  soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  soundBtn.setAttribute('aria-expanded', soundMenu && soundMenu.classList.contains('open') ? 'true' : 'false');
}
function syncSoundUI(){
  if(soundEnabled) soundEnabled.checked = soundOn;
  if(soundAlarmVol) soundAlarmVol.value = String(Math.round(alarmVol*100));
  soundBtnState();
}
function closeSoundMenu(){
  if(soundMenu) soundMenu.classList.remove('open');
  soundBtnState();
}
if(soundBtn && soundMenu){
  soundBtn.addEventListener('click', e=>{
    e.stopPropagation();
    soundMenu.classList.toggle('open');
    soundBtnState();
  });
  document.addEventListener('click', e=>{
    if(!soundMenu.classList.contains('open')) return;
    if(e.target.closest('.sound-wrap')) return;
    closeSoundMenu();
  });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeSoundMenu(); });
}
if(soundEnabled) soundEnabled.addEventListener('change', ()=>{
  soundOn = !!soundEnabled.checked;
  try{ ShiraStore.setText(SOUND_KEY, soundOn?'1':'0'); }catch(e){}
  soundBtnState();
});
if(soundAlarmVol) soundAlarmVol.addEventListener('input', ()=>{
  alarmVol = Math.min(1, Math.max(0, (parseInt(soundAlarmVol.value,10)||0)/100));
  try{ ShiraStore.setText(ALARM_VOL_KEY, String(alarmVol)); }catch(e){}
});
if(soundAlarmVol) soundAlarmVol.addEventListener('change', ()=> playSound('alarm'));
syncSoundUI();

/* ═══ Таймер боя: 1 раунд = 6 секунд ═══ */
let timerRunning=false, timerSeconds=0, timerInterval=null;
const timerBtn = document.getElementById('btnTimer');
const timerLbl = document.createElement('span');
timerLbl.className='hint'; timerLbl.id='timerLabel';
if(timerBtn && timerBtn.parentElement) timerBtn.parentElement.insertBefore(timerLbl, timerBtn.nextSibling);
function paintTimer(){
  const rounds=Math.floor(timerSeconds/6), s=timerSeconds%6;
  timerLbl.textContent = timerRunning
    ? `раунд ${rounds+1} · ${s}с`
    : (timerSeconds ? `таймер: ${timerSeconds}с (${rounds+1} раунд)` : '');
}
function timerToggle(){
  if(timerRunning){
    clearInterval(timerInterval); timerRunning=false;
    playSound('ding'); toast('Таймер остановлен');
  } else {
    audioReady();
    timerRunning=true;
    timerInterval=setInterval(()=>{
      timerSeconds++;
      const roundTick = timerSeconds%6===0;
      paintTimer();
      if(roundTick) playSound('round'); else playSound('tick');
    },1000);
    toast('Секундомер боя: 1 раунд = 6 секунд');
  }
  if(timerBtn) timerBtn.textContent = timerRunning?'⏹':'⏱ 6с';
  paintTimer();
}
if(timerBtn) timerBtn.addEventListener('click', timerToggle);

/* ═══ Вид карточек: обычные / компактные / плотная сетка ═══ */
const DENSITY_KEY = 'shirma_density_v1';
const DENSITY_MODES = ['', 'compact'];
const DENSITY_LABEL = { '': 'Обычные карточки', compact: 'Компактные карточки' };
function applyDensity(v){
  if(v === 'compact') document.documentElement.setAttribute('data-density', v);
  else document.documentElement.removeAttribute('data-density');
}
function initDensity(){
  let v = '';
  try{ v = ShiraStore.text(DENSITY_KEY) || ''; }catch(e){}
  if(DENSITY_MODES.indexOf(v) < 0) v = '';
  applyDensity(v);
}
(function(){
  const btn = document.getElementById('btnDensity');
  if(!btn) return;
  const cur = ()=> document.documentElement.getAttribute('data-density') || '';
  const sync = ()=>{
    const v = cur();
    btn.setAttribute('aria-pressed', v ? 'true' : 'false');
    btn.title = 'Вид карточек: ' + (DENSITY_LABEL[v] || DENSITY_LABEL['']);
  };
  sync();
  btn.addEventListener('click', ()=>{
    const v = cur();
    const next = DENSITY_MODES[(DENSITY_MODES.indexOf(v) + 1) % DENSITY_MODES.length];
    applyDensity(next);
    try{ ShiraStore.setText(DENSITY_KEY, next); }catch(e){}
    sync();
    toast(DENSITY_LABEL[next]);
  });
})();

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
onUiReady(initSoundPrefs);
onUiReady(initDensity);

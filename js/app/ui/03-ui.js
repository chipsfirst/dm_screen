/* ═══ Делегирование событий канваса ═══
   Один набор слушателей на #canvas вместо повторного биндинга после каждого рендера;
   карточки обновляются точечно через renderBlockOnly(). */
function handleBlockAction(t){
  const act = t.closest('[data-action]');
  if(!act) return false;
  const blockEl = act.closest('.block'); if(!blockEl) return false;
  const id = act.dataset.id || blockEl.dataset.id;
  if(act.dataset.action==='delete'){
    uiConfirm('Удалить блок?').then(ok=>{ if(ok){ closeCardDrawer(); removeBlock(id); } });
    return true;
  }
  if(act.dataset.action==='collapse'){ collapsed.add(id); renderBlockOnly(id); save(); return true; }
  if(act.dataset.action==='expand'){ collapsed.delete(id); renderBlockOnly(id); save(); return true; }
  if(act.dataset.action==='battle'){ addBlockToBattle(findBlock(act.dataset.battleId)); return true; }
  if(act.dataset.action==='map'){ addBlockToMap(findBlock(act.dataset.mapId)); return true; }
  if(act.dataset.action==='tpl'){ saveBlockAsTemplate(findBlock(act.dataset.tplId)); return true; }
  if(act.dataset.action==='print'){ openPrintCard(findBlock(act.dataset.printId)); return true; }
  return false;
}
/* ═══ Контекстное меню карточки (ПКМ) ═══ */
let ctxMenuEl = null;
function closeBlockMenu(){
  if(ctxMenuEl){ ctxMenuEl.remove(); ctxMenuEl = null; }
  document.removeEventListener('mousedown', onCtxOutside, true);
  document.removeEventListener('keydown', onCtxKey, true);
}
function onCtxOutside(e){ if(ctxMenuEl && !ctxMenuEl.contains(e.target)) closeBlockMenu(); }
function onCtxKey(e){ if(e.key === 'Escape'){ e.preventDefault(); closeBlockMenu(); } }
function duplicateBlock(id){
  const b = findBlock(id); if(!b) return;
  if(typeof pushUndo === 'function') pushUndo('дублирование блока «'+(b.title||'')+'»');
  const copy = JSON.parse(JSON.stringify(b));
  copy.id = (typeof uniq === 'function') ? uniq() : ('b' + Date.now().toString(36));
  copy.uid = (typeof uniq === 'function') ? uniq() : String(Date.now());
  copy.title = (b.title || 'Без названия') + ' (копия)';
  copy.links = [];
  if(copy.x != null && copy.y != null){ copy.x = (+copy.x || 0) + 24; copy.y = (+copy.y || 0) + 24; }
  blocks.push(copy);
  save(); render();
  if(typeof toast === 'function'){
    toast('Карточка дублирована', { action:{ label:'Отменить', onClick:()=>{ if(typeof undoLast === 'function') undoLast(); } } });
  }
}
function openBlockMenu(id, x, y){
  closeBlockMenu();
  const b = findBlock(id); if(!b) return;
  const menu = document.createElement('div');
  menu.className = 'ctx-menu';
  menu.setAttribute('role','menu');
  const entries = [{ label:'Открыть карточку', run:()=> openCardDrawer(id), danger:false }];
  if(b.type === 'pc' || b.type === 'mob'){
    if(typeof addBlockToBattle === 'function') entries.push({ label:'В бой', run:()=> addBlockToBattle(b), danger:false });
    if(typeof addBlockToMap === 'function') entries.push({ label:'На карту', run:()=> addBlockToMap(b), danger:false });
  }
  if(typeof openPrintCard === 'function') entries.push({ label:'Печать', run:()=> openPrintCard(b), danger:false });
  entries.push({ label:'Дублировать', run:()=> duplicateBlock(id), danger:false });
  entries.push({ label:'Удалить', run:()=>{
    const ask = (typeof uiConfirm === 'function') ? uiConfirm('Удалить блок?') : Promise.resolve(true);
    ask.then(ok=>{ if(ok){ closeCardDrawer(); removeBlock(id); } });
  }, danger:true });
  entries.forEach(en=>{
    const btn = document.createElement('button');
    btn.type = 'button'; btn.setAttribute('role','menuitem');
    if(en.danger) btn.className = 'ctx-danger';
    btn.textContent = en.label;
    btn.addEventListener('click', ()=>{ closeBlockMenu(); try{ en.run(); }catch(e){} });
    menu.appendChild(btn);
  });
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  const px = Math.max(6, Math.min(x, window.innerWidth - r.width - 6));
  const py = Math.max(6, Math.min(y, window.innerHeight - r.height - 6));
  menu.style.left = px + 'px';
  menu.style.top = py + 'px';
  ctxMenuEl = menu;
  setTimeout(()=>{
    document.addEventListener('mousedown', onCtxOutside, true);
    document.addEventListener('keydown', onCtxKey, true);
  }, 0);
}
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
  canvas.addEventListener('contextmenu', e=>{
    const blockEl = e.target.closest ? e.target.closest('.block[data-id]') : null;
    if(!blockEl) return;
    e.preventDefault();
    openBlockMenu(blockEl.dataset.id, e.clientX, e.clientY);
  });

  canvas.addEventListener('click', e=>{
    const t = e.target;
    if(t.closest('[data-drawer-close]') || t.closest('.card-drawer-scrim')){ closeCardDrawer(); return; }
    if(t.closest('.card-drawer')){
      const notesEd = t.closest('[data-notes-edit]');
      if(notesEd){
        const wrap = notesEd.closest('.sheet-notes-wrap');
        if(wrap){
          wrap.classList.add('editing');
          const ta = wrap.querySelector('.sn-editarea');
          if(ta){ ta.hidden = false; try{ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }catch(e){} }
        }
        return;
      }
      const sheetRoll = t.closest('[data-sheet-roll]');
      if(sheetRoll){
        const b = findBlock(sheetRoll.dataset.rollId);
        if(!b) return;
        const kind = sheetRoll.dataset.sheetRoll === 'attack' ? 'attack' : 'damage';
        const idx = sheetRoll.dataset.atkI != null ? +sheetRoll.dataset.atkI : -1;
        const attack = (idx >= 0 && Array.isArray(b.attacks) && b.attacks[idx]) ? b.attacks[idx] : null;
        const val = String(attack ? (kind === 'attack' ? attack.attack : attack.damage) : (kind === 'attack' ? b.attack : b.damage) || '').trim();
        if(!val){ if(typeof toast === 'function') toast(kind === 'attack' ? 'Укажите бонус атаки' : 'Укажите запись урона'); return; }
        const label = (b.title || '') + (attack && attack.name ? ' — ' + attack.name : '');
        if(typeof rollFormula === 'function') rollFormula(val, kind, label);
        return;
      }
      const atkAdd = t.closest('[data-atk-add]');
      if(atkAdd){
        const b = findBlock(atkAdd.dataset.atkAdd);
        if(!b) return;
        if(!Array.isArray(b.attacks)){
          b.attacks = [];
          if(String(b.attack||'').trim() || String(b.damage||'').trim()){
            b.attacks.push({ name:'', attack:String(b.attack||''), damage:String(b.damage||'') });
          }
        }
        if(b.attacks.length < 12) b.attacks.push({ name:'', attack:'', damage:'' });
        if(b.attacks[0]){ b.attack = b.attacks[0].attack || ''; b.damage = b.attacks[0].damage || ''; }
        save(); renderBlockOnly(b.id);
        return;
      }
      const atkDel = t.closest('[data-atk-del]');
      if(atkDel){
        const b = findBlock(atkDel.dataset.atkDel);
        if(!b || !Array.isArray(b.attacks)) return;
        b.attacks.splice(+atkDel.dataset.atkI, 1);
        if(!b.attacks.length) b.attacks = [];
        b.attack = b.attacks[0] ? (b.attacks[0].attack || '') : '';
        b.damage = b.attacks[0] ? (b.attacks[0].damage || '') : '';
        save(); renderBlockOnly(b.id);
        return;
      }
      if(handleBlockAction(t)) return;
    }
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
      if(rollHistory.length>12) rollHistory.shift();
      if(typeof window.renderRollHistory === 'function') window.renderRollHistory();
      return;
    }
    const hpBtn = t.closest('[data-hp-op]');
    if(hpBtn){ hpApply(hpBtn.dataset.hpId, hpBtn.dataset.hpOp); return; }
    if(t.closest('[data-inv-open]')){ if(typeof window.openInventory === 'function') window.openInventory(); return; }
    // кнопки действий блока: delete / collapse / expand
    if(handleBlockAction(t)) return;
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
      b.res.push({ name:'Ресурс', cur:3, max:3, rec:'long' });
      if(b.res.length>20) b.res.shift();
      save(); renderBlockOnly(b.id);
      return;
    }
    const resRec = t.closest('[data-res-rec]');
    if(resRec){
      const r=findBlockRes(resRec.dataset.resRec, +resRec.dataset.resI); if(!r) return;
      r.rec = r.rec === 'short' ? 'long' : 'short';
      save(); renderBlockOnly(resRec.dataset.resRec);
      return;
    }
    const restBtn = t.closest('[data-rest]');
    if(restBtn){ blockRest(restBtn.dataset.restId, restBtn.dataset.rest); return; }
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
    if(t.matches('[data-atk-field]')){
      const b=findBlock(t.dataset.atkId); const i=+t.dataset.atkI;
      if(b && Array.isArray(b.attacks) && b.attacks[i]){
        const field=t.dataset.atkField==='damage'?'damage':'attack';
        b.attacks[i][field]=t.value;
        if(i===0){ if(field==='attack') b.attack=t.value; else b.damage=t.value; }
        save();
      }
      return;
    }
    if(t.matches('[data-atk-name]')){
      const b=findBlock(t.dataset.atkName); const i=+t.dataset.atkI;
      if(b && Array.isArray(b.attacks) && b.attacks[i]){ b.attacks[i].name=t.value; save(); }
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
    if(t.matches('input.v[data-prop-key]')){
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
    if(t.matches('input.v[data-prop-key]')){
      const key=t.dataset.propKey;
      if(key==='HP'||key==='ХП') renderBlockOnly(t.dataset.propId);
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
    if(t.matches('.sn-editarea')){
      const id=t.dataset.id, b=findBlock(id);
      if(b){ b.text=t.value; save(); }
      const wrap=t.closest('.sheet-notes-wrap');
      if(wrap){
        wrap.classList.remove('editing');
        t.hidden = true;
        const view = wrap.querySelector('.sheet-notes-view');
        if(view && b && typeof sheetNotesViewHtml === 'function') view.innerHTML = sheetNotesViewHtml(b);
      }
      return;
    }
  });

  canvas.addEventListener('keydown', e=>{
    const t = e.target;
    if((t.matches('.block-title') || t.matches('[data-res-name]')) && e.key==='Enter'){ e.preventDefault(); t.blur(); }
    if(t.matches('.hp-dmg-in') && e.key==='Enter'){ e.preventDefault(); t.blur(); }
    if(t.matches('[data-attack],[data-damage]') && (e.key==='Enter' || e.key===' ')){
      e.preventDefault();
      const b=findBlock(t.dataset.attack||t.dataset.damage);
      if(b){
        const kind=t.matches('[data-attack]')?'attack':'damage';
        const val=String(kind==='attack'?b.attack:b.damage||'').trim();
        if(val && typeof rollFormula==='function') rollFormula(val, kind, b.title||'');
      }
      return;
    }
    if(t.matches('[data-atk-field]') && (e.key==='Enter' || e.key===' ')){
      e.preventDefault();
      const b=findBlock(t.dataset.atkId); const i=+t.dataset.atkI;
      const atk=b && Array.isArray(b.attacks) ? b.attacks[i] : null;
      if(atk){
        const kind=t.dataset.atkField==='damage'?'damage':'attack';
        const val=String(atk[kind]||'').trim();
        if(val && typeof rollFormula==='function') rollFormula(val, kind, (b.title||'')+(atk.name?' — '+atk.name:''));
      }
      return;
    }
    if(t.matches('.sn-editarea') && e.key==='Escape'){ e.preventDefault(); t.blur(); }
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
  if(typeof toast === 'function'){
    toast('Блок «'+((victim&&victim.title)||'')+'» удалён', { action:{ label:'Отменить', onClick:()=>{ if(typeof undoLast === 'function') undoLast(); } } });
  }
}

Object.assign(window, {
  initCanvasEvents, openCardDrawer, renderBlockOnly
});

export { initCanvasEvents, openCardDrawer, canvasZoomFactor };

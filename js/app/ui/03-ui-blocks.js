import { save, pushUndo, findBlock, toast, undoLast } from '../core/01-state.js';
import { render, bodyHtml, blockCard, escapeHtml } from './02-render.js';
/* ═══ Операции с карточками: карточка-панель, точечная перерисовка, перетаскивание, удаление ═══ */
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
if(typeof window !== 'undefined'){
  window.refreshOpenCardDrawers = function(){
    document.querySelectorAll('#canvas .card-drawer').forEach(d => { if(d.dataset.id) refreshCardDrawer(d.dataset.id); });
  };
}
function drawerMeta(b){
  const p=b.props||{}, md=b.mdata||{};
  if(b.type==='pc'){
    return [p['Класс'], p['Раса']||p['Вид']].filter(x=>x && String(x).trim()).map(x=>String(x).trim()).join(' · ');
  }
  if(b.type==='mob') return String(p['Тип'] || md.type || '').trim();
  return '';
}
function openCardDrawer(id){
  const host=document.getElementById('canvas');
  const b=findBlock(id); if(!b || !host) return;
  closeCardDrawer();
  const scrim=document.createElement('div'); scrim.className='card-drawer-scrim';
  const drawer=document.createElement('aside');
  drawer.className='block card-drawer note-drawer c-'+b.type; drawer.dataset.id=id;
  drawer.setAttribute('role','dialog'); drawer.setAttribute('aria-modal','true');
  drawer.setAttribute('aria-label','Карточка «'+(b.title||'')+'»');
  const meta=drawerMeta(b);
  drawer.innerHTML='<div class="card-drawer-head note-drawer-head">'+
    '<span class="note-drawer-type">'+escapeHtml(TYPE_LABEL[b.type]||'Карточка')+'</span>'+
    '<button type="button" class="note-drawer-close" data-drawer-close="1" aria-label="Закрыть карточку">✕</button></div>'+
    '<div class="note-drawer-scroll">'+
      '<input class="drawer-title note-drawer-title" data-drawer-title="'+escapeHtml(b.id)+'" value="'+escapeHtml(b.title||'')+'" aria-label="Название карточки">'+
      (meta ? '<div class="note-drawer-meta">'+escapeHtml(meta)+'</div>' : '')+
      '<div class="card-drawer-body note-drawer-body">'+bodyHtml(b)+'</div>'+
    '</div>';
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

export { closeCardDrawer, refreshCardDrawer, openCardDrawer, renderBlockOnly, canvasZoomFactor, startBlockResize, startBlockDrag, removeBlock };

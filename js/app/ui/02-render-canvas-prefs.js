import { ShiraStore } from '../core/00-storage.js';

function initCanvasPrefs(){
  try{
    const v = +ShiraStore.text('shirma_canvas_cols');
    if(v >= 2 && v <= 4) canvasCols = v;
    if(ShiraStore.text('shirma_canvas_view') === 'list') canvasView = 'list';
    const sc = JSON.parse(ShiraStore.text('shirma_canvas_sections') || '[]');
    if(Array.isArray(sc)) sectionCollapsed = new Set(sc.map(String));
  }catch(e){}
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initCanvasPrefs, { once:true });
} else {
  initCanvasPrefs();
}

function canvasEffectiveCols(){
  if(freeLayout) return canvasCols;
  if(canvasView === 'list') return 1;
  if(innerWidth < 900) return 1;
  if(innerWidth < 1200) return Math.min(canvasCols, 2);
  return canvasCols;
}
function saveCanvasView(){
  try{
    ShiraStore.setText('shirma_canvas_view', canvasView);
    ShiraStore.setText('shirma_canvas_sections', JSON.stringify([...sectionCollapsed]));
  }catch(e){}
}
function canvasGroups(list){
  const defs = [['pc','Персонажи'],['mob','Монстры'],['note','Заметки'],['rule','Правила'],['img','Файлы']];
  const groups = [];
  defs.forEach(([type,title])=>{
    const items = list.filter(b=> b.type === type);
    if(items.length) groups.push({ key:type, title, items });
  });
  const other = list.filter(b=> !defs.some(([t])=> b.type===t));
  if(other.length) groups.push({ key:'other', title:'Другое', items:other });
  return groups;
}
function cardMatchesQuery(b, q){
  if(!q) return true;
  const props = Object.values(b.props||{}).join(' ').toLowerCase();
  return (b.title||'').toLowerCase().includes(q) || (b.text||'').toLowerCase().includes(q) || props.includes(q);
}
function updateCanvasTools(){
  document.querySelectorAll('.canvas-cols button').forEach(b=>{
    b.classList.toggle('on', (+b.dataset.cols||0) === canvasCols);
    b.disabled = canvasView === 'list';
  });
  document.querySelectorAll('.canvas-view button').forEach(b=>{
    b.classList.toggle('on', (b.dataset.view || 'grid') === canvasView);
  });
  const all = (typeof blocks !== 'undefined' && Array.isArray(blocks)) ? blocks : [];
  const counts = { all: all.length };
  all.forEach(b => { const t = b && b.type; if(t) counts[t] = (counts[t] || 0) + 1; });
  document.querySelectorAll('[data-type-filter]').forEach(b=>{
    const key = b.dataset.typeFilter || 'all';
    if(!b.dataset.label) b.dataset.label = (b.textContent || '').trim();
    b.innerHTML = b.dataset.label + ' <span class="ct-n">' + (counts[key] || 0) + '</span>';
    b.setAttribute('aria-pressed', key === canvasTypeFilter ? 'true' : 'false');
  });
  const tools = document.querySelector('.canvas-tools');
  if(tools) tools.classList.toggle('mode-list', canvasView === 'list');
}

export { canvasEffectiveCols, saveCanvasView, canvasGroups, cardMatchesQuery, updateCanvasTools };

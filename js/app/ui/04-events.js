import { ShiraStore } from '../core/00-storage.js';
/* Клик по числам в статблоке: бросок и запись в журнал боя */
(function(){
  function activate(e){
    const t = e.target && e.target.closest ? e.target.closest('[data-roll]') : null;
    if(!t) return;
    if(t.closest('button,a,input,select,textarea')) return;
    e.preventDefault(); e.stopPropagation();
    const scope = t.closest('.block,.best-card,.battle-card,.modal');
    const titleEl = scope && (scope.querySelector('.block-title') || scope.querySelector('.bh-name') || scope.querySelector('#battleStatTitle') || scope.querySelector('.bt-name'));
    const label = (t.dataset.rollLabel || (titleEl && titleEl.textContent) || '').trim();
    if(typeof rollFormula === 'function') rollFormula(t.dataset.roll, t.dataset.kind || 'damage', label);
  }
  document.addEventListener('click', activate, true);
  document.addEventListener('keydown', e=>{
    if(e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target && e.target.closest ? e.target.closest('[data-roll]') : null;
    if(!t) return;
    if(t.closest('button,a,input,select,textarea')) return;
    activate(e);
  }, true);
})();
/* ════════════ Events ════════════ */
document.getElementById('addPc').addEventListener('click', ()=> addBlock('pc'));
(function(){
  const pc = document.getElementById('addPcTop');
  if(pc) pc.addEventListener('click', ()=> addBlock('pc'));
  const note = document.getElementById('addNoteTop');
  if(note) note.addEventListener('click', ()=> addBlock('note'));
  const cm = document.getElementById('createMobTop');
  if(cm) cm.addEventListener('click', ()=>{
    renderMobPresets();
    openModal(document.getElementById('mobPresetModal'), cm);
  });
  const closePresets = document.getElementById('mobPresetClose');
  const presetModal = document.getElementById('mobPresetModal');
  if(closePresets) closePresets.addEventListener('click', ()=> closeModal(presetModal));
  if(presetModal) presetModal.addEventListener('click', e=>{ if(e.target===presetModal) closeModal(presetModal); });
  const am = document.getElementById('addMobTop');
  if(am) am.addEventListener('click', ()=>{ const b=document.getElementById('btnBestiary'); if(b) b.click(); });
  document.querySelectorAll('[data-menu-target]').forEach(b=>{
    b.addEventListener('click', ()=>{ const t=document.getElementById(b.dataset.menuTarget); if(t) t.click(); });
  });
})();

/* ═══ Ширма: фильтр, число колонок, свернуть всё ═══ */
(function(){
  const filter = document.getElementById('canvasFilter');
  if(filter){
    filter.addEventListener('input', ()=>{
      canvasQuery = filter.value.trim().toLowerCase();
      render();
    });
  }
  const sortSel = document.getElementById('canvasSort');
  if(sortSel){
    sortSel.addEventListener('change', ()=>{ render(); });
  }
  document.querySelectorAll('.canvas-cols button').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const n = +btn.dataset.cols || 3;
      canvasCols = Math.max(2, Math.min(4, n));
      try{ ShiraStore.setText('shirma_canvas_cols', String(canvasCols)); }catch(e){}
      render();
    });
  });
  document.querySelectorAll('.canvas-view button').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      canvasView = btn.dataset.view === 'list' ? 'list' : 'grid';
      saveCanvasView();
      render();
    });
  });
  const canvasEl = document.getElementById('canvas');
  if(canvasEl) canvasEl.addEventListener('click', e=>{
    const t = e.target && e.target.closest ? e.target.closest('[data-section]') : null;
    if(!t) return;
    const key = t.dataset.section;
    if(sectionCollapsed.has(key)) sectionCollapsed.delete(key); else sectionCollapsed.add(key);
    saveCanvasView();
    render();
  });
  let rt = 0;
  window.addEventListener('resize', ()=>{
    clearTimeout(rt);
    rt = setTimeout(()=> render(), 150);
  });
})();

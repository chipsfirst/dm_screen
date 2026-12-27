import { ShiraStore } from '../core/00-storage.js';
import { openCardDrawer } from './03-ui.js';
import { closeModal } from './06-modals.js';
import { render } from './02-render.js';
import { addBlock } from '../data/05-rules.js';
import { CanvasLinks } from './33-canvas-links.js';
import { CanvasMinimap } from './33-canvas-minimap.js';
import { CanvasArrange } from './33-canvas-arrange.js';
import { CanvasSelect } from './33-canvas-select.js';
/* Свободный холст: режим доски, панорама и масштаб. */
(function(){
  const canvas = document.getElementById('canvas');
  const toggle = document.getElementById('canvasFreeToggle');
  const zoomBar = document.getElementById('canvasZoomBar');
  const zoomVal = document.getElementById('canvasZoomVal');
  const minimap = document.getElementById('canvasMinimap');
  const miniCards = document.getElementById('canvasMinimapCards');
  const miniView = document.getElementById('canvasMinimapView');
  const linkModal = document.getElementById('linkModal');
  const linkLabel = document.getElementById('linkLabel');
  const linkType = document.getElementById('linkType');
  const linkSave = document.getElementById('linkSave');
  const linkDelete = document.getElementById('linkDelete');
  const linkClose = document.getElementById('linkClose');
  if(!canvas || !toggle) return;
  const MODE_KEY = 'shirma_canvas_free_v1';
  const ZOOM_KEY = 'shirma_canvas_zoom_v1';
  let zoom = 1;
  const selected = new Set();
  let lastPoint = null;
  let snapEnabled = true;
  try{
    const z = +ShiraStore.text(ZOOM_KEY);
    if(Number.isFinite(z) && z >= 0.3 && z <= 1.5) zoom = z;
    const sn = ShiraStore.text('shirma_canvas_snap');
    if(sn === '0') snapEnabled = false;
  }catch(e){}
  window.canvasSnapEnabled = snapEnabled;
  function pointAt(e){
    const cr = canvas.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - cr.left) / zoom + canvas.scrollLeft),
      y: Math.round((e.clientY - cr.top) / zoom + canvas.scrollTop),
    };
  }
  window.canvasInsertPoint = ()=>{
    if(!freeLayout || !lastPoint) return null;
    const p = lastPoint; lastPoint = null; return p;
  };

  function editable(el){
    return !!(el && (el.matches('input,textarea,select') || el.isContentEditable));
  }
  function sync(){
    toggle.setAttribute('aria-pressed', freeLayout ? 'true' : 'false');
    toggle.classList.toggle('on', freeLayout);
    if(zoomBar) zoomBar.hidden = !freeLayout;
    if(zoomVal) zoomVal.textContent = Math.round(zoom * 100) + '%';
    document.querySelectorAll('.canvas-cols').forEach(el=>{ el.style.display = freeLayout ? 'none' : ''; });
    if(minimap) minimap.hidden = !freeLayout;
    const fab=document.getElementById('canvasFabBar');
    if(fab) fab.hidden = !freeLayout;
    const snapBtn=document.getElementById('canvasSnapBtn');
    if(snapBtn) snapBtn.setAttribute('aria-pressed', snapEnabled?'true':'false');
  }
  function applyZoom(){
    canvas.style.zoom = freeLayout ? String(zoom) : '';
    canvas.querySelectorAll('.card-drawer').forEach(d=>{
      if(freeLayout && zoom !== 1) d.style.zoom = String(1 / zoom); else d.style.zoom = '';
    });
    sync();
    scheduleLinks();
    drawMinimap();
    try{ ShiraStore.setText(ZOOM_KEY, String(zoom)); }catch(e){}
  }
  function setZoom(z){
    zoom = Math.max(0.3, Math.min(1.5, Math.round(z * 100) / 100));
    applyZoom();
  }
  function setMode(free){
    freeLayout = !!free;
    try{ ShiraStore.setText(MODE_KEY, freeLayout ? '1' : '0'); }catch(e){}
    if(typeof render === 'function') render();
    applyZoom();
    if(freeLayout){
      setTimeout(()=>fitAll(), 120);
    } else {
      selected.clear();
      applySelection();
    }
  }

  const canvasMinimap = CanvasMinimap.create({
    canvas, minimap, miniCards, miniView,
    isFree: () => freeLayout
  });
  const { drawMinimap, jumpMini } = canvasMinimap;
  const canvasSelect = CanvasSelect.create({
    canvas, selected, getZoom: () => zoom
  });
  const { applySelection, startMarquee } = canvasSelect;
  const canvasLinks = CanvasLinks.create({
    canvas,
    isFree: () => freeLayout,
    getZoom: () => zoom,
    applySelection,
    drawMinimap,
    linkModal, linkLabel, linkType
  });
  const { drawLinks, startLink, scheduleLinks, openLinkEditor, saveLinkEditor, deleteLinkEditor } = canvasLinks;
  function fitAll(){
    const wraps = [...canvas.querySelectorAll('.canvas-free-wrap')];
    if(!wraps.length) return;
    let maxX=1,maxY=1;
    wraps.forEach(w=>{ maxX=Math.max(maxX,w.offsetLeft+w.offsetWidth+60); maxY=Math.max(maxY,w.offsetTop+w.offsetHeight+60); });
    const rect = canvas.getBoundingClientRect();
    const fab = document.getElementById('canvasFabBar');
    const fabH = fab && !fab.hidden ? fab.offsetHeight + 16 : 0;
    const z = Math.min(1, (rect.width-40)/maxX, (rect.height-fabH-20)/maxY);
    setZoom(Math.max(0.3,z));
    setTimeout(()=>{ canvas.scrollLeft=0; canvas.scrollTop=0; drawMinimap(); }, 60);
  }


  const canvasArrange = CanvasArrange.create({
    canvas, selected, fitAll, scheduleLinks
  });
  const { arrangeCanvas, alignSelected } = canvasArrange;
  window.canvasSelected = selected;
  window.drawCanvasLinks = drawLinks;
  window.canvasZoomFactor = ()=> freeLayout ? zoom : 1;
  window.setCanvasMode = setMode;

  toggle.addEventListener('click', ()=> setMode(!freeLayout));
  document.getElementById('canvasZoomOut')?.addEventListener('click', ()=> setZoom(zoom - 0.1));
  document.getElementById('canvasZoomIn')?.addEventListener('click', ()=> setZoom(zoom + 0.1));
  document.getElementById('canvasZoomFit')?.addEventListener('click', fitAll);
  document.getElementById('canvasZoomReset')?.addEventListener('click', ()=>{
    canvas.scrollTo({ left:0, top:0, behavior:'smooth' });
    setZoom(1);
  });
  canvas.addEventListener('wheel', e=>{
    if(!freeLayout || !e.ctrlKey) return;
    e.preventDefault();
    setZoom(zoom + (e.deltaY < 0 ? 0.1 : -0.1));
  }, { passive:false });

  let miniDown = false;
  if(minimap){
    minimap.addEventListener('pointerdown', e=>{ miniDown=true; e.preventDefault(); jumpMini(e); if(minimap.setPointerCapture) minimap.setPointerCapture(e.pointerId); });
    window.addEventListener('pointermove', e=>{ if(miniDown) jumpMini(e); });
    window.addEventListener('pointerup', ()=>{ miniDown=false; });
  }
  canvas.addEventListener('scroll', drawMinimap, {passive:true});

  let space = false;
  document.addEventListener('keydown', e=>{
    if(e.code !== 'Space' || editable(e.target) || !freeLayout) return;
    if(document.getElementById('view-chars')?.hidden) return;
    space = true;
    e.preventDefault();
  });
  document.addEventListener('keyup', e=>{ if(e.code === 'Space') space = false; });

  canvas.addEventListener('pointermove', e=>{
    if(!freeLayout) return;
    lastPoint = pointAt(e);
  });
  canvas.addEventListener('pointerdown', e=>{
    if(!freeLayout) return;
    const port = e.target.closest('.canvas-port');
    if(port){ e.preventDefault(); e.stopPropagation(); startLink(e, port); return; }
    if(e.target.closest('.block')) return;
    if(e.button===0 && (!e.pointerType || e.pointerType === 'mouse') && !e.altKey && !space && !e.target.closest('.canvas-links')){
      e.preventDefault(); startMarquee(e); return;
    }
    if(!(e.button === 1 || e.altKey || space)) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY;
    const sl = canvas.scrollLeft, st = canvas.scrollTop;
    canvas.classList.add('panning');
    if(canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    const move = ev=>{
      canvas.scrollLeft = sl - (ev.clientX - sx);
      canvas.scrollTop = st - (ev.clientY - sy);
    };
    const up = ()=>{
      canvas.classList.remove('panning');
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  });

  canvas.addEventListener('dblclick', e=>{
    if(!freeLayout) return;
    if(e.target.closest('.canvas-port') || e.target.closest('.canvas-links')) return;
    const w = e.target.closest('.canvas-free-wrap');
    if(w){
      if(window.matchMedia('(pointer:coarse)').matches) return;
      const el = w.querySelector('.block[data-id]');
      if(el) openCardDrawer(el.dataset.id);
      return;
    }
    lastPoint = pointAt(e);
    addBlock('note');
  });

  canvas.addEventListener('click', e=>{
    const linkPath = e.target.closest && e.target.closest('#canvasLinks path[data-src]');
    if(linkPath){
      openLinkEditor(linkPath.dataset.src, linkPath.dataset.link);
      return;
    }
    if(!freeLayout) return;
    const w = e.target.closest('.canvas-free-wrap');
    const el = w && w.querySelector('.block[data-id]');
    if(!el) return;
    if(window.canvasJustDragged){ window.canvasJustDragged = false; return; }
    if(window.matchMedia('(pointer:coarse)').matches) return;
    if(e.shiftKey || e.metaKey || e.ctrlKey){
      if(selected.has(el.dataset.id)) selected.delete(el.dataset.id); else selected.add(el.dataset.id);
    } else {
      selected.clear();
      selected.add(el.dataset.id);
    }
    applySelection();
  });

  if(linkSave) linkSave.addEventListener('click', saveLinkEditor);
  if(linkDelete) linkDelete.addEventListener('click', deleteLinkEditor);
  if(linkClose) linkClose.addEventListener('click', ()=> closeModal(linkModal));
  if(linkModal) linkModal.addEventListener('click', e=>{ if(e.target === linkModal) closeModal(linkModal); });

  const arrangeBtn=document.getElementById('canvasArrangeBtn');
  const arrangePanel=document.getElementById('canvasArrangePanel');
  arrangeBtn?.addEventListener('click', e=>{
    e.stopPropagation();
    const on=!arrangePanel.classList.contains('open');
    arrangePanel.classList.toggle('open',on);
    arrangeBtn.setAttribute('aria-expanded',on?'true':'false');
  });
  arrangePanel?.addEventListener('click', e=>{
    const b=e.target.closest('[data-arrange]'); if(!b) return;
    arrangePanel.classList.remove('open'); arrangeBtn?.setAttribute('aria-expanded','false');
    arrangeCanvas(b.dataset.arrange);
  });
  document.addEventListener('click', e=>{
    if(!e.target.closest('#canvasArrangePanel') && !e.target.closest('#canvasArrangeBtn')) arrangePanel?.classList.remove('open');
  });
  const snapBtn=document.getElementById('canvasSnapBtn');
  snapBtn?.addEventListener('click', ()=>{
    snapEnabled=!snapEnabled; window.canvasSnapEnabled=snapEnabled;
    try{ ShiraStore.setText('shirma_canvas_snap', snapEnabled?'1':'0'); }catch(e){}
    snapBtn.setAttribute('aria-pressed',snapEnabled?'true':'false');
  });
  const linksBtn=document.getElementById('canvasLinksBtn');
  linksBtn?.addEventListener('click', ()=>{
    const on=!canvas.classList.contains('link-mode');
    canvas.classList.toggle('link-mode',on);
    linksBtn.setAttribute('aria-pressed',on?'true':'false');
  });
  document.querySelectorAll('[data-align]').forEach(b=> b.addEventListener('click', ()=> alignSelected(b.dataset.align)));
  document.addEventListener('keydown', e=>{
    if(!freeLayout || editable(e.target)) return;
    if(document.getElementById('view-chars')?.hidden) return;
    if(e.key==='f' || e.key==='F'){ e.preventDefault(); fitAll(); }
    if(e.key==='0'){ e.preventDefault(); setZoom(1); canvas.scrollTo({left:0,top:0,behavior:'smooth'}); }
  });
  function initCanvasLayout(){
    let initial = false;
    try{ initial = ShiraStore.text(MODE_KEY) === '1'; }catch(e){}
    if(initial){
      freeLayout = true;
      if(typeof render === 'function') render();
      setTimeout(()=>fitAll(), 120);
    }
    applyZoom();
  }
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', initCanvasLayout, { once:true });
  } else {
    initCanvasLayout();
  }
  document.addEventListener('mouseup', ()=> setTimeout(drawLinks, 30));
  window.addEventListener('resize', scheduleLinks);
  if(typeof MutationObserver !== 'undefined'){
    const linksObserver = new MutationObserver(scheduleLinks);
    linksObserver.observe(canvas, { childList:true });
    window.addEventListener('pagehide', () => linksObserver.disconnect(), { once:true });
  }
})();

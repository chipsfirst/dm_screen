import { mapUndoObserve, mapUndoStep, updateMapUndoButtons } from './18-map-undo.js';
import { pointInPoly, distToSeg } from './18-map-fog-room.js';
/* ═══ Карта: отмена, калибровка, туман, слои, режим игрока ═══ */

/* ── Калибровка сетки ── */
let mapCalibrateOn = false;
let mapCalPts = [];
function mapCalibrateReset(){
  mapCalibrateOn = false; mapCalPts = [];
  const btn = document.getElementById('mapCalibrate');
  if(btn) btn.classList.remove('active');
  const mc = document.getElementById('mapCanvas');
  if(mc) mc.classList.remove('calibrating');
}
(function bindGridCalibration(){
  const btn = document.getElementById('mapCalibrate');
  const mc = document.getElementById('mapCanvas');
  if(btn) btn.addEventListener('click', ()=>{
    mapCalibrateOn = !mapCalibrateOn;
    mapCalPts = [];
    btn.classList.toggle('active', mapCalibrateOn);
    if(mc) mc.classList.toggle('calibrating', mapCalibrateOn);
    toast(mapCalibrateOn ? 'Кликните первую точку на сетке' : 'Калибровка отменена');
  });
  if(mc){
    mc.addEventListener('pointerdown', e=>{
      if(!mapCalibrateOn) return;
      e.preventDefault(); e.stopPropagation();
    }, true);
    mc.addEventListener('click', e=>{
      if(!mapCalibrateOn) return;
      const m = curMap(); if(!m) return;
      const w = mc.querySelector('.map-zoom'); if(!w) return;
      const r = w.getBoundingClientRect();
      const z = mapFitScale(mc, m) * (m.userZoom||1);
      const x = (e.clientX - r.left) / z;
      const y = (e.clientY - r.top) / z;
      if(x < 0 || y < 0 || x > m.baseW || y > m.baseH) return;
      e.preventDefault(); e.stopPropagation();
      mapCalPts.push({x, y});
      if(mapCalPts.length === 1){ toast('Точка 1. Теперь вторая точка сетки'); return; }
      const p1 = mapCalPts[0], p2 = mapCalPts[1];
      mapCalPts = [];
      mapCalibrateReset();
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if(dist < 4){ toast('Точки слишком близко — попробуйте ещё раз'); return; }
      uiPrompt('Расстояние между точками в футах:', '30', {title:'Калибровка сетки'}).then(v=>{
        const feet = parseFloat(String(v==null?'':v).replace(',', '.'));
        if(!feet || feet <= 0) return;
        const cells = feet / Math.max(1, m.feetPerCell || 5);
        const cellPx = Math.max(12, Math.min(160, dist / cells));
        m.cellPx = Math.round(cellPx * 10) / 10;
        m.cellOffX = ((p1.x % cellPx) + cellPx) % cellPx;
        m.cellOffY = ((p1.y % cellPx) + cellPx) % cellPx;
        saveMap(); renderMap();
        toast('Сетка подогнана: клетка ' + Math.round(cellPx) + ' px, смещение ' + Math.round(m.cellOffX) + '/' + Math.round(m.cellOffY));
      });
    }, true);
  }
  const ox = document.getElementById('mapGridOffX');
  const oy = document.getElementById('mapGridOffY');
  function applyOffsets(){
    const m = curMap(); if(!m) return;
    m.cellOffX = Math.max(-240, Math.min(240, Math.round(+ox.value) || 0));
    m.cellOffY = Math.max(-240, Math.min(240, Math.round(+oy.value) || 0));
    saveMap(); renderMap();
  }
  if(ox) ox.addEventListener('change', applyOffsets);
  if(oy) oy.addEventListener('change', applyOffsets);
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape' && mapCalibrateOn){ mapCalibrateReset(); toast('Калибровка отменена'); }
  });
})();

/* ── Мультивыделение и слои ── */
let mapMultiSel = new Set();
function mapLayerMove(arr, id, toFront){
  const i=(arr||[]).findIndex(x=>x.id===id);
  if(i<0) return false;
  const j = toFront ? arr.length-1 : 0;
  if(i===j) return false;
  const [it]=arr.splice(i,1);
  arr.splice(j,0,it);
  return true;
}
(function bindMultiAndLayers(){
  document.addEventListener('keydown', e=>{
    if(typeof currentTab==='undefined' || currentTab!=='map') return;
    if(e.key!=='Delete' && e.key!=='Backspace') return;
    const t=e.target;
    if(t && (t.closest('input,textarea,select') || t.isContentEditable)) return;
    if(!mapMultiSel.size) return;
    const m=curMap(); if(!m) return;
    e.preventDefault();
    m.markers=(m.markers||[]).filter(k=>!mapMultiSel.has(k.id));
    m.props=(m.props||[]).filter(p=>!mapMultiSel.has(p.id));
    mapMultiSel.clear();
    if(typeof selectedMarkerId!=='undefined') selectedMarkerId=null;
    if(typeof selectedPropId!=='undefined') selectedPropId=null;
    saveMap(); renderMap(); updateMapUndoButtons();
  });
  const bind=(id, fn)=>{
    const el=document.getElementById(id);
    if(el) el.addEventListener('click', fn);
  };
  bind('tokenFront', ()=>{
    const m=curMap(); if(!m||!selectedMarkerId) return;
    if(mapLayerMove(m.markers, selectedMarkerId, true)){ saveMap(); renderMap(); }
  });
  bind('tokenBack', ()=>{
    const m=curMap(); if(!m||!selectedMarkerId) return;
    if(mapLayerMove(m.markers, selectedMarkerId, false)){ saveMap(); renderMap(); }
  });
  bind('propFront', ()=>{
    const m=curMap(); if(!m||!selectedPropId) return;
    if(mapLayerMove(m.props, selectedPropId, true)){ saveMap(); renderMap(); }
  });
  bind('propBack', ()=>{
    const m=curMap(); if(!m||!selectedPropId) return;
    if(mapLayerMove(m.props, selectedPropId, false)){ saveMap(); renderMap(); }
  });
  bind('drawFront', ()=>{
    const m=curMap(); const i=(typeof window.__drawSelIndex==='number')?window.__drawSelIndex:-1;
    if(!m || i<0 || i>=m.draw.length) return;
    const [it]=m.draw.splice(i,1); m.draw.push(it); window.__drawSelIndex=m.draw.length-1;
    saveMap(); renderMap();
  });
  bind('drawBack', ()=>{
    const m=curMap(); const i=(typeof window.__drawSelIndex==='number')?window.__drawSelIndex:-1;
    if(!m || i<0 || i>=m.draw.length) return;
    const [it]=m.draw.splice(i,1); m.draw.unshift(it); window.__drawSelIndex=0;
    saveMap(); renderMap();
  });
})();

/* ── Токены: состояния, скрытие и «В бой» ── */
(function bindTokenExtras(){
  const conds=document.getElementById('tokenConds');
  if(conds) conds.addEventListener('change', e=>{
    const c=e.target.dataset.tcond; if(!c) return;
    const k=curToken(); if(!k) return;
    k.conds=Array.isArray(k.conds)?k.conds.slice():[];
    if(e.target.checked){ if(!k.conds.includes(c)) k.conds.push(c); }
    else k.conds=k.conds.filter(x=>x!==c);
    saveMap(); renderMap();
  });
  const hd=document.getElementById('tokenHidden');
  if(hd) hd.addEventListener('change', ()=>{
    const k=curToken(); if(!k) return;
    k.hidden=!!hd.checked;
    saveMap(); renderMap();
  });
  const tb=document.getElementById('tokenToBattle');
  if(tb) tb.addEventListener('click', ()=>{
    const k=curToken(); if(!k) return;
    const b=k.blockId?findBlock(k.blockId):null;
    if(!b){ toast('Токен не связан с карточкой'); return; }
    if(typeof battleParts!=='undefined' && battleParts.some(p=>p.srcId===b.id)){ toast('Этот участник уже в бою'); return; }
    if(typeof addBlockToBattle!=='function'){ toast('Боевой трекер недоступен'); return; }
    addBlockToBattle(b);
    toast('«'+(b.title||'Токен')+'» добавлен в бой');
  });
})();

/* ── Режим игрока ── */
let mapPresentOn = false;
function mapPresentSet(on){
  mapPresentOn=!!on;
  document.body.classList.toggle('map-present', mapPresentOn);
  const btn=document.getElementById('mapPresent');
  if(btn) btn.classList.toggle('active', mapPresentOn);
  const ex=document.getElementById('mapPresentExit');
  if(ex) ex.hidden=!mapPresentOn;
  renderMap();
  toast(mapPresentOn?'Режим игрока: интерфейс скрыт, скрытые токены не видны':'Режим игрока выключен');
}
(function bindPlayerMode(){
  const btn=document.getElementById('mapPresent');
  if(btn) btn.addEventListener('click', ()=> mapPresentSet(!mapPresentOn));
  const ex=document.getElementById('mapPresentExit');
  if(ex) ex.addEventListener('click', ()=> mapPresentSet(false));
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && mapPresentOn){ mapPresentSet(false); }
  });
})();

/* ── Линейка: сброс маршрута по Esc ── */
document.addEventListener('keydown', e=>{
  if(e.key!=='Escape' || typeof mapRulerOn==='undefined' || !mapRulerOn) return;
  rulerPts=[];
  const l=document.getElementById('mapRulerLabel');
  if(l){ l.hidden=false; l.textContent='Кликните точку маршрута'; }
  renderMap();
});

/* ── Переход с карточки к метке на карте ── */
function openMapMarker(mapId, markerId){
  const m=(typeof maps!=='undefined') ? maps.find(x=>x.id===mapId) : null;
  if(!m) return;
  activeMapId=mapId;
  if(typeof selectedMarkerId!=='undefined') selectedMarkerId=markerId;
  showTab('map');
  renderMap();
  setTimeout(()=>{
    const el=document.querySelector('#mapCanvas [data-id="'+markerId+'"]');
    if(!el) return;
    el.scrollIntoView({block:'center', inline:'center'});
    el.classList.add('flash');
    setTimeout(()=>el.classList.remove('flash'),1500);
  }, 90);
}

/* ── Мягкий край тумана ── */
(function bindFogSoft(){
  const cb=document.getElementById('mapFogSoft');
  if(!cb) return;
  cb.addEventListener('change', ()=>{
    const m=curMap(); if(!m) return;
    m.fogSoft=!!cb.checked;
    saveMap(); renderMap();
  });
})();

Object.assign(window, {
  mapUndoObserve, mapUndoStep, pointInPoly, distToSeg, openMapMarker
});

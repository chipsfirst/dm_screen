import { ShiraStore } from '../core/00-storage.js';
import { curMap, saveMap, defaultScreenMap, mapViewportSize, setMapRenderer, MAP_KEY } from './10-map-state.js';
import { mapCellPx, tokenInitials, snapPoint, mapFitScale, clampMapScroll, fitCanvas, drawStrokes, mapMonoOn, mapDrawToolValue, pointInPolyPts, distToSegPts } from './10-map-draw.js';
import { renderMapTabs } from './10-map-files.js';
import { drawZones, fitFog, drawFog, bindFog } from './10-map-fog.js';
import { normMap } from './10-map-model.js';
import { openMarkerNote, showMapNoteTip, hideMapNoteTip, renameMap } from './10-map-picker.js';
import { MAP_COND_COLORS, MAP_COND_ICONS, updateTokenPanel, percent, curToken, syncBlockToTokens } from './10-map-token.js';
import { addFullScreenMap } from './10-map-files.js';
import { bindDraw } from './10-map-ui.js';

/* Состояние карты живёт в 01-state-data.js. */

function loadMap(){
  const data = safeParseRaw(ShiraStore.text(MAP_KEY), 'shirma_map');
  if(Array.isArray(data) && data.length){ maps = data.map(normMap); }
  else if(data && typeof data==='object' && !Array.isArray(data)){
    // миграция старого формата {bg, tokens, zoom, scrollX, scrollY, locked, combat, concentration}
    maps = [{
      id: 'm'+Date.now().toString(36), name:'Карта 1',
      bgKey: data.bgKey||null, bg: data.bg||null,
      baseW: data.baseW||800, baseH: data.baseH||600,
      zoom: data.zoom||1, scrollX: data.scrollX||0, scrollY: data.scrollY||0,
      markers: (data.tokens||[]).map(t=>({ id:t.id||('k'+Math.random().toString(36).slice(2,7)),
        x:t.x, y:t.y, label:t.title||'Маркер', color:t.color||'#7fb3e6' })),
      draw: []
    }];
  } else { maps = []; }
  if(!maps.length){ maps=[defaultScreenMap()]; }
  if(!activeMapId) activeMapId = maps[0].id;
  return true;
}

/* При изменении окна карта пересчитывает вписывание (с задержкой) */
/* mapResizeTimer живёт в 01-state-data.js. */
window.addEventListener('resize', ()=>{
  if(currentTab!=='map') return;
  clearTimeout(mapResizeTimer);
  mapResizeTimer = setTimeout(()=>{ const m=curMap(); if(!m) return;
    const mc=document.getElementById('mapCanvas'); if(mc){ m.scrollX=mc.scrollLeft; m.scrollY=mc.scrollTop; }
    renderMap(); }, 160);
});

function mapZoom(delta){
  const m=curMap(); if(!m || mapLocked) return;
  const mc=document.getElementById('mapCanvas'); if(!mc) return;
  const old=Math.min(6, Math.max(0.4, +m.userZoom || 1));
  const next=Math.min(6, Math.max(0.4, delta>0 ? old*1.2 : old/1.2));
  if(Math.abs(next-old)<0.001) return;
  const k=next/old;
  m.scrollX=Math.max(0, (mc.scrollLeft + mc.clientWidth/2)*k - mc.clientWidth/2);
  m.scrollY=Math.max(0, (mc.scrollTop + mc.clientHeight/2)*k - mc.clientHeight/2);
  m.userZoom=next;
  saveMap(); renderMap();
}
function updateMapLockBtn(){
  const btn=document.getElementById('mapLock'); if(!btn) return;
  btn.textContent = mapLocked ? 'Закреплено' : 'Закрепить';
  btn.title = mapLocked ? 'Карта закреплена: масштаб и прокрутка заблокированы' : 'Закрепить карту в текущем положении';
}
function updateMapPenBtn(){
  const btn=document.getElementById('mapPen');
  if(btn){
    btn.textContent = mapPenOn ? '✏ Перо (рисует)' : '✏ Перо';
    btn.classList.toggle('active', !!mapPenOn);
  }
  const clr=document.getElementById('mapPenClear'); if(clr) clr.hidden = !mapPenOn;
  const mc=document.getElementById('mapCanvas'); if(mc){
    const cv=mc.querySelector('canvas.map-draw');
    if(cv) cv.classList.toggle('drawing', !!mapPenOn || mapDrawToolValue()==='select');
  }
}

setMapRenderer(renderMap);

function renderMap(){
  if(typeof hideMapNoteTip==='function') hideMapNoteTip();
  const mc = document.getElementById('mapCanvas'); if(!mc) return;
  const m = curMap();
  renderMapTabs();
  mc.innerHTML='';
  if(!m){
    mc.classList.remove('has-bg','locked','no-grid');
    mc.innerHTML = `<div class="map-empty">
      <span class="me-icon">${gi('map')}</span>
      <h3>Карта пока не создана</h3>
      <p>Добавьте пустую карту с сеткой или загрузите готовое изображение.</p>
      <div class="me-actions">
        <button type="button" data-map-empty="blank">${gi('map')} Пустая карта</button>
        <button type="button" data-map-empty="file">${gi('import')} Загрузить изображение</button>
      </div>
    </div>`;
    return;
  }
  mc.classList.toggle('locked', !!mapLocked);
  mc.classList.toggle('no-grid', !mapGridOn);
  mc.style.setProperty('--grid-step', mapGridStep+'px');
  if(m.auto){                                  // полноэкранная карта тянется за окном
    const v=mapViewportSize(); m.baseW=v.w; m.baseH=v.h;
  }
  // вписывание в экран × ручной зум (кнопки и колесо)
  const fitZ = mapFitScale(mc, m);
  const z = Math.min(8, Math.max(0.05, fitZ * (m.userZoom||1)));
  const W = Math.max(1, Math.round(m.baseW * z));
  const H = Math.max(1, Math.round(m.baseH * z));
  const stage=document.createElement('div');
  stage.className='map-stage';
  stage.style.width=W+'px'; stage.style.height=H+'px';
  const wrapper=document.createElement('div');
  wrapper.className='map-zoom'+(m.shape==='square'?' shape-square':' shape-hex');
  wrapper.classList.toggle('mono', mapMonoOn());
  wrapper.style.width=W+'px'; wrapper.style.height=H+'px';
  wrapper.style.position='relative';
  const cellPx = mapCellPx(m);
  wrapper.style.setProperty('--cell', cellPx.toFixed(2)+'px');
  wrapper.style.setProperty('--cell-h', (cellPx*1.73205).toFixed(2)+'px');
  wrapper.style.setProperty('--grid-off-x', ((m.cellOffX||0)*z).toFixed(2)+'px');
  wrapper.style.setProperty('--grid-off-y', ((m.cellOffY||0)*z).toFixed(2)+'px');
  stage.appendChild(wrapper);
  mc.appendChild(stage);
  if(mapGridOn){
    const grid=document.createElement('div');
    grid.className='map-grid';
    wrapper.appendChild(grid);
  }
  // название карты
  const titleEl=document.createElement('div');
  titleEl.className='map-title';
  titleEl.textContent=m.name;
  titleEl.addEventListener('click', e=>{ e.stopPropagation(); renameMap(m.id); });
  wrapper.appendChild(titleEl);
  const sceneName=document.getElementById('mapSceneName');
  if(sceneName) sceneName.textContent = m.name || 'Карта';
  const sceneSub=document.getElementById('mapSceneSub');
  if(sceneSub) sceneSub.textContent = (m.shape==='square'?'Квадратная сетка':'Гексовая сетка') + (mapGridOn ? '' : ' · сетка выключена');
  // линейка (маршрут)
  if(mapRulerOn && Array.isArray(rulerPts) && rulerPts.length){
    const NS='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(NS,'svg');
    svg.setAttribute('class','map-route');
    svg.setAttribute('viewBox','0 0 '+m.baseW+' '+m.baseH);
    svg.setAttribute('preserveAspectRatio','none');
    svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
    if(rulerPts.length>1){
      const line=document.createElementNS(NS,'polyline');
      line.setAttribute('points', rulerPts.map(p=>p.x+','+p.y).join(' '));
      line.setAttribute('fill','none');
      line.setAttribute('stroke','#e8c766');
      line.setAttribute('stroke-width','2');
      line.setAttribute('stroke-dasharray','7 5');
      line.setAttribute('vector-effect','non-scaling-stroke');
      svg.appendChild(line);
    }
    rulerPts.forEach((p,i)=>{
      const c=document.createElementNS(NS,'circle');
      c.setAttribute('cx',p.x); c.setAttribute('cy',p.y);
      c.setAttribute('r','4'); c.setAttribute('vector-effect','non-scaling-stroke');
      c.setAttribute('fill', i===0?'#7fb3e6':'#e8c766');
      c.setAttribute('stroke','#15181c'); c.setAttribute('stroke-width','1');
      svg.appendChild(c);
    });
    wrapper.appendChild(svg);
  }
  const lbl=document.getElementById('mapZoomLabel'); if(lbl) lbl.textContent=Math.round(z*100)+'%';

  const bgSrc = (m.bgKey && mediaCache[m.bgKey]) || m.bg;
  if(!bgSrc && m.bgKey && typeof mediaEnsure === 'function'){
    mediaEnsure(m.bgKey).then(v => { if(v) renderMap(); });
  }
  if(bgSrc){
    mc.classList.add('has-bg');
    const img=document.createElement('img');
    img.className='map-bg';
    img.src=bgSrc; img.draggable=false;
    img.onload=()=>{   // размеры карты уточняются один раз, без цикла перерисовок
      const nw=img.naturalWidth||m.baseW, nh=img.naturalHeight||m.baseH;
      if(nw!==m.baseW || nh!==m.baseH){ m.baseW=nw; m.baseH=nh; saveMap(); renderMap(); }
    };
    wrapper.appendChild(img);
  } else { mc.classList.remove('has-bg'); }

  // маркеры и токены
  (m.markers||[]).forEach(k=>{
    if(k.hidden && typeof mapPresentOn!=='undefined' && mapPresentOn) return;
    const sel = k.id===selectedMarkerId;
    const multi = (typeof mapMultiSel!=='undefined' && mapMultiSel.has(k.id));
    const isToken = k.kind==='pc' || k.kind==='mob';
    const el=document.createElement('div');
    if(isToken){
      const cell = mapCellPx(m);
      const d = Math.round(cell * (k.size===2 ? 1.8 : 0.92));
      el.className='map-token'+(sel?' selected':'')+(multi?' multi':'')+(k.kind==='mob'?' npc':'')+(k.hidden?' hidden-dm':'');
      el.style.width=d+'px'; el.style.height=d+'px';
      el.style.left=percent(k.x,m.baseW)+'%'; el.style.top=percent(k.y,m.baseH)+'%';
      el.style.background=k.color||'#7fb3e6';
      el.style.fontSize=Math.round(d*0.34)+'px';
      el.dataset.id=k.id; el.title=k.label;
      if(k.size===2){
        const ft=document.createElement('i'); ft.className='tok-foot';
        ft.style.transform='rotate('+(k.rot||0)+'deg)';
        el.appendChild(ft);
      }
      const init=document.createElement('span'); init.className='tok-init'; init.textContent=tokenInitials(k.label);
      el.appendChild(init);
      if(k.hpMax && !(document.body.classList.contains('map-present') && k.kind==='mob' && ShiraStore.text('shirma_player_enemy_hp')!=='1')){
        const bar=document.createElement('div'); bar.className='tok-hp';
        const fill=document.createElement('i');
        fill.style.width=Math.max(0,Math.min(100, Math.round((Number(k.hp||0)/Math.max(1,Number(k.hpMax)))*100)))+'%';
        bar.appendChild(fill); el.appendChild(bar);
      }
      if(Array.isArray(k.conds) && k.conds.length){
        const cb=document.createElement('div'); cb.className='tok-conds';
        k.conds.slice(0,4).forEach(c=>{
          const d=document.createElement('span');
          d.className='ci'; d.title=c;
          d.style.background=(MAP_COND_COLORS[c]||'#c9a227');
          d.innerHTML=gi(MAP_COND_ICONS[c]||'effects');
          cb.appendChild(d);
        });
        if(k.conds.length>4){
          const more=document.createElement('span');
          more.className='ci more';
          more.textContent='+'+(k.conds.length-4);
          more.title=k.conds.slice(4).join(', ');
          cb.appendChild(more);
        }
        el.appendChild(cb);
      }
      const lbl=document.createElement('div'); lbl.className='tok-name'; lbl.textContent=k.label;
      el.appendChild(lbl);
    } else {
      const linked = !!k.blockId && (blocks||[]).some(b=>b.id===k.blockId);
      el.className='map-marker'+(sel?' selected':'')+(multi?' multi':'')+(linked?' has-note':'');
      el.style.left=percent(k.x,m.baseW)+'%'; el.style.top=percent(k.y,m.baseH)+'%';
      el.style.background=k.color||'#7fb3e6';
      el.dataset.id=k.id;
      el.title = linked ? (k.label+' — открыть заметку (Shift — настройки метки)') : k.label;
      const lbl2=document.createElement('div'); lbl2.className='map-marker-label'; lbl2.textContent=k.label;
      el.appendChild(lbl2);
      if(linked){ const dot=document.createElement('span'); dot.className='mk-note-dot'; el.appendChild(dot); }
    }
    wrapper.appendChild(el);
    // клик: у метки с заметкой — переход к ней, иначе выбор и панель
    el.addEventListener('click', e=>{
      e.stopPropagation();
      if(el.__dragged){ el.__dragged=false; return; }
      if(e.shiftKey && typeof mapMultiSel!=='undefined'){
        if(mapMultiSel.has(k.id)) mapMultiSel.delete(k.id); else mapMultiSel.add(k.id);
        renderMap(); return;
      }
      if(typeof mapMultiSel!=='undefined' && mapMultiSel.size) mapMultiSel.clear();
      if(!isToken && !e.shiftKey && k.blockId && (blocks||[]).some(b=>b.id===k.blockId)){
        if(typeof openMarkerNote==='function'){ openMarkerNote(m,k); return; }
      }
      selectedMarkerId = (selectedMarkerId===k.id)? null : k.id;
      renderMap();
    });
    if(!isToken){
      el.addEventListener('mouseenter', ()=>{ if(typeof showMapNoteTip==='function') showMapNoteTip(el,m,k); });
      el.addEventListener('mouseleave', ()=>{ if(typeof hideMapNoteTip==='function') hideMapNoteTip(); });
      el.addEventListener('pointerdown', ()=>{ if(typeof hideMapNoteTip==='function') hideMapNoteTip(); });
    }
    // drag маркера: указатель (мышь, палец, стилус) с захватом
    el.addEventListener('pointerdown', e=>{
      if(mapPenOn) return;
      if(e.button!==undefined && e.button!==0 && e.pointerType!=='touch') return;
      e.preventDefault(); e.stopPropagation();
      try{ el.setPointerCapture && el.setPointerCapture(e.pointerId); }catch(err){}
      const sx=e.clientX, sy=e.clientY, ox=k.x, oy=k.y;
      const group = (typeof mapMultiSel!=='undefined' && mapMultiSel.has(k.id) && mapMultiSel.size>1);
      let g0=null;
      if(group){
        g0=[...mapMultiSel].map(id=>{
          const it=(m.markers||[]).find(x=>x.id===id) || (m.props||[]).find(x=>x.id===id);
          return it ? {it, x:it.x, y:it.y} : null;
        }).filter(Boolean);
      }
      let moved=false;
      const move=ev=>{
        const dx=ev.clientX-sx, dy=ev.clientY-sy;
        if(Math.abs(dx)>2 || Math.abs(dy)>2) moved=true;
        if(g0 && g0.length>1){
          g0.forEach(o=>{
            const nx=Math.max(0,Math.min(m.baseW, o.x + dx/z));
            const ny=Math.max(0,Math.min(m.baseH, o.y + dy/z));
            const sp=snapPoint(m, nx, ny);
            o.it.x=sp.x; o.it.y=sp.y;
            const node=wrapper.querySelector('[data-id="'+o.it.id+'"]');
            if(node){ node.style.left=percent(o.it.x,m.baseW)+'%'; node.style.top=percent(o.it.y,m.baseH)+'%'; }
          });
          return;
        }
        let nx=Math.max(0,Math.min(m.baseW, ox + dx/z));
        let ny=Math.max(0,Math.min(m.baseH, oy + dy/z));
        const sp=snapPoint(m, nx, ny);
        k.x=sp.x; k.y=sp.y;
        el.style.left=percent(k.x,m.baseW)+'%'; el.style.top=percent(k.y,m.baseH)+'%';
      };
      const up=()=>{
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        if(moved){ el.__dragged=true; saveMap(); renderMap(); }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  });
  // пропсы (ассеты)
  (m.props||[]).forEach(pr=>{
    const el=document.createElement('img');
    const multiP = (typeof mapMultiSel!=='undefined' && mapMultiSel.has(pr.id));
    el.className='map-prop'+(pr.id===selectedPropId?' selected':'')+(multiP?' multi':'');
    el.src='assets/tiles/'+pr.file+'?v=2';
    el.draggable=false; el.alt='';
    el.style.left=percent(pr.x,m.baseW)+'%';
    el.style.top=percent(pr.y,m.baseH)+'%';
    const d=Math.max(8, pr.w*cellPx);
    el.style.width=d+'px'; el.style.height=d+'px';
    el.style.transform='translate(-50%,-50%) rotate('+pr.rot+'deg)'+(pr.flip?' scaleX(-1)':'');
    el.dataset.id=pr.id; el.title='Пропс';
    wrapper.appendChild(el);
    el.addEventListener('click', e=>{
      e.stopPropagation();
      if(e.shiftKey && typeof mapMultiSel!=='undefined'){
        if(mapMultiSel.has(pr.id)) mapMultiSel.delete(pr.id); else mapMultiSel.add(pr.id);
        renderMap(); return;
      }
      if(typeof mapMultiSel!=='undefined' && mapMultiSel.size) mapMultiSel.clear();
      selectedPropId = (selectedPropId===pr.id)? null : pr.id;
      renderMap();
    });
    el.addEventListener('pointerdown', e=>{
      if(mapPenOn) return;
      if(e.button!==undefined && e.button!==0 && e.pointerType!=='touch') return;
      e.preventDefault(); e.stopPropagation();
      try{ el.setPointerCapture && el.setPointerCapture(e.pointerId); }catch(err){}
      const sx=e.clientX, sy=e.clientY, ox=pr.x, oy=pr.y;
      const group = (typeof mapMultiSel!=='undefined' && mapMultiSel.has(pr.id) && mapMultiSel.size>1);
      let g0=null;
      if(group){
        g0=[...mapMultiSel].map(id=>{
          const it=(m.markers||[]).find(x=>x.id===id) || (m.props||[]).find(x=>x.id===id);
          return it ? {it, x:it.x, y:it.y} : null;
        }).filter(Boolean);
      }
      let moved=false;
      const move=ev=>{
        const dx=ev.clientX-sx, dy=ev.clientY-sy;
        if(Math.abs(dx)>2 || Math.abs(dy)>2) moved=true;
        if(g0 && g0.length>1){
          g0.forEach(o=>{
            const nx=Math.max(0,Math.min(m.baseW, o.x + dx/z));
            const ny=Math.max(0,Math.min(m.baseH, o.y + dy/z));
            const sp=snapPoint(m,nx,ny);
            o.it.x=sp.x; o.it.y=sp.y;
            const node=wrapper.querySelector('[data-id="'+o.it.id+'"]');
            if(node){ node.style.left=percent(o.it.x,m.baseW)+'%'; node.style.top=percent(o.it.y,m.baseH)+'%'; }
          });
          return;
        }
        let nx=Math.max(0,Math.min(m.baseW, ox + dx/z));
        let ny=Math.max(0,Math.min(m.baseH, oy + dy/z));
        const sp=snapPoint(m,nx,ny);
        pr.x=sp.x; pr.y=sp.y;
        el.style.left=percent(pr.x,m.baseW)+'%'; el.style.top=percent(pr.y,m.baseH)+'%';
      };
      const up=()=>{
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        if(moved){ saveMap(); renderMap(); }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  });
  // шаблоны зон (AoE)
  drawZones(wrapper, m);

  // слой тумана войны (выше токенов)
  const fog=document.createElement('canvas');
  fog.className='map-fog'+(mapFogMode!=='off'?' painting':'');
  wrapper.appendChild(fog);
  const fctx=fog.getContext('2d');
  fitFog(fog,m,z);
  drawFog(fctx,fog,m,z);
  bindFog(fog,wrapper,m,z);

  // слой рисования
  const cv=document.createElement('canvas');
  cv.className='map-draw';
  wrapper.appendChild(cv);
  fitCanvas(wrapper,m,z);
  let ctx=cv.getContext('2d');
  drawStrokes(ctx,cv,m,z);
  bindDraw(cv,wrapper,m,z);
  updateMapLockBtn();
  updateMapPenBtn();
  updateTokenPanel();
  if(window.updateMapMarkerCtl) window.updateMapMarkerCtl();
  if(window.updatePropCtl) window.updatePropCtl();
  syncMapControls();
  if(window.__msSync) window.__msSync();
  if(window.updateDrawCtl) window.updateDrawCtl();
  // прокрутка после рендера — в пределах краёв карты
  requestAnimationFrame(()=>{
    mc.scrollLeft=m.scrollX||0; mc.scrollTop=m.scrollY||0;
    clampMapScroll(mc); m.scrollX=mc.scrollLeft; m.scrollY=mc.scrollTop;
  });
  try{ if(typeof window.schedulePlayerPublish === 'function') window.schedulePlayerPublish(); }catch(e){}
}
/* ── Шаблоны зон (AoE) ── */
/* zoneFeet живёт в 01-state-data.js. */
function syncMapControls(){
  const m=curMap(); if(!m) return;
  const sh=document.getElementById('mapShape'); if(sh) sh.value = m.shape==='square'?'square':'hex';
  const sn=document.getElementById('mapSnap'); if(sn) sn.checked = !!m.snap;
  const cp=document.getElementById('mapCellPx'); if(cp) cp.value = Math.round(mapCellPx(m));
  const ox=document.getElementById('mapGridOffX'); if(ox) ox.value = Math.round(m.cellOffX||0);
  const oy=document.getElementById('mapGridOffY'); if(oy) oy.value = Math.round(m.cellOffY||0);
  const fm=document.getElementById('mapFogMode'); if(fm) fm.value = mapFogMode;
  const fs=document.getElementById('mapFogSoft'); if(fs) fs.checked = !!m.fogSoft;
  const ft=document.getElementById('mapFeet'); if(ft) ft.value = String(Math.round(m.feetPerCell||5));
  const zt=document.getElementById('mapZoneType'); if(zt) zt.value = mapZoneType;
}

{
  const titleBtn=document.getElementById('mhTitleBtn');
  if(titleBtn && !titleBtn.dataset.bound){
    titleBtn.dataset.bound='1';
    titleBtn.addEventListener('click', ()=>{ const m=curMap(); if(m) renameMap(m.id); });
  }
}

Object.assign(window, {
  loadMap, curMap, saveMap, renderMap, mapZoom, updateMapPenBtn,
  mapCellPx, mapFitScale, snapPoint, pointInPolyPts, distToSegPts, curToken, syncBlockToTokens, addFullScreenMap
});

export { loadMap, saveMap, renderMap, mapZoom, updateMapPenBtn };

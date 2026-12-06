const STORE_MAP = KEYS.map;
const MAP_MAX_BYTES = 8*1024*1024;      // лимит размера файла карты
const MAP_ALLOWED = ['image/png','image/jpeg','image/webp'];
/** @type {ShirmaMap[]} */
let maps = [];                 // {id,name,bgKey,bg,baseW,baseH,zoom,scrollX,scrollY,markers:[],draw:[]}
let activeMapId = null;
let mapLocked = false;
let mapPenOn = false;
let mapGridOn = false;  // сетка отключена
let mapGridStep = 18;   // шаг сетки, px
let mapPlaceOn = false; // режим расстановки маркеров кликом
let selectedMarkerId = null;
let selectedPropId = null;
let mapRulerOn = false;
let mapFogMode = 'off';       // 'off' | 'hide' | 'reveal'
let mapZoneType = 'none';     // 'none' | 'circle' | 'cone' | 'line' | 'cube'
let rulerPt = null;     // {x,y} точка начала измерения (в координатах карты)
let rulerPts = [];      // маршрут линейки

function curMap(){ return maps.find(m=>m.id===activeMapId) || null; }
function loadMap(){
  const data = safeParseRaw(ShiraStore.text(STORE_MAP), 'shirma_map');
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
function normProp(p){
  return {
    id:String(p.id||('p'+Math.random().toString(36).slice(2,7))),
    file:String(p.file||''),
    x:+p.x||0, y:+p.y||0,
    w:Math.max(0.25, Math.min(4, +p.w||1)),
    rot:(((+p.rot||0)%360)+360)%360,
    flip:!!p.flip
  };
}
function normMap(m){
  return {
    id:String(m.id||('m'+Math.random().toString(36).slice(2,7))),
    name:String(m.name||'Карта').slice(0,40),
    bgKey:m.bgKey||null, bg:m.bg||null,
    baseW:Math.max(100, +m.baseW||800), baseH:Math.max(100, +m.baseH||600),
    zoom: (+m.zoom>0? +m.zoom : 1),
    userZoom: Math.min(6, Math.max(0.4, +m.userZoom || 1)),
    scrollX:+m.scrollX||0, scrollY:+m.scrollY||0,
    shape: m.shape==='square'? 'square' : 'hex',
    auto: !!m.auto,
    snap: !!m.snap,
    cellPx: Math.max(12, Math.min(160, +m.cellPx || 34.641)),
    cellOffX: Math.max(-240, Math.min(240, +m.cellOffX || 0)),
    cellOffY: Math.max(-240, Math.min(240, +m.cellOffY || 0)),
    feetPerCell: Math.max(1, Math.min(60, +m.feetPerCell || 5)),
    fogOn: !!m.fogOn,
    fogSoft: !!m.fogSoft,
    fog: Array.isArray(m.fog)? m.fog.map(s=>({ mode: s.mode==='hide'?'hide':'reveal',
      type: s.type==='fill'? 'fill' : 'stroke',
      width: Math.max(0, +s.width||60), pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] })) : [],
    zones: Array.isArray(m.zones)? m.zones.map(z=>({ id:String(z.id||('z'+Math.random().toString(36).slice(2,7))),
      type: ['circle','cone','line','cube'].includes(z.type)? z.type : 'circle',
      x:+z.x||0, y:+z.y||0, r:Math.max(8, +z.r||60), rot:+z.rot||0,
      color: z.color||'#c0564f' })) : [],
    markers: Array.isArray(m.markers)? m.markers.map(normMarker) : [],
    draw: Array.isArray(m.draw)? m.draw.map(normStroke) : [],
    props: Array.isArray(m.props)? m.props.map(normProp) : []
  };
}
function normMarker(t){
  const num = v => (v===undefined||v===null||v==='')? null : Math.max(0, Math.round(+v));
  return { id:String(t.id||('k'+Math.random().toString(36).slice(2,7))),
    x:+t.x||0, y:+t.y||0, label:String(t.label||'Маркер').slice(0,40), color:t.color||'#7fb3e6',
    kind: (t.kind==='pc'||t.kind==='mob')? t.kind : 'marker',
    size: (+t.size===2? 2 : 1),
    rot: (+t.rot===45? 45 : 0),
    hp: num(t.hp), hpMax: num(t.hpMax),
    ac: (t.ac===undefined||t.ac===null||t.ac==='')? '' : String(t.ac).slice(0,6),
    conds: Array.isArray(t.conds)? t.conds.filter(c=>typeof c==='string').slice(0,8) : [],
    hidden: !!t.hidden,
    blockId: t.blockId||null, bestId: t.bestId||null };
}
function normStroke(s){
  const base={ color:s.color||'#c9a227', width:+s.width||2, wall:!!s.wall, rot:+s.rot||0 };
  if(s.type==='rect' || s.type==='ellipse' || s.type==='corridor'){
    return Object.assign(base, { type:s.type,
      x:Math.max(0,+s.x||0), y:Math.max(0,+s.y||0),
      w:Math.max(1,+s.w||1), h:Math.max(1,+s.h||1) });
  }
  if(s.type==='cpath'){
    return Object.assign(base, { type:'cpath', w:Math.max(2,+s.w||20),
      pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] });
  }
  if(s.type==='poly'){
    return Object.assign(base, { type:'poly',
      pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] });
  }
  return Object.assign(base, { pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] });
}

/* Размер видимой области под карту (с учётом отступов .map-canvas) */
function mapViewportSize(){
  const mc=document.getElementById('mapCanvas');
  const pad=24;
  const w=Math.max(320, (mc && mc.clientWidth ? mc.clientWidth : window.innerWidth) - pad);
  const h=Math.max(240, (mc && mc.clientHeight ? mc.clientHeight : window.innerHeight-140) - pad);
  return { w:Math.round(w), h:Math.round(h) };
}
/* Карта по умолчанию: квадратная сетка на всё доступное пространство */
function defaultScreenMap(name){
  const v=mapViewportSize();
  return { id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),
    name:name||'Карта 1', bgKey:null, bg:null, auto:true, shape:'square', snap:false,
    cellPx:40, feetPerCell:5, baseW:v.w, baseH:v.h,
    zoom:1, userZoom:1, scrollX:0, scrollY:0, markers:[], draw:[], fog:[], zones:[] };
}

function saveMap(){
  if(typeof mapUndoObserve==='function'){ try{ mapUndoObserve(); }catch(e){} }
  try{ ShiraStore.setText(STORE_MAP, JSON.stringify(maps)); }catch(e){}
}

/* При изменении окна карта пересчитывает вписывание (с задержкой) */
let mapResizeTimer = null;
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
      if(k.hpMax){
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
}
/* ── Шаблоны зон (AoE) ── */
let zoneFeet = 20;
function zoneRadiusPx(m){
  const feet = Math.max(5, Math.min(240, zoneFeet||20));
  return Math.max(10, (feet / Math.max(1, m.feetPerCell||5)) * mapCellPx(m));
}
function placeZoneAt(m, x, y){
  const type = mapZoneType;
  if(type==='none') return;
  m.zones = m.zones || [];
  const feet = Math.max(5, Math.min(240, zoneFeet||20));
  m.zones.push({ id:'z'+Math.random().toString(36).slice(2,7), type, x, y, feet: feet,
    r: zoneRadiusPx(m), rot: 0, color: type==='circle'?'#c0564f':(type==='cone'?'#e68a4a':(type==='line'?'#7fb3e6':'#86c48f')) });
  saveMap(); renderMap();
  toast('Зона '+feet+' фт добавлена — тащите, чтобы переместить, Shift+тащите — повернуть, двойной клик удаляет');
}
function addZoneAtCenter(){
  const m=curMap(); if(!m) return;
  if(mapZoneType==='none'){ toast('Сначала выберите тип зоны'); return; }
  const mc=document.getElementById('mapCanvas');
  let x=m.baseW/2, y=m.baseH/2;
  if(mc){
    const z=Math.min(8, Math.max(0.05, mapFitScale(mc,m)*(m.userZoom||1)));
    x=(mc.scrollLeft + mc.clientWidth/2)/z;
    y=(mc.scrollTop + mc.clientHeight/2)/z;
  }
  placeZoneAt(m, Math.max(0, Math.min(m.baseW, x)), Math.max(0, Math.min(m.baseH, y)));
  mapZoneType='none';
  const zt=document.getElementById('mapZoneType'); if(zt) zt.value='none';
}
window.addZoneAtCenter = addZoneAtCenter;
function openZoneDialog(){
  const mbox=document.getElementById('zoneModal'); if(!mbox) return;
  const cur = mapZoneType!=='none' ? mapZoneType : 'circle';
  mbox.querySelectorAll('[data-ztype]').forEach(b=>b.classList.toggle('active', b.dataset.ztype===cur));
  const ft=document.getElementById('zoneFeetModal'); if(ft) ft.value=zoneFeet;
  if(typeof openModal==='function') openModal(mbox); else mbox.hidden=false;
}
function bindZoneDialog(){
  const mbox=document.getElementById('zoneModal'); if(!mbox || mbox.dataset.bound) return;
  mbox.dataset.bound='1';
  function close(){ if(typeof closeModal==='function') closeModal(mbox); else mbox.hidden=true; }
  const c=document.getElementById('zoneModalClose'); if(c) c.addEventListener('click', close);
  const cancel=document.getElementById('zoneAddCancel'); if(cancel) cancel.addEventListener('click', close);
  const types=Array.prototype.slice.call(mbox.querySelectorAll('[data-ztype]'));
  types.forEach(b=>b.addEventListener('click', ()=>{ types.forEach(x=>x.classList.toggle('active', x===b)); }));
  const add=document.getElementById('zoneAddConfirm');
  if(add) add.addEventListener('click', ()=>{
    const sel=types.find(b=>b.classList.contains('active')) || types[0];
    const type=sel ? sel.dataset.ztype : 'circle';
    const ft=document.getElementById('zoneFeetModal');
    const feet=Math.max(5, Math.min(240, Math.round((+(ft&&ft.value)||20)/5)*5));
    if(ft) ft.value=feet;
    mapZoneType=type; zoneFeet=feet;
    close();
    addZoneAtCenter();
  });
}
function zoneShapeEl(ns, z){
  const fill = (z.color||'#c0564f')+'55';
  const stroke = z.color||'#c0564f';
  const sw = 2;
  if(z.type==='circle'){
    const c=document.createElementNS(ns,'circle');
    c.setAttribute('cx',String(z.x)); c.setAttribute('cy',String(z.y)); c.setAttribute('r',String(z.r));
    c.setAttribute('fill',fill); c.setAttribute('stroke',stroke); c.setAttribute('stroke-width',String(sw));
    return c;
  }
  if(z.type==='cube'){
    const d=z.r, x=z.x-d/2, y=z.y-d/2;
    const r=document.createElementNS(ns,'rect');
    r.setAttribute('x',String(x)); r.setAttribute('y',String(y)); r.setAttribute('width',String(d)); r.setAttribute('height',String(d));
    r.setAttribute('fill',fill); r.setAttribute('stroke',stroke); r.setAttribute('stroke-width',String(sw));
    return r;
  }
  if(z.type==='line'){
    const L=z.r, W=z.r*0.12;
    const dx=1, dy=0;
    const px=-dy*W/2, py=dx*W/2;
    const p=document.createElementNS(ns,'polygon');
    p.setAttribute('points', [
      [z.x+px, z.y+py],[z.x+dx*L+px, z.y+dy*L+py],
      [z.x+dx*L-px, z.y+dy*L-py],[z.x-px, z.y-py]
    ].map(a=>a[0].toFixed(1)+','+a[1].toFixed(1)).join(' '));
    p.setAttribute('fill',fill); p.setAttribute('stroke',stroke); p.setAttribute('stroke-width',String(sw));
    return p;
  }
  // конус: сектор 53° от точки
  const rad=0, half=Math.PI*53/180/2;
  const a1=rad-half, a2=rad+half;
  const x1=z.x+Math.cos(a1)*z.r, y1=z.y+Math.sin(a1)*z.r;
  const x2=z.x+Math.cos(a2)*z.r, y2=z.y+Math.sin(a2)*z.r;
  const p=document.createElementNS(ns,'path');
  p.setAttribute('d', `M ${z.x} ${z.y} L ${x1} ${y1} A ${z.r} ${z.r} 0 0 1 ${x2} ${y2} Z`);
  p.setAttribute('fill',fill); p.setAttribute('stroke',stroke); p.setAttribute('stroke-width',String(sw));
  return p;
}
function drawZones(wrapper, m){
  const list=m.zones||[];
  if(!list.length) return;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('class','map-zones');
  svg.setAttribute('viewBox', '0 0 '+m.baseW+' '+m.baseH);
  svg.setAttribute('preserveAspectRatio','none');
  const z0 = mapFitScale(document.getElementById('mapCanvas'), m);
  list.forEach(z=>{
    const el=zoneShapeEl(ns, z);
    el.classList.add('zone');
    el.dataset.zid=z.id;
    el.setAttribute('transform', 'rotate('+((+z.rot||0))+' '+z.x+' '+z.y+')');
    el.addEventListener('mousedown', e=>{
      e.preventDefault(); e.stopPropagation();
      const wr=wrapper.getBoundingClientRect();
      const toBase=ev=>[ (ev.clientX-wr.left)/z0, (ev.clientY-wr.top)/z0 ];
      if(e.shiftKey){
        const b0=toBase(e);
        const a0=Math.atan2(b0[1]-z.y, b0[0]-z.x);
        const r0=+z.rot||0;
        pointerDrag(e, ev=>{
          const b1=toBase(ev);
          const a1=Math.atan2(b1[1]-z.y, b1[0]-z.x);
          z.rot=(((r0+(a1-a0)*180/Math.PI)%360)+360)%360;
          el.setAttribute('transform', 'rotate('+z.rot+' '+z.x+' '+z.y+')');
        }, ()=>{ saveMap(); renderMap(); });
        return;
      }
      const sx=e.clientX, sy=e.clientY, ox=z.x, oy=z.y;
      pointerDrag(e, ev=>{
        z.x=ox+(ev.clientX-sx)/z0; z.y=oy+(ev.clientY-sy)/z0;
        el.setAttribute('transform', 'translate('+(z.x-ox)+','+(z.y-oy)+') rotate('+((+z.rot||0))+' '+ox+' '+oy+')');
      }, ()=>{ saveMap(); renderMap(); });
    });
    el.addEventListener('dblclick', e=>{
      e.preventDefault(); e.stopPropagation();
      m.zones=m.zones.filter(x=>x.id!==z.id); saveMap(); renderMap();
    });
    svg.appendChild(el);
  });
  wrapper.appendChild(svg);
}

/* ── Туман войны ── */
function fitFog(fog, m, z){
  const dpr=window.devicePixelRatio||1;
  fog.style.width='100%'; fog.style.height='100%';
  fog.width=Math.round(m.baseW*(z||1)*dpr);
  fog.height=Math.round(m.baseH*(z||1)*dpr);
}
function drawFog(ctx, fog, m, z){
  if(!ctx) return;
  const dpr=window.devicePixelRatio||1;
  ctx.clearRect(0,0,fog.width,fog.height);
  if(!m.fogOn || !(m.fog||[]).length) return;
  ctx.save();
  ctx.scale(dpr*(z||1), dpr*(z||1));
  ctx.lineCap='round'; ctx.lineJoin='round';
  if(m.fogSoft) ctx.filter='blur(3px)';
  (m.fog||[]).forEach(s=>{
    if(!s.pts || !s.pts.length) return;
    const reveal = s.mode==='reveal';
    ctx.globalCompositeOperation = reveal ? 'destination-out' : 'source-over';
    ctx.strokeStyle = reveal ? 'rgba(0,0,0,1)' : 'rgba(10,12,16,0.94)';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = Math.max(1, +s.width||60);
    ctx.beginPath();
    if(s.type==='fill' && s.pts.length>=3){
      s.pts.forEach((p,i)=> i? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
      ctx.closePath();
      ctx.fill();
    } else if(s.pts.length===1){
      ctx.arc(s.pts[0][0], s.pts[0][1], Math.max(3, ctx.lineWidth/2), 0, Math.PI*2);
      ctx.fill();
    } else {
      s.pts.forEach((p,i)=> i? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
      ctx.stroke();
    }
  });
  ctx.restore();
}
function bindFog(fog, wrapper, m, z){
  const dpr=window.devicePixelRatio||1;
  let painting=false, cur=null;
  const toBase = e => {
    const r=fog.getBoundingClientRect();
    return [ (e.clientX-r.left)/(z||1), (e.clientY-r.top)/(z||1) ];
  };
  fog.addEventListener('pointerdown', e=>{
    if(mapFogMode==='off' || mapLocked) return;
    e.preventDefault(); e.stopPropagation();
    fog.setPointerCapture && fog.setPointerCapture(e.pointerId);
    painting=true;
    cur={ mode: mapFogMode==='reveal'?'reveal':'hide',
          width: Math.round(Math.max(24, mapCellPx(m)*2.6)),
          pts:[toBase(e)] };
  });
  fog.addEventListener('pointermove', e=>{
    if(!painting||!cur) return;
    e.preventDefault();
    cur.pts.push(toBase(e));
    // рисуем сразу, чтобы было видно мазок
    const ctx=fog.getContext('2d');
    ctx.save(); ctx.scale(dpr*(z||1), dpr*(z||1));
    const reveal = cur.mode==='reveal';
    ctx.globalCompositeOperation = reveal ? 'destination-out' : 'source-over';
    ctx.strokeStyle = reveal ? 'rgba(0,0,0,1)' : 'rgba(10,12,16,0.94)';
    ctx.lineWidth = cur.width; ctx.lineCap='round'; ctx.lineJoin='round';
    const p0=cur.pts[cur.pts.length-2]||cur.pts[0], p1=cur.pts[cur.pts.length-1];
    ctx.beginPath(); ctx.moveTo(p0[0],p0[1]); ctx.lineTo(p1[0],p1[1]); ctx.stroke();
    ctx.restore();
  });
  const end=()=>{
    if(!painting) return;
    painting=false;
    if(cur && cur.pts.length){ m.fog.push(cur); m.fogOn=true; saveMap(); }
    cur=null;
    renderMap();
  };
  fog.addEventListener('pointerup', end);
  fog.addEventListener('pointercancel', end);
  fog.addEventListener('pointerleave', end);
}

/* Переключатели карты: форма клетки, привязка, размер клетки */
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

import { ShiraStore } from '../core/00-storage.js';
/* ── меню «Добавить карту» ── */
let mapAddMenuEl=null;
function openMapAddMenu(btn){
  if(!mapAddMenuEl){
    const el=document.createElement('div');
    el.id='mapAddMenu'; el.className='map-add-menu'; el.hidden=true;
    el.innerHTML='<button type="button" data-act="file">С компьютера</button>'
      +'<button type="button" data-act="url">По ссылке</button>'
      +'<button type="button" data-act="blank">Пустая карта (квадраты)</button>';
    el.addEventListener('click', e=>{
      const b=e.target.closest('button'); if(!b) return;
      const act=b.dataset.act;
      el.hidden=true;
      if(act==='file') document.getElementById('mapFileInput')?.click();
      else if(act==='url') mapAddFromUrl();
      else if(act==='blank') addFullScreenMap();
    });
    document.body.appendChild(el);
    mapAddMenuEl=el;
    document.addEventListener('pointerdown', e=>{
      if(el.hidden) return;
      if(el.contains(/** @type {Node} */ (e.target)) || e.target.closest('#mapAdd, #mapAddTab')) return;
      el.hidden=true;
    });
    document.addEventListener('keydown', e=>{ if(e.key==='Escape' && !el.hidden) el.hidden=true; });
  }
  mapAddMenuEl.hidden=false;
  const r=btn.getBoundingClientRect();
  const w=mapAddMenuEl.offsetWidth||210;
  mapAddMenuEl.style.left=Math.max(8, Math.min(window.innerWidth-w-8, r.left))+'px';
  mapAddMenuEl.style.top=(r.bottom+8)+'px';
}
/* ── обработчики карты ── */
{ const fi=document.getElementById('mapFileInput');
  if(fi) fi.addEventListener('change', e=>{ const f=e.target.files && e.target.files[0]; if(f) mapAddFromFile(f); e.target.value=''; });
  const add=document.getElementById('mapAdd'); if(add && !add.dataset.bound){ add.dataset.bound='1'; add.addEventListener('click', ()=> openMapAddMenu(add)); }
  const drawSel=document.getElementById('mapDrawTool');
  if(drawSel && !drawSel.dataset.bound){
    drawSel.dataset.bound='1';
    drawSel.addEventListener('change', ()=>{
      mapPenOn = drawSel.value!=='none' && drawSel.value!=='select';
      if(drawSel.value!=='select' && window.drawSelectIndex) window.drawSelectIndex(-1);
      updateMapPenBtn();
      const mc=document.getElementById('mapCanvas');
      if(mc){ const m=curMap(); if(m){ m.scrollX=mc.scrollLeft; m.scrollY=mc.scrollTop; } }
      renderMap();
      if(mapPenOn) toast('Рисование включено: тяните по карте');
    });
  }
  const snapShapes=document.getElementById('mapSnapShapes');
  if(snapShapes && !snapShapes.dataset.bound){
    snapShapes.dataset.bound='1';
    snapShapes.addEventListener('click', ()=>{
      const m=curMap(); if(!m) return;
      const cell=mapCellPx(m);
      const ox=+m.cellOffX||0, oy=+m.cellOffY||0;
      const shapes=(m.draw||[]).slice();
      if(!shapes.length){ toast('На карте пока нечего выравнивать'); return; }
      // Сгенерированное подземелье: сдвигаем весь рисунок целиком,
      // иначе комнаты разъезжаются с коридорами и двери превращаются в клетки.
      const hasPaths=shapes.some(s=> s.type==='cpath' || s.type==='poly');
      if(hasPaths){
        let minX=Infinity, minY=Infinity;
        const acc=(x,y)=>{ if(x<minX) minX=x; if(y<minY) minY=y; };
        shapes.forEach(s=>{
          if(s.type==='rect'||s.type==='ellipse'||s.type==='corridor'){ acc(s.x,s.y); }
          else if(Array.isArray(s.pts)){ s.pts.forEach(p=> acc(p[0],p[1])); }
        });
        if(!isFinite(minX)||!isFinite(minY)){ toast('Не удалось определить границы рисунка'); return; }
        const dx=ox + Math.round((minX-ox)/cell)*cell - minX;
        const dy=oy + Math.round((minY-oy)/cell)*cell - minY;
        if(Math.abs(dx)<0.5 && Math.abs(dy)<0.5){ toast('Подземелье уже стоит по сетке'); return; }
        shapes.forEach(s=>{
          if(s.type==='rect'||s.type==='ellipse'||s.type==='corridor'){ s.x+=dx; s.y+=dy; }
          else if(Array.isArray(s.pts)){ s.pts=s.pts.map(p=>[p[0]+dx,p[1]+dy]); }
        });
        saveMap(); renderMap(); toast('Подземелье выровнено целиком — комнаты и коридоры не разъехались');
        return;
      }
      let n=0;
      shapes.forEach(s=>{
        if(s.wall===false) return; // двери и декор не трогаем
        if(s.type==='rect' || s.type==='ellipse' || s.type==='corridor'){
          if((+s.w||0) < cell*0.6 || (+s.h||0) < cell*0.6) return;
          const nx=ox + Math.round((s.x-ox)/cell)*cell, ny=oy + Math.round((s.y-oy)/cell)*cell;
          const nw=Math.max(cell, Math.round(s.w/cell)*cell), nh=Math.max(cell, Math.round(s.h/cell)*cell);
          if(Math.abs(nx-s.x)>0.5 || Math.abs(ny-s.y)>0.5 || Math.abs(nw-s.w)>0.5 || Math.abs(nh-s.h)>0.5){
            s.x=nx; s.y=ny; s.w=nw; s.h=nh; n++;
          }
        }
      });
      if(!n){ toast('Фигуры уже стоят по сетке'); return; }
      saveMap(); renderMap(); toast('Выровнено по сетке: '+n);
    });
  }
  const drawClr=document.getElementById('mapDrawClear');
  if(drawClr && !drawClr.dataset.bound){
    drawClr.dataset.bound='1';
    drawClr.addEventListener('click', ()=>{
      const m=curMap(); if(!m) return;
      if(!(m.draw && m.draw.length)){ toast('На карте пока ничего не нарисовано'); return; }
      m.draw=[]; saveMap(); renderMap(); toast('Рисунок стёрт');
    });
  }
  const moreBtn=document.getElementById('mapMoreBtn');
  const adv=document.getElementById('mapAdvanced');
  if(moreBtn && adv && !moreBtn.dataset.bound){
    moreBtn.dataset.bound='1';
    moreBtn.addEventListener('click', ()=>{
      const open=adv.hidden;
      adv.hidden=!open;
      moreBtn.classList.toggle('active', open);
      moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  const railToggle=document.getElementById('mapRailToggle');
  const mapLayout=document.querySelector('.map-layout');
  if(railToggle && mapLayout && !railToggle.dataset.bound){
    railToggle.dataset.bound='1';
    const KEY='shirma_map_rail_collapsed';
    const narrow=()=> !!(window.matchMedia && window.matchMedia('(max-width:820px)').matches);
    const applyRail=(collapsed)=>{
      mapLayout.classList.toggle('rail-collapsed', !!collapsed);
      mapLayout.classList.toggle('rail-open', !collapsed);
      railToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      // на узком экране панель — выдвижная: положение задаём явно
      const rail=mapLayout.querySelector('.map-rail');
      if(rail){
        if(narrow()){
          rail.style.left = collapsed ? '-105%' : '0';
          rail.style.opacity = collapsed ? '0' : '1';
          rail.style.pointerEvents = collapsed ? 'none' : 'auto';
        } else {
          rail.style.left=''; rail.style.opacity=''; rail.style.pointerEvents='';
        }
      }
    };
    let stored=null;
    try{ stored=ShiraStore.text(KEY); }catch(e){}
    applyRail(narrow() ? true : stored==='1');
    railToggle.addEventListener('click', ()=>{
      const collapsed=!mapLayout.classList.contains('rail-collapsed');
      applyRail(collapsed);
      try{ ShiraStore.setText(KEY, collapsed ? '1' : '0'); }catch(e){}
      mapResizeTimer && clearTimeout(mapResizeTimer);
    });
    const tabsEl=document.getElementById('mapTabs');
    if(tabsEl) tabsEl.addEventListener('click', e=>{
      if(!e.target.closest('.map-tab')) return;
      if(narrow()) applyRail(true);
    });
  }
  const zl=document.getElementById('mapZoomReset');
  if(zl) zl.addEventListener('click', ()=>{ if(mapLocked) return; const m=curMap(); if(m){ m.userZoom=1; m.scrollX=0; m.scrollY=0; saveMap(); renderMap(); } });
  const zi=document.getElementById('mapZoomIn');
  if(zi) zi.addEventListener('click', ()=> mapZoom(1));
  const zo=document.getElementById('mapZoomOut');
  if(zo) zo.addEventListener('click', ()=> mapZoom(-1));
  const mcEl=document.getElementById('mapCanvas');
  if(mcEl && !mcEl.dataset.zoomBound){
    mcEl.dataset.zoomBound='1';
    mcEl.addEventListener('wheel', e=>{
      if(mapLocked) return;
      e.preventDefault();
      mapZoom(e.deltaY < 0 ? 1 : -1);
    }, { passive:false });
  }
  document.getElementById('mapLock')&&document.getElementById('mapLock').addEventListener('click', ()=>{
    mapLocked=!mapLocked;
    const mc=document.getElementById('mapCanvas');
    if(mc){ const m=curMap(); if(m){ m.scrollX=mc.scrollLeft; m.scrollY=mc.scrollTop; } }
    renderMap();
  });
  document.getElementById('mapAddMarker')&&document.getElementById('mapAddMarker').addEventListener('click', addMapMarker);
  const gridBtn=document.getElementById('mapGrid');
  if(gridBtn){
    function updateGrid(){ gridBtn.classList.toggle('active', !!mapGridOn); }
    gridBtn.addEventListener('click', ()=>{ mapGridOn=!mapGridOn; saveMap(); renderMap(); updateGrid(); });
    updateGrid();
  }
  const stepSel=document.getElementById('mapGridStep');
  if(stepSel){
    stepSel.value = String(mapGridStep);
    stepSel.addEventListener('change', ()=>{ mapGridStep=parseInt(stepSel.value,10)||18; saveMap(); renderMap(); });
  }
  const pen=document.getElementById('mapPen'); if(pen) pen.addEventListener('click', ()=>{ mapPenOn=!mapPenOn; updateMapPenBtn(); });
  document.getElementById('mapRuler')&&document.getElementById('mapRuler').addEventListener('click', mapRulerToggle);
  document.getElementById('mapDup')&&document.getElementById('mapDup').addEventListener('click', mapDuplicate);
  document.getElementById('mapSnap')&&document.getElementById('mapSnap').addEventListener('click', mapSnapPNG);
  document.getElementById('mapPenClear')&&document.getElementById('mapPenClear').addEventListener('click', mapClearDraw);
  const mc=document.getElementById('mapCanvas');
  if(mc){
    mc.addEventListener('scroll', ()=>{
      hideMapNoteTip();
      const m=curMap(); if(!m||mapLocked) return; m.scrollX=mc.scrollLeft; m.scrollY=mc.scrollTop; saveMap();
    });
    // зум колесом отключён — колесо прокручивает карту
    // панорама: тащим пустое место карты мышью
    mc.addEventListener('mousedown', e=>{
      if(mapLocked||mapPenOn) return;
      if(e.target.closest('.map-marker')||e.target.closest('.map-token')||e.target.closest('.map-draw')||e.target.closest('.map-prop')) return;
      e.preventDefault();
      const sx=e.clientX, sy=e.clientY, sl=mc.scrollLeft, st=mc.scrollTop;
      let moved=false;
      pointerDrag(e, ev=>{
        const dx=ev.clientX-sx, dy=ev.clientY-sy;
        if(dx||dy) moved=true;
        mc.scrollLeft=sl-dx; mc.scrollTop=st-dy;
        clampMapScroll(mc);
      }, ()=>{
        if(moved){ const m=curMap(); if(m){ m.scrollX=mc.scrollLeft; m.scrollY=mc.scrollTop; saveMap(); } }
      });
    });
  }
  // клик по карте: расстановка маркера (режим placement)
  { const MC=document.getElementById('mapCanvas');
    if(MC){
      MC.addEventListener('click', e=>{
        if(e.target.closest('.map-marker')||e.target.closest('.map-prop')||e.target.closest('.map-draw')) return;
        if(e.target.closest('.zone')) return;        // зону тащим, новую не ставим
        const m=curMap(); if(!m) return;
        const w=MC.querySelector('.map-zoom'); if(!w) return;
        const r=w.getBoundingClientRect();
        const z=mapFitScale(MC, m) * (m.userZoom||1);
        const x=(e.clientX-r.left)/z, y=(e.clientY-r.top)/z;
        if(x<0||y<0||x>m.baseW||y>m.baseH) return;
        if(mapRulerOn){
          if(!Array.isArray(rulerPts)) rulerPts=[];
          rulerPts.push({x:x, y:y});
          const n=rulerPts.length;
          const cell=Math.max(1,mapCellPx(m)), fpc=Math.max(1,m.feetPerCell||5);
          const segPx = n>1 ? Math.hypot(x-rulerPts[n-2].x, y-rulerPts[n-2].y) : 0;
          let totalPx=0;
          for(let i=1;i<rulerPts.length;i++) totalPx += Math.hypot(rulerPts[i].x-rulerPts[i-1].x, rulerPts[i].y-rulerPts[i-1].y);
          const segFt=Math.round(segPx/cell*fpc), totalFt=Math.round(totalPx/cell*fpc);
          const l=document.getElementById('mapRulerLabel');
          if(l){ l.hidden=false; l.textContent = n===1 ? 'Точка 1 — кликните следующую' : ('Точек: '+n+' · отрезок '+segFt+' фт · всего '+totalFt+' фт'); }
          toast(n===1 ? 'Линейка: точка 1' : 'Всего: '+totalFt+' фт');
          renderMap();
          return;
        }
        if(mapPlaceOn){ const sp=snapPoint(m,x,y); placeMarkerAt(sp.x,sp.y); return; }
        if(mapZoneType!=='none'){ placeZoneAt(m, x, y); return; }
        if(selectedMarkerId){ selectedMarkerId=null; renderMap(); if(window.updateMapMarkerCtl) window.updateMapMarkerCtl(); }
      });
    }
    // панель управления выбранным маркером
    const ctl=document.getElementById('markerCtl');
    function updateMarkerCtl(){
      if(!ctl) return;
      const m=curMap();
      const k = m && selectedMarkerId ? m.markers.find(x=>x.id===selectedMarkerId) : null;
      const isTok = !!(k && (k.kind==='pc' || k.kind==='mob'));
      ctl.hidden = !k || isTok;
      const nm=document.getElementById('markerName'); if(nm) nm.textContent=k?k.label:'';
      const nb=document.getElementById('markerNote');
      if(nb){
        const linked = !!(k && markerLinkedBlock(m,k));
        nb.textContent = linked ? 'Открыть заметку' : 'Создать заметку';
        nb.title = linked ? 'Перейти к связанной заметке на ширме' : 'Создать заметку на ширме и связать её с меткой';
      }
    }
    function deselect(){ selectedMarkerId=null; renderMap(); updateMarkerCtl(); }
    document.getElementById('markerRename')&&document.getElementById('markerRename').addEventListener('click', async ()=>{
      const m=curMap(); const k=m&&selectedMarkerId?m.markers.find(x=>x.id===selectedMarkerId):null; if(!k) return;
      const t=await uiPrompt('Имя маркера:',k.label); if(t===null) return; k.label=(t.trim()||'Маркер').slice(0,40); saveMap(); renderMap(); updateMarkerCtl();
    });
    document.getElementById('markerColor')&&document.getElementById('markerColor').addEventListener('click', ()=>{
      const palette=['#7fb3e6','#c0564f','#86c48f','#c9a227','#c9a2e6','#e68a4a','#6ac4c9'];
      const m=curMap(); const k=m&&selectedMarkerId?m.markers.find(x=>x.id===selectedMarkerId):null; if(!k) return;
      const i=palette.indexOf(k.color); k.color=palette[(i+1)%palette.length]; saveMap(); renderMap(); updateMarkerCtl();
    });
    document.getElementById('markerDel')&&document.getElementById('markerDel').addEventListener('click', async ()=>{
      const m=curMap(); if(!m||!selectedMarkerId) return; if(!(await uiConfirm('Удалить маркер?'))) return;
      m.markers=m.markers.filter(x=>x.id!==selectedMarkerId); selectedMarkerId=null; saveMap(); renderMap(); updateMarkerCtl();
    });
    document.getElementById('markerNote')&&document.getElementById('markerNote').addEventListener('click', ()=>{
      const m=curMap(); const k=m&&selectedMarkerId?m.markers.find(x=>x.id===selectedMarkerId):null; if(!k) return;
      markerNoteAction(m,k); updateMarkerCtl();
    });
    document.getElementById('markerDone')&&document.getElementById('markerDone').addEventListener('click', deselect);
    window.updateMapMarkerCtl=updateMarkerCtl;
  }
}



/* ── Ассеты и пропсы карты ── */
(function mapProps(){
  const btn=document.getElementById('mapAssets');
  const modal=document.getElementById('tilesModal');
  const grid=document.getElementById('tilesGrid');
  const closeBtn=document.getElementById('tilesClose');
  if(!btn || !modal || !grid) return;
  function renderPalette(){
    const cats = window.MAP_TILES || [];
    grid.innerHTML = cats.map(cat =>
      '<div class="tiles-cat">'+escapeHtml(cat.cat)+'</div>'+
      '<div class="tiles-grid">'+cat.items.map(it =>
        '<button class="tile-btn" data-tile="'+escapeHtml(it.file)+'" title="'+escapeHtml(it.name)+'">'+
        '<img src="assets/tiles/'+escapeHtml(it.file)+'?v=2" alt="" loading="lazy">'+
        '<span>'+escapeHtml(it.name)+'</span></button>').join('')+'</div>').join('');
    grid.querySelectorAll('[data-tile]').forEach(b=>{
      b.addEventListener('click', ()=>{ addPropAt(b.dataset.tile); closeModal(modal); });
    });
  }
  function mapViewCenter(){
    const mc=document.getElementById('mapCanvas'); const m=curMap();
    if(!mc || !m) return { x:0, y:0 };
    const z=Math.min(8, Math.max(0.05, mapFitScale(mc,m)*(m.userZoom||1)));
    const x=(mc.scrollLeft + mc.clientWidth/2)/z;
    const y=(mc.scrollTop + mc.clientHeight/2)/z;
    return { x:Math.max(0, Math.min(m.baseW, x)), y:Math.max(0, Math.min(m.baseH, y)) };
  }
  function addPropAt(file){
    const m=curMap(); if(!m) return;
    const c=mapViewCenter();
    const p=normProp({ file:file, x:c.x, y:c.y });
    (m.props=m.props||[]).push(p);
    selectedPropId=p.id;
    saveMap(); renderMap();
  }
  function updatePropCtl(){
    const ctl=document.getElementById('propCtl'); if(!ctl) return;
    const m=curMap();
    const p=m && selectedPropId ? (m.props||[]).find(x=>x.id===selectedPropId) : null;
    ctl.hidden=!p;
    const nm=document.getElementById('propName'); if(nm) nm.textContent = p ? p.file.replace(/^.*\//,'').replace(/\.png$/,'') : 'Пропс';
    const sv=document.getElementById('propSizeVal'); if(sv) sv.textContent = p ? (Math.round(p.w*100)/100)+'×' : '1×';
  }
  btn.addEventListener('click', ()=>{ renderPalette(); openModal(modal, btn); });
  closeBtn && closeBtn.addEventListener('click', ()=> closeModal(modal));
  modal.addEventListener('click', e=>{ if(e.target===modal) closeModal(modal); });
  document.getElementById('propRotL')&&document.getElementById('propRotL').addEventListener('click', ()=>{
    const m=curMap(); const p=m&&selectedPropId?(m.props||[]).find(x=>x.id===selectedPropId):null; if(!p) return;
    p.rot=((p.rot-90)%360+360)%360; saveMap(); renderMap();
  });
  document.getElementById('propRotR')&&document.getElementById('propRotR').addEventListener('click', ()=>{
    const m=curMap(); const p=m&&selectedPropId?(m.props||[]).find(x=>x.id===selectedPropId):null; if(!p) return;
    p.rot=((p.rot+90)%360+360)%360; saveMap(); renderMap();
  });
  document.getElementById('propFlip')&&document.getElementById('propFlip').addEventListener('click', ()=>{
    const m=curMap(); const p=m&&selectedPropId?(m.props||[]).find(x=>x.id===selectedPropId):null; if(!p) return;
    p.flip=!p.flip; saveMap(); renderMap();
  });
  document.getElementById('propSizeM')&&document.getElementById('propSizeM').addEventListener('click', ()=>{
    const m=curMap(); const p=m&&selectedPropId?(m.props||[]).find(x=>x.id===selectedPropId):null; if(!p) return;
    p.w=Math.max(0.5, Math.round((p.w-0.5)*100)/100); saveMap(); renderMap();
  });
  document.getElementById('propSizeP')&&document.getElementById('propSizeP').addEventListener('click', ()=>{
    const m=curMap(); const p=m&&selectedPropId?(m.props||[]).find(x=>x.id===selectedPropId):null; if(!p) return;
    p.w=Math.min(4, Math.round((p.w+0.5)*100)/100); saveMap(); renderMap();
  });
  document.getElementById('propDel')&&document.getElementById('propDel').addEventListener('click', async ()=>{
    const m=curMap(); if(!m||!selectedPropId) return; if(!(await uiConfirm('Удалить пропс?'))) return;
    m.props=(m.props||[]).filter(x=>x.id!==selectedPropId); selectedPropId=null; saveMap(); renderMap();
  });
  document.getElementById('propDone')&&document.getElementById('propDone').addEventListener('click', ()=>{ selectedPropId=null; renderMap(); });
  window.updatePropCtl=updatePropCtl;
})();


/* ── Генератор подземелий и JSON карты ── */
(function mapTools(){
  const gen=document.getElementById('mapGen');
  const exp=document.getElementById('mapExport');
  const imp=document.getElementById('mapImport');
  const inp=document.getElementById('mapImportInput');
  if(!gen) return;
  async function generateBsp(){
    const m=curMap(); if(!m) return;
    if((m.draw||[]).length){
      if(!(await uiConfirm('Очистить текущий рисунок и сгенерировать подземелье?'))) return;
      m.draw=[];
    }
    const cell=mapCellPx(m);
    const snap=v=>Math.round(v/cell)*cell;
    function makeRoom(node){
      const mgn=cell*1.2;
      const maxW=Math.max(cell*2.4, node.w-mgn*2), maxH=Math.max(cell*2.4, node.h-mgn*2);
      let w=Math.min(maxW, cell*(2.4+Math.random()*2.6));
      let h=Math.min(maxH, cell*(2.4+Math.random()*2.6));
      w=Math.max(cell*2, Math.round(w/cell)*cell);
      h=Math.max(cell*2, Math.round(h/cell)*cell);
      let x=node.x+(node.w-w)/2 + (Math.random()-0.5)*Math.min(cell, Math.max(0,maxW-w));
      let y=node.y+(node.h-h)/2 + (Math.random()-0.5)*Math.min(cell, Math.max(0,maxH-h));
      x=Math.round(x/cell)*cell;
      y=Math.round(y/cell)*cell;
      x=Math.max(0, Math.min(m.baseW-w, x));
      y=Math.max(0, Math.min(m.baseH-h, y));
      const room={ type:'rect', x:x, y:y, w:w, h:h, color:'#111', fill:'rgba(255,255,255,.5)', width:2, wall:true };
      m.draw.push(room); return room;
    }
    function splitNode(node, depth){
      const min=cell*5;
      if(depth<=0 || (node.w<2*min && node.h<2*min)){ node.room=makeRoom(node); return node; }
      if(node.w>=node.h){
        if(node.w<2*min){ node.room=makeRoom(node); return node; }
        const cut=min+Math.random()*(node.w-2*min);
        node.axis='x'; node.cut=node.x+cut;
        node.left=splitNode({x:node.x,y:node.y,w:cut,h:node.h},depth-1);
        node.right=splitNode({x:node.x+cut,y:node.y,w:node.w-cut,h:node.h},depth-1);
      } else {
        if(node.h<2*min){ node.room=makeRoom(node); return node; }
        const cut=min+Math.random()*(node.h-2*min);
        node.axis='y'; node.cut=node.y+cut;
        node.left=splitNode({x:node.x,y:node.y,w:node.w,h:cut},depth-1);
        node.right=splitNode({x:node.x,y:node.y+cut,w:node.w,h:node.h-cut},depth-1);
      }
      return node;
    }
    function collect(node, out){ if(!node) return out; if(node.room){ out.push(node.room); return out; } collect(node.left,out); collect(node.right,out); return out; }
    function nearestRoom(list, edge, dir){
      let best=null, bestVal=null;
      list.forEach(r=>{
        const v = edge==='x' ? (dir>0 ? r.x+r.w : r.x) : (dir>0 ? r.y+r.h : r.y);
        if(bestVal===null || (dir>0 ? v>bestVal : v<bestVal)){ bestVal=v; best=r; }
      });
      return best;
    }
    function connect(node){
      if(!node || !node.left) return;
      connect(node.left); connect(node.right);
      const leftRooms=collect(node.left,[]), rightRooms=collect(node.right,[]);
      if(!leftRooms.length || !rightRooms.length) return;
      const t=Math.max(2,cell*0.7);
      function pushPath(pts){
        const clean=[];
        pts.forEach(p=>{ const q=clean[clean.length-1]; if(!q || Math.abs(q[0]-p[0])>0.5 || Math.abs(q[1]-p[1])>0.5) clean.push([p[0],p[1]]); });
        if(clean.length>=2) m.draw.push({ type:'cpath', pts:clean, w:t, color:'#111', fill:'rgba(0,0,0,.06)', width:2 });
      }
      if(node.axis==='x'){
        const ra=nearestRoom(leftRooms,'x',1), rb=nearestRoom(rightRooms,'x',-1);
        const ax=ra.x+ra.w, bx=rb.x;
        if(bx-ax<4) return;
        const cut=Math.max(ax+1, Math.min(bx-1, node.cut));
        const ay=snap(ra.y+ra.h/2), by=snap(rb.y+rb.h/2);
        if(Math.abs(ay-by)>0.5) pushPath([[ax,ay],[cut,ay],[cut,by],[bx,by]]);
        else pushPath([[ax,ay],[bx,by]]);
      } else {
        const ra=nearestRoom(leftRooms,'y',1), rb=nearestRoom(rightRooms,'y',-1);
        const ay=ra.y+ra.h, by=rb.y;
        if(by-ay<4) return;
        const cut=Math.max(ay+1, Math.min(by-1, node.cut));
        const ax=snap(ra.x+ra.w/2), bx=snap(rb.x+rb.w/2);
        if(Math.abs(ax-bx)>0.5) pushPath([[ax,ay],[ax,cut],[bx,cut],[bx,by]]);
        else pushPath([[ax,ay],[ax,by]]);
      }
    }
    const pad=cell*1.2;
    const root={ x:pad, y:pad, w:Math.max(cell*10, m.baseW-pad*2), h:Math.max(cell*10, m.baseH-pad*2) };
    splitNode(root, 4);
    connect(root);
    const rooms=m.draw.filter(d=>d.type==='rect'||d.type==='ellipse');
    const corrs=m.draw.filter(d=>d.type==='cpath');
    const doors=[];
    corrs.forEach(c=>{
      const pts=c.pts||[]; if(pts.length<2) return;
      const t=c.w||0; if(t<=0) return;
      const p0=pts[0], p1=pts[1], pn=pts[pts.length-1], pm=pts[pts.length-2];
      const h0=Math.abs(p1[0]-p0[0])>=Math.abs(p1[1]-p0[1]);
      doors.push(h0 ? {x:p0[0]-4,y:p0[1]-t/2,w:8,h:t} : {x:p0[0]-t/2,y:p0[1]-4,w:t,h:8});
      const hN=Math.abs(pn[0]-pm[0])>=Math.abs(pn[1]-pm[1]);
      doors.push(hN ? {x:pn[0]-4,y:pn[1]-t/2,w:8,h:t} : {x:pn[0]-t/2,y:pn[1]-4,w:t,h:8});
    });
    const doorShapes=doors.map(d=>({type:'rect', x:d.x, y:d.y, w:d.w, h:d.h, color:'#fff', fill:'#fff', width:1, wall:false}));
    m.draw=rooms.concat(doorShapes, corrs);
    saveMap(); renderMap(); toast('Подземелье сгенерировано');
  }
  function exportMap(){
    const m=curMap(); if(!m) return;
    const txt=JSON.stringify(normMap(m), null, 1);
    saveFile((m.name||'карта')+'.json', txt, 'application/json');
    toast('Карта сохранена в JSON');
  }
  gen.addEventListener('click', generateBsp);
  exp && exp.addEventListener('click', exportMap);
  imp && imp.addEventListener('click', ()=>{ if(inp) inp.click(); });
  inp && inp.addEventListener('change', ()=>{
    const f=inp.files && inp.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{
      try{
        const obj=JSON.parse(String(r.result||'{}'));
        const m=normMap(obj);
        maps.push(m); activeMapId=m.id; saveMap(); renderMap();
        toast('Карта импортирована');
      }catch(e){ uiAlert('Не удалось прочитать JSON карты'); }
      inp.value='';
    };
    r.readAsText(f);
  });
})();


/* ── Боковая панель инструментов карты ── */
(function mapMenus(){
  const bar=document.getElementById('mapMenus');
  if(!bar) return;
  const gDraw=document.getElementById('msDraw');
  const gObj=document.getElementById('msObj');
  const gCreate=document.getElementById('msCreate');
  const gView=document.getElementById('msView');
  const gZones=document.getElementById('msZones');
  const gMore=document.getElementById('msMore');
  function move(id,parent){ const el=document.getElementById(id); if(el&&parent) parent.appendChild(el); }
  ['mapDrawTool','mapRuler','mapSnapShapes','mapDrawHint'].forEach(id=>move(id,gDraw));
  ['mapAddToken','mapAddMarker'].forEach(id=>move(id,gObj));
  ['mapGen','mapRoomsLib','mapAssets'].forEach(id=>move(id,gCreate));
  ['mapShape','mapCellPx','mapFeet','mapSnap','mapMono','mapFull'].forEach(id=>move(id,gView));
  ['mapZoneType','mapZoneAdd','mapZoneClear','mapFogMode','mapFogSoft','mapFogHideAll','mapFogShowAll','mapFogRoom'].forEach(id=>move(id,gZones));
  ['mapDrawClear','mapExport','mapImport','mapImportInput','mapFileInput','mapRulerLabel','mapTypeHint'].forEach(id=>move(id,gMore));
  const more=document.getElementById('mapMoreBtn'); if(more) more.style.display='none';
  const adv=document.getElementById('mapAdvanced'); if(adv) adv.hidden=true;
  const toolsBtn=document.getElementById('mapToolsBtn'); if(toolsBtn) toolsBtn.style.display='none';
  const segSync=[];
  function seg(selId,parent,opts){
    const sel=document.getElementById(selId);
    if(!sel || !parent) return;
    const box=document.createElement('div');
    box.className='ms-seg'+(opts.length===2?' two':'');
    opts.forEach(o=>{
      const b=document.createElement('button');
      b.type='button'; b.title=o.t; b.dataset.val=o.v;
      b.innerHTML='<span class="gi" data-gi="'+o.i+'"></span><span>'+o.l+'</span>';
      b.addEventListener('click', ()=>{ sel.value=o.v; sel.dispatchEvent(new Event('change',{bubbles:true})); syncSel(); });
      box.appendChild(b);
    });
    parent.insertBefore(box, sel);
    sel.hidden=true;
    function syncSel(){ box.querySelectorAll('button').forEach(b=>b.classList.toggle('active', b.dataset.val===sel.value)); }
    sel.addEventListener('change', syncSel);
    syncSel();
    hydrateIcons(box);
    segSync.push(syncSel);
  }
  seg('mapDrawTool', gDraw, [
    {v:'none',l:'Выкл',i:'off',t:'Инструмент выключен'},
    {v:'select',l:'Выбор',i:'select',t:'Выбор фигур: двигать, менять размер, удалять'},
    {v:'pen',l:'Перо',i:'pen',t:'Свободное рисование'},
    {v:'room',l:'Комната',i:'room',t:'Прямоугольная комната'},
    {v:'oval',l:'Зал',i:'oval',t:'Овальный зал'},
    {v:'corridor',l:'Коридор',i:'corridor',t:'Коридор'},
    {v:'poly',l:'Полигон',i:'polygon',t:'Многоугольная комната'}
  ]);
  seg('mapShape', gView, [
    {v:'hex',l:'Гексы',i:'hex',t:'Сетка: гексы'},
    {v:'square',l:'Квадраты',i:'square',t:'Сетка: квадраты'}
  ]);
  seg('mapFogMode', gZones, [
    {v:'off',l:'Выкл',i:'off',t:'Туман войны выключен'},
    {v:'hide',l:'Скрыть',i:'moon',t:'Закрыть области туманом'},
    {v:'reveal',l:'Открыть',i:'sun',t:'Открыть области'}
  ]);
  window.__msSync = ()=>segSync.forEach(f=>f());
  function updateDrawCtl(){
    const ctl=document.getElementById('drawCtl'); if(!ctl) return;
    const m=curMap(); const i=window.__drawSelIndex;
    const s=(m && i>=0 && window.__drawSelMap===m.id)?(m.draw||[])[i]:null;
    ctl.hidden=!s;
  }
  window.updateDrawCtl=updateDrawCtl;
  const dcl=document.getElementById('drawCtlClose');
  if(dcl) dcl.addEventListener('click', ()=>{ window.drawSelectIndex(-1); renderMap(); });
  const ddel=document.getElementById('drawDelete');
  if(ddel) ddel.addEventListener('click', ()=>{ if(window.deleteDrawSel) window.deleteDrawSel(); });
  function rotateDrawSel(d){
    const m=curMap(); const i=window.__drawSelIndex;
    if(!m||i<0||!(m.draw||[])[i]) return;
    const s=m.draw[i];
    s.rot=(((+s.rot||0)+d)%360+360)%360;
    saveMap(); renderMap();
  }
  const rl=document.getElementById('drawRotL'); if(rl) rl.addEventListener('click', ()=>rotateDrawSel(-15));
  const rr=document.getElementById('drawRotR'); if(rr) rr.addEventListener('click', ()=>rotateDrawSel(15));
  document.addEventListener('keydown', e=>{
    if(currentTab!=='map') return;
    const tag=(e.target&&e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea'||tag==='select'||(e.target&&e.target.isContentEditable)) return;
    if((e.key==='Delete'||e.key==='Backspace') && window.__drawSelIndex>=0){
      e.preventDefault();
      if(window.deleteDrawSel) window.deleteDrawSel();
    }
  });
  function closeAll(keep){
    bar.querySelectorAll('.map-menu').forEach(m=>{
      const p=m.querySelector('.menu-panel'), b=m.querySelector('.map-menu-btn');
      const open=(m===keep);
      if(p) p.classList.toggle('open', open);
      if(b) b.setAttribute('aria-expanded', open?'true':'false');
    });
  }
  bar.querySelectorAll('.map-menu').forEach(m=>{
    const b=m.querySelector('.map-menu-btn');
    if(!b) return;
    b.addEventListener('click', e=>{
      e.stopPropagation();
      const p=m.querySelector('.menu-panel');
      const willOpen = p && !p.classList.contains('open');
      closeAll(willOpen ? m : null);
    });
  });
  document.addEventListener('click', e=>{ if(!bar.contains(/** @type {Node} */ (e.target))) closeAll(null); });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeAll(null); });
})();

Object.assign(window, {
  mapPickModal, mapPickSearch, mapPickResults, renderMapPicker, openMapPicker, addMapMarker, markerLinkedBlock, focusBlockOnScreen, openMarkerNote, showMapNoteTip, hideMapNoteTip, markerNoteAction, mapRulerToggle, mapDuplicate, mapSnapPNG, mapClearDraw, MAP_ROOM_LIB, MAP_DUNGEON_LIB, presetItems, presetBBox, presetColor, presetPreview, renderRoomLib, insertMapPreset, bindRoomLib, openMapAddMenu, renameMap
});

export {};

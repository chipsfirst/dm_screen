/* ── Туман: скрыть/открыть всё и открытие комнатой ── */
let mapFogRoomOn = false;
function rotatePt(px, py, cx, cy, deg){
  const a = (deg||0) * Math.PI / 180;
  const dx = px-cx, dy = py-cy;
  return [cx + dx*Math.cos(a) - dy*Math.sin(a), cy + dx*Math.sin(a) + dy*Math.cos(a)];
}
function unrotatePt(px, py, cx, cy, deg){
  return rotatePt(px, py, cx, cy, -(deg||0));
}
function pointInPoly(px, py, pts){
  let inside = false;
  for(let i=0, j=pts.length-1; i<pts.length; j=i++){
    const xi=pts[i][0], yi=pts[i][1], xj=pts[j][0], yj=pts[j][1];
    if(((yi>py)!==(yj>py)) && (px < (xj-xi)*(py-yi)/(yj-yi)+xi)) inside = !inside;
  }
  return inside;
}
function distToSeg(px, py, ax, ay, bx, by){
  const dx=bx-ax, dy=by-ay;
  const len2=dx*dx+dy*dy;
  let t = len2 ? ((px-ax)*dx+(py-ay)*dy)/len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px-(ax+t*dx), py-(ay+t*dy));
}
function roomFogShapeAt(m, x, y){
  const list = (m.draw||[]).slice().reverse();
  for(const s of list){
    if(s.type==='rect'){
      const cx=s.x+s.w/2, cy=s.y+s.h/2;
      const p=unrotatePt(x,y,cx,cy,s.rot||0);
      if(p[0]>=s.x && p[0]<=s.x+s.w && p[1]>=s.y && p[1]<=s.y+s.h){
        const pts=[[s.x,s.y],[s.x+s.w,s.y],[s.x+s.w,s.y+s.h],[s.x,s.y+s.h]]
          .map(q=>rotatePt(q[0],q[1],cx,cy,s.rot||0));
        return {kind:'fill', pts};
      }
    } else if(s.type==='ellipse'){
      const cx=s.x+s.w/2, cy=s.y+s.h/2;
      const p=unrotatePt(x,y,cx,cy,s.rot||0);
      const rx=Math.max(1,s.w/2), ry=Math.max(1,s.h/2);
      if(((p[0]-cx)/rx)**2 + ((p[1]-cy)/ry)**2 <= 1){
        const pts=[];
        for(let i=0;i<40;i++){
          const a=i/40*Math.PI*2;
          pts.push(rotatePt(cx+Math.cos(a)*rx, cy+Math.sin(a)*ry, cx, cy, s.rot||0));
        }
        return {kind:'fill', pts};
      }
    } else if(s.type==='poly'){
      const pts=s.pts||[];
      if(pts.length>=3){
        // грубая проверка без учёта поворота: полигоны комнат обычно не поворачивают
        if(pointInPoly(x,y,pts)) return {kind:'fill', pts};
      }
    } else if(s.type==='cpath'){
      const pts=s.pts||[];
      const half=Math.max(2,(+s.w||20)/2);
      for(let i=1;i<pts.length;i++){
        if(distToSeg(x,y,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]) <= half){
          return {kind:'stroke', pts, width:s.w};
        }
      }
      if(pts.length===1 && Math.hypot(x-pts[0][0],y-pts[0][1])<=half) return {kind:'stroke', pts, width:s.w};
    }
  }
  return null;
}
function mapFogRoomReset(){
  mapFogRoomOn = false;
  const b=document.getElementById('mapFogRoom'); if(b) b.classList.remove('active');
  const mc=document.getElementById('mapCanvas'); if(mc) mc.classList.remove('fog-room');
}
(function bindFogTools(){
  const hideAll=document.getElementById('mapFogHideAll');
  const showAll=document.getElementById('mapFogShowAll');
  const roomBtn=document.getElementById('mapFogRoom');
  const mc=document.getElementById('mapCanvas');
  if(hideAll) hideAll.addEventListener('click', ()=>{
    const m=curMap(); if(!m) return;
    m.fogOn=true;
    m.fog=[{ mode:'hide', type:'fill', width:0, pts:[[0,0],[m.baseW,0],[m.baseW,m.baseH],[0,m.baseH]] }];
    saveMap(); renderMap(); toast('Вся карта закрыта туманом');
  });
  if(showAll) showAll.addEventListener('click', ()=>{
    const m=curMap(); if(!m) return;
    m.fog=[]; m.fogOn=false;
    saveMap(); renderMap(); toast('Туман убран со всей карты');
    mapFogRoomReset();
  });
  if(roomBtn) roomBtn.addEventListener('click', ()=>{
    const m=curMap(); if(!m) return;
    mapFogRoomOn=!mapFogRoomOn;
    roomBtn.classList.toggle('active', mapFogRoomOn);
    if(mc) mc.classList.toggle('fog-room', mapFogRoomOn);
    toast(mapFogRoomOn ? 'Кликните по нарисованной комнате, чтобы открыть её' : 'Открытие комнатой выключено');
  });
  if(mc){
    mc.addEventListener('pointerdown', e=>{
      if(!mapFogRoomOn) return;
      e.preventDefault(); e.stopPropagation();
    }, true);
    mc.addEventListener('click', e=>{
      if(!mapFogRoomOn) return;
      const m=curMap(); if(!m) return;
      if(!m.fogOn){ toast('Сначала нажмите «Скрыть всё» или включите туман'); return; }
      const w=mc.querySelector('.map-zoom'); if(!w) return;
      const r=w.getBoundingClientRect();
      const z=mapFitScale(mc,m) * (m.userZoom||1);
      const x=(e.clientX-r.left)/z, y=(e.clientY-r.top)/z;
      e.preventDefault(); e.stopPropagation();
      const sh=roomFogShapeAt(m,x,y);
      if(!sh){ toast('Комната не найдена — кликните внутри нарисованной комнаты'); return; }
      m.fog=m.fog||[];
      if(sh.kind==='fill') m.fog.push({ mode:'reveal', type:'fill', width:0, pts:sh.pts });
      else m.fog.push({ mode:'reveal', type:'stroke', width:sh.width||20, pts:sh.pts });
      saveMap(); renderMap();
      toast('Комната открыта');
    }, true);
  }
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && mapFogRoomOn){ mapFogRoomReset(); toast('Открытие комнатой выключено'); }
  });
})();

export { pointInPoly, distToSeg };

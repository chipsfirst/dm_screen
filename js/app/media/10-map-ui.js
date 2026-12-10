function bindMapControls(){
  document.getElementById('mapShape')?.addEventListener('change', e=>{
    const m=curMap(); if(!m) return;
    m.shape = e.target.value==='square'? 'square' : 'hex';
    saveMap(); renderMap();
  });
  document.getElementById('mapSnap')?.addEventListener('change', e=>{
    const m=curMap(); if(!m) return;
    m.snap = !!e.target.checked; saveMap();
    toast(m.snap ? 'Привязка к клеткам включена' : 'Привязка к клеткам выключена');
  });
  document.getElementById('mapZoneType')?.addEventListener('change', e=>{
    mapZoneType = e.target.value;
    if(mapZoneType!=='none'){
      const sel=document.getElementById('mapDrawTool');
      if(sel && sel.value!=='none'){ sel.value='none'; sel.dispatchEvent(new Event('change',{bubbles:true})); }
      toast('Кликните по карте, чтобы поставить зону');
    }
  });
  const za=document.getElementById('mapZoneAdd');
  if(za && !za.dataset.bound){ za.dataset.bound='1'; za.addEventListener('click', ()=> openZoneDialog()); }
  bindZoneDialog();
  document.getElementById('mapZoneClear')?.addEventListener('click', ()=>{
    const m=curMap(); if(!m) return;
    m.zones=[]; saveMap(); renderMap(); toast('Зоны убраны');
  });
  document.getElementById('mapFeet')?.addEventListener('change', e=>{
    const m=curMap(); if(!m) return;
    m.feetPerCell = Math.max(1, Math.min(60, +e.target.value || 5));
    saveMap();
  });
  document.getElementById('mapFogMode')?.addEventListener('change', e=>{
    mapFogMode = e.target.value;
    const m=curMap(); if(m){ m.fogOn = mapFogMode!=='off'; saveMap(); }
    renderMap();
    if(mapFogMode!=='off') toast(mapFogMode==='hide'?'Туман: закрашиваем области':'Туман: открываем области');
  });
  document.getElementById('mapCellPx')?.addEventListener('change', e=>{
    const m=curMap(); if(!m) return;
    m.cellPx = Math.max(12, Math.min(160, +e.target.value || 34.641));
    saveMap(); renderMap();
  });
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', bindMapControls, { once:true });
} else {
  bindMapControls();
}

function bindDraw(cv,wrapper,m,z){
  const dpr=window.devicePixelRatio||1;
  let drawing=false, curStroke=null, curShape=null, startPt=null, ctx=cv.getContext('2d');
  let edit=null;
  let polyPts=null, polyHover=null;
  function toBase(e){
    const r=cv.getBoundingClientRect();
    return [ (e.clientX-r.left) * (m.baseW/r.width), (e.clientY-r.top) * (m.baseH/r.height) ];
  }
  function repaint(){
    const list=(m.draw||[]).slice();
    if(polyPts && polyPts.length){
      const pts=polyPts.concat(polyHover? [polyHover] : []);
      if(pts.length>=2) list.push({ type:'poly', pts:pts, color:'#111', fill:'rgba(255,255,255,.5)', width:2, wall:true });
    }
    if(curShape) list.push(curShape);
    drawStrokes(ctx,cv,{ draw:list },z);
  }
  function closePoly(){
    if(polyPts && polyPts.length>=3){
      m.draw.push({ type:'poly', pts:polyPts.slice(), color:'#111', fill:'rgba(255,255,255,.5)', width:2, wall:true });
      saveMap(); toast('Полигон добавлен');
    }
    polyPts=null; polyHover=null;
    renderMap();
  }
  cv.addEventListener('pointerdown', e=>{
    const tool=mapDrawToolValue();
    if(tool==='none') return;
    e.preventDefault();
    const p=toBase(e);
    if(tool==='select'){
      const hb=Math.max(4, 10/(z||1));
      const cur=(window.__drawSelIndex>=0)?(m.draw||[])[window.__drawSelIndex]:null;
      if(cur){
        const bb=shapeBBox(cur);
        const pl=localPoint(cur,p);
        const rh={x:bb.x+bb.w/2, y:bb.y-18/(z||1)};
        if(Math.hypot(pl[0]-rh.x, pl[1]-rh.y) <= 12/(z||1)){
          edit={mode:'rotate', idx:window.__drawSelIndex, start:p, rot0:+cur.rot||0, orig:JSON.parse(JSON.stringify(cur))};
          cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);
          return;
        }
        const h=shapeHandles(bb).find(hh=>Math.abs(pl[0]-hh[1])<=hb && Math.abs(pl[1]-hh[2])<=hb);
        if(h){
          edit={mode:'resize', handle:h[0], idx:window.__drawSelIndex, start:p, orig:JSON.parse(JSON.stringify(cur))};
          cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);
          return;
        }
      }
      let hit=-1;
      for(let i=(m.draw||[]).length-1;i>=0;i--){ if(hitShape(m.draw[i],p)){ hit=i; break; } }
      setDrawSel(hit);
      if(hit>=0){
        edit={mode:'move', handle:null, idx:hit, start:p, orig:JSON.parse(JSON.stringify(m.draw[hit]))};
        cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);
      } else repaint();
      return;
    }
    if(tool==='poly'){
      if(!polyPts){ polyPts=[]; }
      if(polyPts.length>=3){
        const f=polyPts[0];
        const rr=cv.getBoundingClientRect().width / Math.max(1,m.baseW) * 14;
        if(Math.hypot(p[0]-f[0], p[1]-f[1]) <= rr){ closePoly(); return; }
      }
      polyPts.push(p); polyHover=p; repaint();
      return;
    }
    cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);
    drawing=true;
    startPt=p;
    if(tool==='pen'){ curStroke={ color: markerColor(), width:2, pts:[p] }; }
    else { curShape=shapeFromDrag(tool, p, p, markerColor(), m); }
  });
  cv.addEventListener('pointermove', e=>{
    if(edit){
      e.preventDefault();
      const p=toBase(e);
      const s=(m.draw||[])[edit.idx];
      if(!s){ edit=null; return; }
      if(edit.mode==='rotate'){
        const ob=shapeBBox(edit.orig);
        const cx=ob.x+ob.w/2, cy=ob.y+ob.h/2;
        const a0=Math.atan2(edit.start[1]-cy, edit.start[0]-cx);
        const a1=Math.atan2(p[1]-cy, p[0]-cx);
        let deg=edit.rot0 + (a1-a0)*180/Math.PI;
        if(e.shiftKey) deg=Math.round(deg/15)*15;
        s.rot=((deg%360)+360)%360;
        repaint();
        return;
      }
      const dx=p[0]-edit.start[0], dy=p[1]-edit.start[1];
      if(edit.mode==='move'){
        if(s.pts&&edit.orig.pts) s.pts=edit.orig.pts.map(pt=>[pt[0]+dx,pt[1]+dy]);
        else { s.x=edit.orig.x+dx; s.y=edit.orig.y+dy; }
      } else {
        const o=edit.orig, h=edit.handle, ob=shapeBBox(o);
        const rot0=+o.rot||0;
        let pl=p;
        if(rot0){
          const cx=ob.x+ob.w/2, cy=ob.y+ob.h/2, a=-rot0*Math.PI/180;
          const ddx=p[0]-cx, ddy=p[1]-cy;
          pl=[cx+ddx*Math.cos(a)-ddy*Math.sin(a), cy+ddx*Math.sin(a)+ddy*Math.cos(a)];
        }
        let l=ob.x, t=ob.y, r=ob.x+ob.w, b=ob.y+ob.h;
        if(h.indexOf('w')>=0) l=Math.min(pl[0], r-4);
        if(h.indexOf('e')>=0) r=Math.max(pl[0], l+4);
        if(h.indexOf('n')>=0) t=Math.min(pl[1], b-4);
        if(h.indexOf('s')>=0) b=Math.max(pl[1], t+4);
        if(s.pts&&edit.orig.pts){
          const nb={x:l,y:t,w:r-l,h:b-t};
          s.pts=edit.orig.pts.map(pt=>[nb.x+(pt[0]-ob.x)*(nb.w/ob.w||1), nb.y+(pt[1]-ob.y)*(nb.h/ob.h||1)]);
        } else { s.x=l; s.y=t; s.w=Math.max(2,r-l); s.h=Math.max(2,b-t); }
      }
      repaint();
      return;
    }
    const tool=mapDrawToolValue();
    if(tool==='poly' && polyPts && polyPts.length){
      polyHover=toBase(e); repaint(); return;
    }
    if(!drawing) return;
    e.preventDefault();
    const p=toBase(e);
    if(curStroke){
      curStroke.pts.push(p);
      const [x,y]=p, prev=curStroke.pts[curStroke.pts.length-2]||p;
      ctx.save(); ctx.scale(dpr*(z||1), dpr*(z||1)); ctx.lineCap='round'; ctx.lineJoin='round';
      ctx.strokeStyle=curStroke.color; ctx.lineWidth=curStroke.width;
      ctx.beginPath(); ctx.moveTo(prev[0],prev[1]); ctx.lineTo(x,y); ctx.stroke(); ctx.restore();
      return;
    }
    if(curShape){
      curShape=shapeFromDrag(tool, startPt || [curShape.x,curShape.y], p, curShape.color, m);
      repaint();
    }
  });
  cv.addEventListener('dblclick', e=>{
    if(mapDrawToolValue()==='poly' && polyPts){ e.preventDefault(); closePoly(); }
  });
  const end=()=>{
    if(edit){ edit=null; saveMap(); renderMap(); return; }
    if(!drawing) return;
    drawing=false;
    if(curStroke && curStroke.pts.length>1){ m.draw.push(curStroke); saveMap(); }
    if(curShape){
      const okShape = curShape.type==='cpath'
        ? ((curShape.pts||[]).length>=2 && (+curShape.w||0)>=4)
        : (curShape.w>=4 && curShape.h>=4);
      if(okShape){ m.draw.push(curShape); saveMap(); }
      curShape=null; startPt=null; renderMap();
    }
    curStroke=null;
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', end);
}
function markerColor(){
  return '#111';
}
Object.assign(window, {
  tokenToBlock, syncTokenToBlock, syncBlockToTokens, MAP_CONDS, MAP_COND_COLORS, MAP_COND_ICONS, curToken, updateTokenPanel, percent, mapCellPx, tokenInitials, snapPoint, mapFitScale, clampMapScroll, fitCanvas, polyCentroid, offsetPolygon, wallPaths, setDrawSel, shapeBBox, shapeHandles, pointInPolyPts, localPoint, hitShape, offsetPolyline, distToSegPts, drawStrokes, mapWallsEnabled, mapMonoOn, mapDrawToolValue, shapeFromDrag, bindDraw, markerColor, addFullScreenMap, renderMapTabs, mapAddFromFile, createMapFromDataUrl, safeRemoteImageUrl, mapAddFromClipboard
});

export {};

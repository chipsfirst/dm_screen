/* Геометрия и отрисовка фигур на карте. */
/* Размер клетки карты в пикселях (гекс из hex.svg — 34.641 × 60) */
import { curMap, saveMap, requestRender } from './10-map-state.js';
function mapCellPx(m){
  if(m && m.cellPx) return Math.max(8, +m.cellPx);
  return 34.641;
}
/* Инициалы для токена: до двух букв из имени */
function tokenInitials(label){
  const words = String(label||'').trim().split(/\s+/).filter(Boolean);
  if(!words.length) return '?';
  const instance = String(words.at(-1)).match(/^(\d{1,2})$/);
  if(instance) return instance[1];
  const a = words[0][0]||'';
  const b = words.length>1 ? (words[1][0]||'') : (words[0][1]||'');
  return (a+b).toUpperCase();
}
/* Привязка точки к центру клетки (включается в настройках карты) */
function snapPoint(m, x, y){
  if(!m || !m.snap) return {x:x, y:y};
  const cell = mapCellPx(m);
  const ox = +m.cellOffX || 0, oy = +m.cellOffY || 0;
  if(m.shape==='square'){
    const cx = ox + cell/2 + Math.round((x-ox-cell/2)/cell)*cell;
    const cy = oy + cell/2 + Math.round((y-oy-cell/2)/cell)*cell;
    return {x:Math.max(0,Math.min(m.baseW,cx)), y:Math.max(0,Math.min(m.baseH,cy))};
  }
  // гекс: ближайший центр по осевым координатам
  const w = cell, h = cell*Math.sqrt(3);       // плоский гекс
  const col = Math.round((x-ox) / w);
  const rowOff = (col % 2) ? h/2 : 0;
  const row = Math.round((y-oy-rowOff) / h);
  const cands = [];
  for(let dc=-1; dc<=1; dc++){
    for(let dr=-1; dr<=1; dr++){
      const c = col+dc, r = row+dr;
      const cx = ox + c*w, cy = oy + r*h + ((c%2)? h/2 : 0);
      cands.push({x:cx, y:cy, d:(cx-x)**2 + (cy-y)**2});
    }
  }
  cands.sort((a,b)=>a.d-b.d);
  const p = cands[0];
  return {x:Math.max(0,Math.min(m.baseW,p.x)), y:Math.max(0,Math.min(m.baseH,p.y))};
}
/* Масштаб вписывания карты в видимую область (не крупнее 1:1) */
function mapFitScale(mc, m){
  const cs = (mc && typeof getComputedStyle === 'function') ? getComputedStyle(mc) : null;
  const padX = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 24;
  const padY = cs ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) : 24;
  const availW = Math.max(120, (mc.clientWidth || 0) - padX);
  const availH = Math.max(120, (mc.clientHeight || 0) - padY);
  const s = Math.min(availW / Math.max(1, m.baseW), availH / Math.max(1, m.baseH), 1);
  return Math.max(0.05, Math.round(s * 1000) / 1000);
}
/* Не даём уехать за края карты */
function clampMapScroll(mc){
  if(!mc) return;
  const maxX = Math.max(0, mc.scrollWidth - mc.clientWidth);
  const maxY = Math.max(0, mc.scrollHeight - mc.clientHeight);
  mc.scrollLeft = Math.max(0, Math.min(maxX, mc.scrollLeft || 0));
  mc.scrollTop = Math.max(0, Math.min(maxY, mc.scrollTop || 0));
}
function fitCanvas(wrapper,m,z){
  const cv=wrapper.querySelector('canvas.map-draw'); if(!cv) return;
  const dpr=window.devicePixelRatio||1;
  cv.style.width='100%'; cv.style.height='100%';
  cv.width=Math.round(m.baseW*(z||1)*dpr); cv.height=Math.round(m.baseH*(z||1)*dpr);
}
function polyCentroid(pts){
  let x=0,y=0; pts.forEach(p=>{ x+=p[0]; y+=p[1]; });
  return [x/pts.length, y/pts.length];
}
function offsetPolygon(pts, cx, cy, d){
  return pts.map(p=>{
    const dx=p[0]-cx, dy=p[1]-cy, len=Math.hypot(dx,dy)||1;
    return [p[0]+dx/len*d, p[1]+dy/len*d];
  });
}
function wallPaths(s, d){
  const outer=new Path2D(), inner=new Path2D();
  let bb=null;
  if(s.type==='rect' || s.type==='corridor'){
    outer.rect(s.x-d, s.y-d, s.w+2*d, s.h+2*d);
    inner.rect(s.x+d, s.y+d, Math.max(1,s.w-2*d), Math.max(1,s.h-2*d));
    bb={x:s.x-d, y:s.y-d, w:s.w+2*d, h:s.h+2*d};
  } else if(s.type==='ellipse'){
    const cx=s.x+s.w/2, cy=s.y+s.h/2, rx=Math.max(1,s.w/2), ry=Math.max(1,s.h/2);
    outer.ellipse(cx,cy,rx+d,ry+d,0,0,Math.PI*2);
    inner.ellipse(cx,cy,Math.max(1,rx-d),Math.max(1,ry-d),0,0,Math.PI*2);
    bb={x:cx-rx-d, y:cy-ry-d, w:2*(rx+d), h:2*(ry+d)};
  } else if(s.type==='poly' && s.pts && s.pts.length>=3){
    const c=polyCentroid(s.pts);
    const op=offsetPolygon(s.pts,c[0],c[1],d), ip=offsetPolygon(s.pts,c[0],c[1],-d);
    op.forEach((p,i)=>{ i?outer.lineTo(p[0],p[1]):outer.moveTo(p[0],p[1]); }); outer.closePath();
    ip.forEach((p,i)=>{ i?inner.lineTo(p[0],p[1]):inner.moveTo(p[0],p[1]); }); inner.closePath();
    const xs=op.map(p=>p[0]), ys=op.map(p=>p[1]);
    bb={x:Math.min.apply(null,xs), y:Math.min.apply(null,ys),
        w:Math.max.apply(null,xs)-Math.min.apply(null,xs),
        h:Math.max.apply(null,ys)-Math.min.apply(null,ys)};
  }
  return bb ? {outer:outer, inner:inner, bb:bb} : null;
}
let drawSel = -1;
window.__drawSelIndex = -1;
function setDrawSel(i){
  drawSel = (typeof i==='number' && i>=0) ? i : -1;
  window.__drawSelIndex = drawSel;
  const mm=curMap(); window.__drawSelMap = mm?mm.id:null;
  if(window.updateDrawCtl) window.updateDrawCtl();
}
window.drawSelectIndex = setDrawSel;
window.deleteDrawSel = function(){
  const m=curMap(); if(!m || drawSel<0 || !(m.draw||[])[drawSel]) return;
  m.draw.splice(drawSel,1);
  setDrawSel(-1);
  saveMap(); requestRender();
  if(typeof toast==='function') toast('Фигура удалена');
};
function shapeBBox(s){
  if(!s) return {x:0,y:0,w:0,h:0};
  if(s.pts && s.pts.length){
    let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
    s.pts.forEach(p=>{ x1=Math.min(x1,p[0]); y1=Math.min(y1,p[1]); x2=Math.max(x2,p[0]); y2=Math.max(y2,p[1]); });
    const pad = s.type==='cpath' ? Math.max(0,(+s.w||0)/2) : 0;
    return {x:x1-pad, y:y1-pad, w:Math.max(1,x2-x1)+pad*2, h:Math.max(1,y2-y1)+pad*2};
  }
  return {x:+s.x||0, y:+s.y||0, w:Math.max(1,+s.w||1), h:Math.max(1,+s.h||1)};
}
function shapeHandles(bb){
  const cx=bb.x+bb.w/2, cy=bb.y+bb.h/2;
  return [['nw',bb.x,bb.y],['n',cx,bb.y],['ne',bb.x+bb.w,bb.y],['e',bb.x+bb.w,cy],
          ['se',bb.x+bb.w,bb.y+bb.h],['s',cx,bb.y+bb.h],['sw',bb.x,bb.y+bb.h],['w',bb.x,cy]];
}
function pointInPolyPts(p, pts){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const xi=pts[i][0], yi=pts[i][1], xj=pts[j][0], yj=pts[j][1];
    if(((yi>p[1])!==(yj>p[1])) && (p[0] < (xj-xi)*(p[1]-yi)/(yj-yi)+xi)) inside=!inside;
  }
  return inside;
}
function localPoint(s,p){
  const rot=+s.rot||0;
  if(!rot) return p;
  const bb=shapeBBox(s);
  const cx=bb.x+bb.w/2, cy=bb.y+bb.h/2, a=-rot*Math.PI/180;
  const dx=p[0]-cx, dy=p[1]-cy;
  return [cx+dx*Math.cos(a)-dy*Math.sin(a), cy+dx*Math.sin(a)+dy*Math.cos(a)];
}
function hitShape(s,p){
  if(!s) return false;
  const q=localPoint(s,p);
  if(s.type==='rect'||s.type==='corridor') return q[0]>=s.x&&q[0]<=s.x+s.w&&q[1]>=s.y&&q[1]<=s.y+s.h;
  if(s.type==='ellipse'){
    const cx=s.x+s.w/2, cy=s.y+s.h/2, rx=Math.max(1,s.w/2), ry=Math.max(1,s.h/2);
    return ((q[0]-cx)/rx)*((q[0]-cx)/rx)+((q[1]-cy)/ry)*((q[1]-cy)/ry)<=1;
  }
  if(s.type==='poly'&&s.pts&&s.pts.length>=3) return pointInPolyPts(q,s.pts);
  if(s.type==='cpath'&&s.pts&&s.pts.length>=2){
    const r=Math.max(4, (+s.w||0)/2);
    for(let i=0;i<s.pts.length-1;i++){ if(distToSegPts(q, s.pts[i], s.pts[i+1])<=r) return true; }
    return false;
  }
  return false;
}
function offsetPolyline(pts, d, sign){
  const res=[];
  for(let i=0;i<pts.length;i++){
    const p=pts[i];
    let dirIn=null, dirOut=null;
    if(i>0){ const a=pts[i-1], b=pts[i]; const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1; dirIn=[dx/L,dy/L]; }
    if(i<pts.length-1){ const a=pts[i], b=pts[i+1]; const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1; dirOut=[dx/L,dy/L]; }
    if(dirIn && dirOut){
      const nIn=[-dirIn[1],dirIn[0]], nOut=[-dirOut[1],dirOut[0]];
      const ax=p[0]+nIn[0]*d*sign, ay=p[1]+nIn[1]*d*sign;
      const bx=p[0]+nOut[0]*d*sign, by=p[1]+nOut[1]*d*sign;
      const den=dirIn[0]*dirOut[1]-dirIn[1]*dirOut[0];
      if(Math.abs(den)<1e-6){ res.push([bx,by]); continue; }
      const tt=((bx-ax)*dirOut[1]-(by-ay)*dirOut[0])/den;
      res.push([ax+dirIn[0]*tt, ay+dirIn[1]*tt]);
    } else {
      const dir=dirOut||dirIn; if(!dir){ res.push([p[0],p[1]]); continue; }
      res.push([p[0]-dir[1]*d*sign, p[1]+dir[0]*d*sign]);
    }
  }
  return res;
}
function distToSegPts(p,a,b){
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const L2=dx*dx+dy*dy;
  let t= L2 ? ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2 : 0;
  t=Math.max(0,Math.min(1,t));
  return Math.hypot(p[0]-(a[0]+dx*t), p[1]-(a[1]+dy*t));
}
function drawStrokes(ctx,cv,m,z){
  if(!ctx) return;
  const dpr=window.devicePixelRatio||1;
  ctx.clearRect(0,0,cv.width,cv.height);
  ctx.save();
  ctx.scale(dpr*(z||1), dpr*(z||1));
  ctx.lineCap='round'; ctx.lineJoin='round';
  (m.draw||[]).forEach(s=>{
    const rot=+s.rot||0;
    if(rot){
      const bb=shapeBBox(s);
      const rcx=bb.x+bb.w/2, rcy=bb.y+bb.h/2;
      ctx.save();
      ctx.translate(rcx,rcy); ctx.rotate(rot*Math.PI/180); ctx.translate(-rcx,-rcy);
    }
    try{
    if(s.type==='cpath'){
      const cpts=s.pts||[], ct=Math.max(4, +s.w||0);
      if(cpts.length>=2 && ct>0){
        const cww=Math.max(6,(+s.width||2)*3);
        ctx.save(); ctx.lineCap='butt'; ctx.lineJoin='miter';
        ctx.strokeStyle=s.fill||'rgba(0,0,0,.06)'; ctx.lineWidth=ct;
        ctx.beginPath(); cpts.forEach((p,i)=>{ i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); }); ctx.stroke();
        [1,-1].forEach(sgn=>{
          const op=offsetPolyline(cpts, ct/2, sgn);
          if(!op || op.length<2) return;
          ctx.beginPath(); op.forEach((p,i)=>{ i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); });
          ctx.strokeStyle='#111'; ctx.lineWidth=cww; ctx.stroke();
          ctx.strokeStyle='#fff'; ctx.lineWidth=Math.max(1, cww-3); ctx.stroke();
        });
        ctx.restore();
      }
      return;
    }
    const col=s.color||'#111';
    const isShape = s.type==='rect' || s.type==='ellipse' || s.type==='corridor' || s.type==='poly';
    if(isShape){
      const fill = s.fill || (s.type==='corridor' ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.5)');
      if(s.wall===false){
        ctx.beginPath();
        if(s.type==='rect' || s.type==='corridor') ctx.rect(s.x,s.y,s.w,s.h);
        else if(s.type==='ellipse') ctx.ellipse(s.x+s.w/2, s.y+s.h/2, Math.max(1,s.w/2), Math.max(1,s.h/2), 0, 0, Math.PI*2);
        else if(s.type==='poly' && s.pts && s.pts.length>=3){ s.pts.forEach((p,i)=>{ i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]); }); ctx.closePath(); }
        else return;
        ctx.fillStyle=fill; ctx.fill();
        if(s.type!=='corridor'){ ctx.strokeStyle=col; ctx.lineWidth=Math.max(1,+s.width||2); ctx.stroke(); }
        return;
      }
      const ww=Math.max(6,(+s.width||2)*3);
      const wp=wallPaths(s, ww/2);
      if(!wp) return;
      const openEnds = s.type==='corridor';
      const horiz = s.w >= s.h;
      ctx.fillStyle=fill;
      if(openEnds) ctx.fillRect(s.x, s.y, s.w, s.h); else ctx.fill(wp.inner);
      ctx.save();
      let hatchBB;
      if(openEnds){
        const band=new Path2D();
        band.rect(s.x, s.y, s.w, s.h);
        band.rect(s.x+ww, s.y+ww, Math.max(1, s.w-2*ww), Math.max(1, s.h-2*ww));
        ctx.clip(band, 'evenodd');
        const strips=new Path2D();
        if(horiz){
          const sx=s.x+ww, sw=Math.max(1, s.w-2*ww);
          strips.rect(sx, s.y, sw, ww); strips.rect(sx, s.y+s.h-ww, sw, ww);
        } else {
          const sy=s.y+ww, sh=Math.max(1, s.h-2*ww);
          strips.rect(s.x, sy, ww, sh); strips.rect(s.x+s.w-ww, sy, ww, sh);
        }
        ctx.clip(strips);
        hatchBB={x:s.x, y:s.y, w:s.w, h:s.h};
      } else {
        const band=new Path2D(); band.addPath(wp.outer); band.addPath(wp.inner);
        ctx.clip(band, 'evenodd');
        hatchBB=wp.bb;
      }
      ctx.fillStyle='#fff'; ctx.fillRect(hatchBB.x, hatchBB.y, hatchBB.w, hatchBB.h);
      ctx.strokeStyle='#111'; ctx.lineWidth=1;
      ctx.beginPath();
      const step=6, x0=hatchBB.x, y0=hatchBB.y, x1=x0+hatchBB.w, y1=y0+hatchBB.h;
      for(let q=x0-y1; q<x1; q+=step){ ctx.moveTo(q,y0); ctx.lineTo(q+(y1-y0), y1); }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle='#111'; ctx.lineWidth=1.5;
      if(openEnds){
        ctx.beginPath();
        if(horiz){
          const a=s.y, b=s.y+ww, c=s.y+s.h-ww, d=s.y+s.h;
          const x1=s.x+ww, x2=Math.max(x1, s.x+s.w-ww);
          ctx.moveTo(x1,a); ctx.lineTo(x2,a);
          ctx.moveTo(x1,b); ctx.lineTo(x2,b);
          ctx.moveTo(x1,c); ctx.lineTo(x2,c);
          ctx.moveTo(x1,d); ctx.lineTo(x2,d);
        } else {
          const a=s.x, b=s.x+ww, c=s.x+s.w-ww, d=s.x+s.w;
          const y1=s.y+ww, y2=Math.max(y1, s.y+s.h-ww);
          ctx.moveTo(a,y1); ctx.lineTo(a,y2);
          ctx.moveTo(b,y1); ctx.lineTo(b,y2);
          ctx.moveTo(c,y1); ctx.lineTo(c,y2);
          ctx.moveTo(d,y1); ctx.lineTo(d,y2);
        }
        ctx.stroke();
      } else {
        ctx.stroke(wp.outer); ctx.stroke(wp.inner);
      }
      return;
    }
    if(!s.pts || s.pts.length<2) return;
    ctx.strokeStyle=col; ctx.lineWidth=Math.max(0.5,+s.width||2);
    ctx.beginPath();
    s.pts.forEach((p,i)=>{ i? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]); });
    ctx.stroke();
    } finally { if(rot) ctx.restore(); }
  });
  if(drawSel>=0 && window.__drawSelMap===m.id && (m.draw||[])[drawSel]){
    const sel=m.draw[drawSel];
    const bb=shapeBBox(sel), zz=z||1, hs=7/zz;
    const rot=+sel.rot||0;
    const rcx=bb.x+bb.w/2, rcy=bb.y+bb.h/2;
    ctx.save();
    if(rot){ ctx.translate(rcx,rcy); ctx.rotate(rot*Math.PI/180); ctx.translate(-rcx,-rcy); }
    ctx.strokeStyle='#2a6fdb'; ctx.lineWidth=1.5/zz; ctx.setLineDash([6/zz,4/zz]);
    ctx.strokeRect(bb.x,bb.y,bb.w,bb.h);
    ctx.setLineDash([]);
    ctx.fillStyle='#fff';
    shapeHandles(bb).forEach(hh=>{ ctx.beginPath(); ctx.rect(hh[1]-hs/2, hh[2]-hs/2, hs, hs); ctx.fill(); ctx.stroke(); });
    const rhy=bb.y-18/zz;
    ctx.beginPath(); ctx.moveTo(rcx,bb.y); ctx.lineTo(rcx,rhy); ctx.stroke();
    ctx.beginPath(); ctx.arc(rcx,rhy,5/zz,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
function mapWallsEnabled(){ return true; }
function mapMonoOn(){
  const el=document.getElementById('mapMono');
  return el ? !!el.checked : false;
}
function mapDrawToolValue(){
  const el=document.getElementById('mapDrawTool');
  return el ? el.value : 'none';
}
function shapeFromDrag(tool, a, b, color, m){
  let x1=a[0], y1=a[1], x2=b[0], y2=b[1];
  if(mapSnap && m){
    const p1=snapPoint(m,x1,y1), p2=snapPoint(m,x2,y2);
    x1=p1.x; y1=p1.y; x2=p2.x; y2=p2.y;
  }
  const sx=Math.min(x1,x2), sy=Math.min(y1,y2), sw=Math.abs(x2-x1), sh=Math.abs(y2-y1);
  if(tool==='corridor'){
    const ct=Math.max(4, Math.min(sw,sh));
    const pts = sw>=sh ? [[sx, sy+sh/2],[sx+sw, sy+sh/2]] : [[sx+sw/2, sy],[sx+sw/2, sy+sh]];
    return { type:'cpath', pts:pts, w:ct, color:'#111', fill:'rgba(0,0,0,.06)', width:2 };
  }
  return { type: tool==='room' ? 'rect' : 'ellipse',
    x: sx, y: sy, w: sw, h: sh,
    color:'#111', fill:'rgba(255,255,255,.5)', width: 2, wall: true };
}

export { mapCellPx, tokenInitials, snapPoint, mapFitScale, clampMapScroll, fitCanvas, polyCentroid, offsetPolygon, wallPaths, drawSel, setDrawSel, shapeBBox, shapeHandles, pointInPolyPts, localPoint, hitShape, offsetPolyline, distToSegPts, drawStrokes, mapWallsEnabled, mapMonoOn, mapDrawToolValue, shapeFromDrag };

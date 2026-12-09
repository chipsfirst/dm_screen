(function bindMapControls(){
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
})();

/* ХП/КД: держим токен и карточку персонажа/монстра синхронными */
function tokenToBlock(k){
  if(!k || !k.blockId) return null;
  const b=findBlock(k.blockId);
  return b || null;
}
function syncTokenToBlock(k){
  const b=tokenToBlock(k);
  if(!b) return;
  const max=Math.max(0, Math.round(+k.hpMax||0));
  if(max){ b.props = b.props || {}; b.props['ХП'] = String(max); }
  if(k.ac!==null && k.ac!==undefined && String(k.ac).trim()!==''){
    b.props = b.props || {};
    b.props[b.type==='mob' ? 'КД' : 'Броня КК'] = String(k.ac);
  }
  if(k.hp!==null && k.hp!==undefined && max){
    b.dmg = Math.max(0, max - Math.max(0, Math.round(+k.hp||0)));
  }
  save();
  if(currentTab==='battle' && typeof renderBattle==='function'){ try{ renderBattle(); }catch(e){} }
}
function syncBlockToTokens(b){
  if(!b) return 0;
  const max=hpMaxOf(b);
  if(!max) return 0;
  const cur=hpCurOf(b);
  let n=0;
  (maps||[]).forEach(m=>{
    (m.markers||[]).forEach(k=>{
      if(k.blockId===b.id && (k.kind==='pc'||k.kind==='mob')){
        k.hp=cur; k.hpMax=max; n++;
      }
    });
  });
  return n;
}

const MAP_CONDS = ['Сбит с ног','Отравлен','Испуган','Оглушён','Ослеплён','Схвачен','Недееспособен','Замедлен'];
const MAP_COND_COLORS = { 'Сбит с ног':'#c98a4b','Отравлен':'#6aa84f','Испуган':'#8e7cc3','Оглушён':'#e6b93c','Ослеплён':'#8a8a8a','Схвачен':'#c0564f','Недееспособен':'#a63b32','Замедлен':'#4a90d9' };
const MAP_COND_ICONS = { 'Сбит с ног':'cond-prone','Отравлен':'cond-poisoned','Испуган':'cond-frightened','Оглушён':'cond-stunned','Ослеплён':'cond-blinded','Схвачен':'cond-grappled','Недееспособен':'cond-incapacitated','Замедлен':'cond-slowed' };

/* Панель выбранного токена (персонаж/монстр на карте) */
function curToken(){
  const m=curMap();
  return (m && selectedMarkerId) ? (m.markers||[]).find(x=>x.id===selectedMarkerId) : null;
}
function updateTokenPanel(){
  const pnl=document.getElementById('tokenPanel'); if(!pnl) return;
  const k=curToken();
  const show = !!(k && (k.kind==='pc'||k.kind==='mob'));
  pnl.hidden = !show;
  if(!show) return;
  const t=document.getElementById('tokenPanelTitle'); if(t) t.textContent = k.kind==='mob'?'Монстр':'Персонаж';
  const nm=document.getElementById('tokenName'); if(nm) nm.value=k.label||'';
  const sz=document.getElementById('tokenSize'); if(sz) sz.value=String(k.size||1);
  const rt=document.getElementById('tokenRot'); if(rt) rt.checked = k.rot===45;
  const cl=document.getElementById('tokenColor'); if(cl) cl.value = /^#[0-9a-f]{6}$/i.test(k.color||'')? k.color : '#7fb3e6';
  const hp=document.getElementById('tokenHp'); if(hp) hp.value = (k.hp===null||k.hp===undefined)?'':k.hp;
  const hm=document.getElementById('tokenHpMax'); if(hm) hm.value = (k.hpMax===null||k.hpMax===undefined)?'':k.hpMax;
  const ac=document.getElementById('tokenAc'); if(ac) ac.value = k.ac||'';
  const cb=document.getElementById('tokenConds');
  if(cb){
    cb.innerHTML = MAP_CONDS.map(c=>`<label class="tok-cond"><input type="checkbox" data-tcond="${escapeHtml(c)}" ${Array.isArray(k.conds)&&k.conds.includes(c)?'checked':''}> <span>${escapeHtml(c)}</span></label>`).join('');
  }
  const hd=document.getElementById('tokenHidden'); if(hd) hd.checked=!!k.hidden;
  const tb=document.getElementById('tokenToBattle'); if(tb) tb.disabled=!k.blockId;
}
(function bindTokenPanel(){
  const pnl=document.getElementById('tokenPanel'); if(!pnl) return;
  const upd = ()=>{ saveMap(); renderMap(); };
  document.getElementById('tokenName')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.label=(e.target.value.trim()||'Токен').slice(0,40);
    const el=document.querySelector('.map-token.selected .tok-name'); if(el) el.textContent=k.label;
    const ini=document.querySelector('.map-token.selected .tok-init'); if(ini) ini.textContent=tokenInitials(k.label);
    saveMap();
  });
  document.getElementById('tokenSize')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return; k.size=(+e.target.value===2?2:1); upd();
  });
  document.getElementById('tokenRot')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return; k.rot=e.target.checked?45:0; upd();
  });
  document.getElementById('tokenColor')?.addEventListener('input', e=>{
    const k=curToken(); if(!k) return; k.color=e.target.value;
    const el=document.querySelector('.map-token.selected'); if(el) el.style.background=k.color;
    saveMap();
  });
  document.getElementById('tokenHp')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.hp = Math.max(0, Math.round(+e.target.value||0));
    syncTokenToBlock(k); saveMap(); renderMap();
  });
  document.getElementById('tokenHpMax')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.hpMax = Math.max(0, Math.round(+e.target.value||0));
    if(k.hp===null || Number(k.hp)>Number(k.hpMax)) k.hp = k.hpMax;
    syncTokenToBlock(k); saveMap(); renderMap();
  });
  document.getElementById('tokenAc')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.ac = String(Math.max(0, Math.min(40, +e.target.value||0)));
    syncTokenToBlock(k); saveMap(); renderMap();
  });
  document.getElementById('tokenDelete')?.addEventListener('click', ()=>{
    const m=curMap(); const k=curToken(); if(!m||!k) return;
    m.markers=m.markers.filter(x=>x.id!==k.id);
    selectedMarkerId=null; saveMap(); renderMap();
    toast('Токен удалён');
  });
  document.getElementById('tokenClose')?.addEventListener('click', ()=>{
    selectedMarkerId=null; renderMap();
  });
})();

function percent(v,total){ return (total>0? (v/total*100) : 0).toFixed(2); }

/* Размер клетки карты в пикселях (гекс из hex.svg — 34.641 × 60) */
function mapCellPx(m){
  if(m && m.cellPx) return Math.max(8, +m.cellPx);
  return 34.641;
}
/* Инициалы для токена: до двух букв из имени */
function tokenInitials(label){
  const words = String(label||'').trim().split(/\s+/).filter(Boolean);
  if(!words.length) return '?';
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
  const pad = 24;                                  // отступы сцены (padding .map-canvas)
  const availW = Math.max(120, (mc.clientWidth || 0) - pad);
  const availH = Math.max(120, (mc.clientHeight || 0) - pad);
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
  saveMap(); renderMap();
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
/* Создать квадратную карту на весь экран */
function addFullScreenMap(){
  const m=normMap(defaultScreenMap('Карта '+(maps.length+1)));
  m.auto=true; m.shape='square';
  maps.push(m); activeMapId=m.id; saveMap(); renderMap();
  toast('Квадратная карта на весь экран добавлена');
}

/* Быстрое переключение карт: Alt+1…9, а также «[» и «]» */
document.addEventListener('keydown', e=>{
  if(currentTab!=='map') return;
  const tag=(e.target && e.target.tagName || '').toLowerCase();
  if(tag==='input'||tag==='textarea'||tag==='select'||(e.target && e.target.isContentEditable)) return;
  if(e.altKey && e.ctrlKey){
    const d = digitFromEvent(e);
    if(d >= 1 && d <= 9 && maps[d-1]){
      e.preventDefault(); activeMapId=maps[d-1].id; saveMap(); renderMap();
    }
    return;
  }
  if(!e.altKey && !e.metaKey && !e.ctrlKey){
    const code = e.code || '';
    const isNext = code==='BracketRight' || e.key===']' || e.key==='ъ';
    const isPrev = code==='BracketLeft'  || e.key==='[' || e.key==='х';
    if(isNext || isPrev){
      if(!maps.length) return;
      const i=Math.max(0, maps.findIndex(m=>m.id===activeMapId));
      const j=isNext ? (i+1)%maps.length : (i-1+maps.length)%maps.length;
      e.preventDefault(); activeMapId=maps[j].id; saveMap(); renderMap();
    }
  }
});

function renderMapTabs(){
  const box=document.getElementById('mapTabs'); if(!box) return;
  const thumb = m => {
    const src=(m.bgKey && mediaCache[m.bgKey]) || m.bg;
    return src ? `<img class="mt-thumb" src="${escapeHtml(src)}" alt="">` : '<span class="mt-thumb mt-thumb-empty"></span>';
  };
  box.innerHTML = maps.map(m=>`<span class="map-tab ${m.id===activeMapId?'active':''}" data-mid="${m.id}" title="${escapeHtml(m.name)}">
    ${thumb(m)}
    <span class="mt-row"><span class="mt-name">${escapeHtml(m.name)}</span>
      <button class="mt-del" data-md="${m.id}" title="Удалить карту" aria-label="Удалить карту">✕</button></span>
  </span>`).join('') + `<button class="map-tab add" id="mapAddTab" title="Добавить карту">＋</button>`;
  box.querySelectorAll('[data-mid]').forEach(el=> el.addEventListener('click', e=>{
    if(e.target.closest('.mt-del')) return;
    activeMapId=el.dataset.mid; saveMap(); renderMap();
  }));
  box.querySelectorAll('[data-md]').forEach(btn=> btn.addEventListener('click', async e=>{
    e.stopPropagation();
    const id=btn.dataset.md; if(maps.length<=1){ toast('Карта одна — удалять не будем'); return; }
    if(!(await uiConfirm('Удалить эту карту?'))) return;
    const m=maps.find(x=>x.id===id);
    if(m&&m.bgKey){ idbDel(m.bgKey); delete mediaCache[m.bgKey]; }
    maps=maps.filter(x=>x.id!==id);
    if(activeMapId===id) activeMapId=maps[0].id;
    saveMap(); renderMap();
  }));
  const addTab=document.getElementById('mapAddTab');
  if(addTab) addTab.addEventListener('click', ()=> openMapAddMenu(addTab));
  const fullBtn=document.getElementById('mapFull');
  if(fullBtn && !fullBtn.dataset.bound){ fullBtn.dataset.bound='1'; fullBtn.addEventListener('click', addFullScreenMap); }
  const urlBtn=document.getElementById('mapFromUrl');
  if(urlBtn && !urlBtn.dataset.bound){ urlBtn.dataset.bound='1'; urlBtn.addEventListener('click', mapAddFromUrl); }
  if(!window.__mapPasteBound){
    window.__mapPasteBound = true;
    document.addEventListener('paste', e=>{
      if(currentTab!=='map') return;
      mapAddFromClipboard(e);
    });
  }
}
function mapAddFromFile(file){
  if(!file) return;
  if(!MAP_ALLOWED.includes(file.type) && !/^image\//.test(file.type)){ toast('Нужен файл изображения (PNG/JPG/WebP)'); return; }
  if(file.size > MAP_MAX_BYTES){ toast('Карта слишком большая: до 8 МБ'); return; }
  const reader=new FileReader();
  reader.onload=()=> createMapFromDataUrl(reader.result, file.name);
  reader.readAsDataURL(file);
}
/* Создаёт карту из dataURL (файл, URL или буфер обмена) */
function createMapFromDataUrl(data, name){
  if(!data) return;
  const key='mapbg_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  mediaCache[key]=data; idbPut(key,data);
  const m={ id:'m'+Math.random().toString(36).slice(2,8),
    name: String(name||'Карта '+(maps.length+1)).replace(/\.[a-z0-9]+$/i,'').slice(0,40) || ('Карта '+(maps.length+1)),
    bgKey:key, bg:null, baseW:800, baseH:600, zoom:1, scrollX:0, scrollY:0, markers:[], draw:[] };
  const im=new Image();
  im.onload=()=>{ m.baseW=im.naturalWidth||800; m.baseH=im.naturalHeight||600; saveMap(); renderMap(); };
  im.src=data;
  maps.push(m); activeMapId=m.id;
  saveMap(); renderMap();
  toast('Карта «'+m.name+'» добавлена');
}
/* Карта по ссылке: только внешний http(s), без локальной сети */
function safeRemoteImageUrl(raw){
  try{
    const u = new URL(String(raw || '').trim());
    if(!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.toLowerCase();
    if(host === 'localhost' || host.endsWith('.local') || host === '::1' || host === '[::1]') return null;
    if(/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return null;
    if(/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return null;
    return u.href;
  }catch(e){ return null; }
}
async function mapAddFromUrl(){
  const raw = await uiPrompt('Ссылка на изображение карты (https://…):','');
  if(!raw) return;
  const url = safeRemoteImageUrl(raw);
  if(!url){ toast('Нужна внешняя http(s)-ссылка, не локальный адрес'); return; }
  try{
    toast('Загружаю карту…');
    const res = await fetch(url, { mode:'cors' });
    if(!res.ok) throw new Error('HTTP '+res.status);
    const blob = await res.blob();
    if(!/^image\//.test(blob.type)) throw new Error('это не изображение');
    if(blob.size > MAP_MAX_BYTES) throw new Error('файл больше 8 МБ');
    const fr = new FileReader();
    fr.onload = ()=> createMapFromDataUrl(fr.result, url.split('/').pop() || 'Карта по ссылке');
    fr.readAsDataURL(blob);
  }catch(err){
    toast('Не удалось загрузить: '+(err && err.message ? err.message : 'ошибка сети'));
  }
}
/* Карта из буфера обмена (Ctrl+V на вкладке «Карта») */
function mapAddFromClipboard(e){
  const items = e.clipboardData && e.clipboardData.items; if(!items) return false;
  for(const it of items){
    if(it.type && it.type.indexOf('image')===0){
      const f = it.getAsFile(); if(f){ e.preventDefault(); mapAddFromFile(f); return true; }
    }
  }
  return false;
}


/* Зоны и туман карты. */
import { curMap, saveMap, requestRender } from './10-map-state.js';
import { mapCellPx, mapFitScale } from './10-map-draw.js';
const ZONE_COLORS = { circle:'#c0564f', cone:'#e68a4a', line:'#7fb3e6', cube:'#86c48f', difficult:'#c9a227', cover:'#6ac4c9' };
function zoneTitle(type){
  return type==='circle' ? 'Круг' : type==='cone' ? 'Конус' : type==='line' ? 'Линия' : type==='cube' ? 'Куб'
    : type==='difficult' ? 'Трудная местность' : type==='cover' ? 'Укрытие' : 'Зона';
}
function zoneLabelText(z, feet){
  if(z.type==='difficult') return 'трудная местность · ' + feet + ' фт';
  if(z.type==='cover') return 'укрытие · ' + feet + ' фт';
  return feet + ' фт';
}
function zoneRadiusPx(m, feetArg){
  const feet = Math.max(5, Math.min(240, +(feetArg || zoneFeet || 20)));
  return Math.max(10, (feet / Math.max(1, m.feetPerCell||5)) * mapCellPx(m));
}
function placeZoneAt(m, x, y, feetArg){
  const type = mapZoneType;
  if(type==='none') return;
  m.zones = m.zones || [];
  const feet = Math.max(5, Math.min(240, Math.round((+(feetArg || zoneFeet || 20)) / 5) * 5 || 20));
  m.zones.push({ id:'z'+Math.random().toString(36).slice(2,7), type, x, y, feet: feet,
    r: zoneRadiusPx(m, feet), rot: 0, color: ZONE_COLORS[type] || '#c0564f' });
  saveMap(); requestRender();
  toast('Зона «'+zoneTitle(type)+'» '+feet+' фт добавлена — тащите, чтобы переместить, Shift+тащите — повернуть, двойной клик удаляет');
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
  if(z.type==='cube' || z.type==='difficult' || z.type==='cover'){
    const d=z.r, x=z.x-d/2, y=z.y-d/2;
    const r=document.createElementNS(ns,'rect');
    r.setAttribute('x',String(x)); r.setAttribute('y',String(y)); r.setAttribute('width',String(d)); r.setAttribute('height',String(d));
    if(z.type==='difficult'){
      r.setAttribute('fill','rgba(201,162,39,.28)'); r.setAttribute('stroke','#c9a227');
      r.setAttribute('stroke-dasharray','7 4');
    } else if(z.type==='cover'){
      r.setAttribute('fill','rgba(106,196,201,.25)'); r.setAttribute('stroke','#6ac4c9');
      r.setAttribute('stroke-dasharray','7 4');
    } else {
      r.setAttribute('fill',fill); r.setAttribute('stroke',stroke);
    }
    r.setAttribute('stroke-width',String(sw));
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
  const mc = document.getElementById('mapCanvas');
  const z0 = (mapFitScale(mc, m) * (m.userZoom||1)) || 1;
  list.forEach(z=>{
    const el=zoneShapeEl(ns, z);
    el.classList.add('zone');
    el.dataset.zid=z.id;
    const title = document.createElementNS(ns,'title');
    const feet = Math.max(5, Math.round(+z.feet || 20));
    title.textContent = zoneTitle(z.type) + ' · ' + feet + ' фт — тащите, чтобы переместить; Shift+тащите — повернуть; двойной клик — удалить';
    el.appendChild(title);
    const g=document.createElementNS(ns,'g');
    g.setAttribute('transform', 'rotate('+((+z.rot||0))+' '+z.x+' '+z.y+')');
    g.appendChild(el);
    if((+z.feet || 0) > 0){
      const tx = document.createElementNS(ns,'text');
      tx.classList.add('zone-lbl');
      let lx = z.x, ly = z.y + 4;
      if(z.type==='line'){ lx = z.x + z.r*0.5; ly = z.y - Math.max(10, z.r*0.08); }
      else if(z.type==='cone'){ lx = z.x + z.r*0.45; ly = z.y - Math.max(8, z.r*0.06); }
      tx.setAttribute('x', String(lx)); tx.setAttribute('y', String(ly));
      tx.setAttribute('text-anchor','middle');
      tx.setAttribute('pointer-events','none');
      tx.textContent = zoneLabelText(z, feet);
      g.appendChild(tx);
    }
    el.addEventListener('mousedown', e=>{
      if(typeof mapRulerOn !== 'undefined' && mapRulerOn) return; // линейка кликает сквозь зону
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
          g.setAttribute('transform', 'rotate('+z.rot+' '+z.x+' '+z.y+')');
        }, ()=>{ saveMap(); requestRender(); });
        return;
      }
      const sx=e.clientX, sy=e.clientY, ox=z.x, oy=z.y;
      pointerDrag(e, ev=>{
        z.x=ox+(ev.clientX-sx)/z0; z.y=oy+(ev.clientY-sy)/z0;
        g.setAttribute('transform', 'translate('+(z.x-ox)+','+(z.y-oy)+') rotate('+((+z.rot||0))+' '+ox+' '+oy+')');
      }, ()=>{ saveMap(); requestRender(); });
    });
    el.addEventListener('dblclick', e=>{
      e.preventDefault(); e.stopPropagation();
      m.zones=m.zones.filter(x=>x.id!==z.id); saveMap(); requestRender();
    });
    svg.appendChild(g);
  });
  wrapper.appendChild(svg);
}

/* Точка внутри трудной местности (для расчёта стоимости движения) */
function zonePointAt(m, x, y){
  const list = (m && m.zones) || [];
  for(const z of list){
    if(z.type !== 'difficult') continue;
    const a = -((+z.rot || 0) * Math.PI / 180);
    const dx = x - z.x, dy = y - z.y;
    const ux = dx*Math.cos(a) - dy*Math.sin(a);
    const uy = dx*Math.sin(a) + dy*Math.cos(a);
    if(Math.abs(ux) <= z.r/2 && Math.abs(uy) <= z.r/2) return z;
  }
  return null;
}

/* Рисование зоны протяжкой: зажали кнопку, потянули — размер по расстоянию */
(function bindZoneDrag(){
  const mc = document.getElementById('mapCanvas');
  if(!mc || mc.dataset.zoneDragBound) return;
  mc.dataset.zoneDragBound = '1';
  let drag = null;
  const toBase = ev => {
    const m = curMap(); if(!m) return null;
    const w = mc.querySelector('.map-zoom'); if(!w) return null;
    const r = w.getBoundingClientRect();
    const z = (mapFitScale(mc, m) * (m.userZoom||1)) || 1;
    return { x:(ev.clientX - r.left) / z, y:(ev.clientY - r.top) / z, z, wrapper:w };
  };
  function drawPreview(d, feet, m){
    if(!d.svg || !d.svg.isConnected){
      d.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      d.svg.setAttribute('class', 'map-zones map-zones-preview');
      d.svg.setAttribute('viewBox', '0 0 ' + m.baseW + ' ' + m.baseH);
      d.svg.setAttribute('preserveAspectRatio', 'none');
      d.wrapper.appendChild(d.svg);
    }
    d.svg.innerHTML = '';
    const z = { type:mapZoneType, x:d.x0, y:d.y0, r:zoneRadiusPx(m, feet), color:ZONE_COLORS[mapZoneType] || '#c0564f' };
    const shape = zoneShapeEl('http://www.w3.org/2000/svg', z);
    shape.classList.add('zone-preview');
    d.svg.appendChild(shape);
    const tx = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    tx.classList.add('zone-lbl');
    tx.setAttribute('x', String(d.x0));
    tx.setAttribute('y', String(d.y0 - zoneRadiusPx(m, feet) - 6));
    tx.setAttribute('text-anchor', 'middle');
    tx.textContent = Math.round(feet) + ' фт';
    d.svg.appendChild(tx);
  }
  mc.addEventListener('pointerdown', e=>{
    if(mapZoneType === 'none' || mapLocked) return;
    if(e.button !== undefined && e.button !== 0) return;
    if(e.target.closest('.zone')) return;
    const b = toBase(e); if(!b) return;
    const m = curMap(); if(!m) return;
    e.preventDefault(); e.stopPropagation();
    drag = { x0:b.x, y0:b.y, wrapper:b.wrapper, m, moved:false, feet:Math.max(5, +(zoneFeet || 20)) };
    try{ if(mc.setPointerCapture) mc.setPointerCapture(e.pointerId); }catch(err){}
    drawPreview(drag, drag.feet, m);
  }, true);
  mc.addEventListener('pointermove', e=>{
    if(!drag) return;
    const b = toBase(e); if(!b) return;
    e.preventDefault();
    const cell = Math.max(1, mapCellPx(drag.m));
    const fpc = Math.max(1, drag.m.feetPerCell || 5);
    const distPx = Math.hypot(b.x - drag.x0, b.y - drag.y0);
    if(distPx > 4) drag.moved = true;
    const feet = Math.max(5, Math.min(240, Math.round(distPx / cell * fpc / 5) * 5 || 5));
    drag.feet = feet;
    drawPreview(drag, feet, drag.m);
  });
  const finish = e => {
    if(!drag) return;
    const d = drag; drag = null;
    try{ if(e && mc.releasePointerCapture) mc.releasePointerCapture(e.pointerId); }catch(err){}
    if(d.svg) d.svg.remove();
    if(d.moved && d.feet){
      const m = curMap();
      if(m) placeZoneAt(m, d.x0, d.y0, d.feet);
      zoneFeet = d.feet;
      mapZoneType = 'none';
      const zt = document.getElementById('mapZoneType'); if(zt) zt.value = 'none';
      window.__zoneDragEnd = Date.now();
    }
  };
  mc.addEventListener('pointerup', finish);
  mc.addEventListener('pointercancel', finish);
})();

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
    requestRender();
  };
  fog.addEventListener('pointerup', end);
  fog.addEventListener('pointercancel', end);
  fog.addEventListener('pointerleave', end);
}

/* Переключатели карты: форма клетки, привязка, размер клетки */

export { zoneRadiusPx, placeZoneAt, addZoneAtCenter, openZoneDialog, bindZoneDialog, zoneShapeEl, drawZones, zonePointAt, fitFog, drawFog, bindFog };

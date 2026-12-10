/* Зоны и туман карты. */
import { curMap, saveMap, requestRender } from './10-map-state.js';
import { mapCellPx, mapFitScale } from './10-map-draw.js';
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
  saveMap(); requestRender();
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
        }, ()=>{ saveMap(); requestRender(); });
        return;
      }
      const sx=e.clientX, sy=e.clientY, ox=z.x, oy=z.y;
      pointerDrag(e, ev=>{
        z.x=ox+(ev.clientX-sx)/z0; z.y=oy+(ev.clientY-sy)/z0;
        el.setAttribute('transform', 'translate('+(z.x-ox)+','+(z.y-oy)+') rotate('+((+z.rot||0))+' '+ox+' '+oy+')');
      }, ()=>{ saveMap(); requestRender(); });
    });
    el.addEventListener('dblclick', e=>{
      e.preventDefault(); e.stopPropagation();
      m.zones=m.zones.filter(x=>x.id!==z.id); saveMap(); requestRender();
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
    requestRender();
  };
  fog.addEventListener('pointerup', end);
  fog.addEventListener('pointercancel', end);
  fog.addEventListener('pointerleave', end);
}

/* Переключатели карты: форма клетки, привязка, размер клетки */

export { zoneRadiusPx, placeZoneAt, addZoneAtCenter, openZoneDialog, bindZoneDialog, zoneShapeEl, drawZones, fitFog, drawFog, bindFog };

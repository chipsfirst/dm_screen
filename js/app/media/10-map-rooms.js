/* Библиотека комнат и пресеты подземелий. */
/* ── Библиотека комнат и пресеты подземелий ── */
import { curMap, saveMap, requestRender } from './10-map-state.js';
import { mapCellPx } from './10-map-draw.js';
const MAP_ROOM_LIB=[
  { id:'room4',  name:'Комната 4×4',   w:4, h:4, k:'room' },
  { id:'room6',  name:'Комната 6×4',   w:6, h:4, k:'room' },
  { id:'hall86', name:'Зал 8×6',       w:8, h:6, k:'room' },
  { id:'hallC',  name:'Круглый зал 6', w:6, h:6, k:'hall' },
  { id:'corrH',  name:'Коридор 6×1',   w:6, h:1, k:'corr' },
  { id:'corrV',  name:'Коридор 1×6',   w:1, h:6, k:'corr' },
  { id:'room3',  name:'Комната 3×3',   w:3, h:3, k:'room' }
];
const MAP_DUNGEON_LIB=[
  { id:'triple', name:'Три комнаты', items:[
    { k:'room', x:0, y:0, w:5, h:4 },
    { k:'corr', x:5, y:1.5, w:2, h:1 },
    { k:'room', x:7, y:0, w:5, h:4 },
    { k:'corr', x:9, y:4, w:1, h:3 },
    { k:'room', x:7, y:7, w:5, h:4 }
  ]},
  { id:'cross', name:'Крест', items:[
    { k:'hall', x:4, y:4, w:6, h:6 },
    { k:'corr', x:6.5, y:0, w:1, h:4 },
    { k:'corr', x:6.5, y:10, w:1, h:4 },
    { k:'corr', x:0, y:6.5, w:4, h:1 },
    { k:'corr', x:10, y:6.5, w:4, h:1 },
    { k:'room', x:5, y:-3, w:4, h:3 },
    { k:'room', x:5, y:14, w:4, h:3 },
    { k:'room', x:-4, y:5.5, w:4, h:3 },
    { k:'room', x:14, y:5.5, w:4, h:3 }
  ]},
  { id:'chain', name:'Анфилада', items:[
    { k:'room', x:0, y:0, w:4, h:4 },
    { k:'corr', x:4, y:1.5, w:3, h:1 },
    { k:'room', x:7, y:0, w:4, h:4 },
    { k:'corr', x:8.5, y:4, w:1, h:3 },
    { k:'hall', x:6, y:7, w:6, h:6 },
    { k:'corr', x:11, y:9.5, w:3, h:1 },
    { k:'room', x:14, y:8, w:4, h:4 }
  ]}
];
function presetItems(p){
  return p.items ? p.items : [{ k:p.k, x:0, y:0, w:p.w, h:p.h }];
}
function presetBBox(items){
  let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
  items.forEach(it=>{
    x1=Math.min(x1,it.x); y1=Math.min(y1,it.y);
    x2=Math.max(x2,it.x+it.w); y2=Math.max(y2,it.y+it.h);
  });
  return { x:x1, y:y1, w:Math.max(1,x2-x1), h:Math.max(1,y2-y1) };
}
function presetColor(kind){ return '#111'; }
function presetPreview(p){
  const items=presetItems(p), bb=presetBBox(items);
  const pad=0.6, vw=bb.w+pad*2, vh=bb.h+pad*2;
  let shapes='';
  items.forEach(it=>{
    const col=presetColor(it.k);
    const X=it.x-bb.x+pad, Y=it.y-bb.y+pad;
    if(it.k==='hall'){
      shapes+='<ellipse cx="'+(X+it.w/2)+'" cy="'+(Y+it.h/2)+'" rx="'+((it.w)/2)+'" ry="'+((it.h)/2)+'" fill="#ffffff" stroke="'+col+'" stroke-width="0.09"/>';
    } else if(it.k==='corr'){
      shapes+='<rect x="'+X+'" y="'+Y+'" width="'+it.w+'" height="'+it.h+'" fill="#f2f2f2" stroke="'+col+'" stroke-width="0.09"/>';
    } else {
      shapes+='<rect x="'+X+'" y="'+Y+'" width="'+it.w+'" height="'+it.h+'" rx="0.25" fill="#ffffff" stroke="'+col+'" stroke-width="0.09"/>';
    }
  });
  return '<svg class="rc-art" viewBox="0 0 '+vw+' '+vh+'" preserveAspectRatio="xMidYMid meet" aria-hidden="true">'+shapes+'</svg>';
}
function renderRoomLib(tab){
  const grid=document.getElementById('roomLibGrid'); if(!grid) return;
  const list=tab==='dungeons' ? MAP_DUNGEON_LIB : MAP_ROOM_LIB;
  grid.innerHTML=list.map(p=>{
    const bb=presetBBox(presetItems(p));
    return '<button type="button" class="room-card" data-preset="'+p.id+'">'+
      presetPreview(p)+
      '<span class="rc-top"><span class="rc-name">'+escapeHtml(p.name)+'</span>'+
      '<span class="rc-size">'+bb.w+'×'+bb.h+'</span></span></button>';
  }).join('');
  grid.querySelectorAll('[data-preset]').forEach(card=>{
    card.addEventListener('click', ()=>{
      const p=list.find(x=>x.id===card.dataset.preset);
      if(p) insertMapPreset(p);
    });
  });
}
function insertMapPreset(p){
  const m=curMap();
  if(!m){ uiAlert('Сначала создайте или откройте карту'); return; }
  const cell=mapCellPx(m);
  const items=presetItems(p);
  const bb=presetBBox(items);
  const ox=Math.max(0,(m.baseW-bb.w*cell)/2 - bb.x*cell);
  const oy=Math.max(0,(m.baseH-bb.h*cell)/2 - bb.y*cell);
  m.draw=m.draw||[];
  const roomShapes=[], corrShapes=[];
  items.forEach(it=>{
    const x=ox+it.x*cell, y=oy+it.y*cell, w=it.w*cell, h=it.h*cell;
    if(it.k==='corr'){
      const t=Math.max(4, Math.min(w,h));
      const pts = w>=h ? [[x,y+h/2],[x+w,y+h/2]] : [[x+w/2,y],[x+w/2,y+h]];
      corrShapes.push({ type:'cpath', pts:pts, w:t, color:'#111', fill:'rgba(0,0,0,.06)', width:2 });
    } else {
      const type = it.k==='hall' ? 'ellipse' : 'rect';
      roomShapes.push({ type, x:x, y:y, w:w, h:h, color:'#111', fill:'rgba(255,255,255,.5)', width:2, wall:true });
    }
  });
  const doors=[];
  corrShapes.forEach(c=>{
    const pts=c.pts||[]; if(pts.length<2) return;
    const t=c.w||0; if(t<=0) return;
    const p0=pts[0], p1=pts[1], pn=pts[pts.length-1], pm=pts[pts.length-2];
    const h0=Math.abs(p1[0]-p0[0])>=Math.abs(p1[1]-p0[1]);
    doors.push(h0 ? {x:p0[0]-4,y:p0[1]-t/2,w:8,h:t} : {x:p0[0]-t/2,y:p0[1]-4,w:t,h:8});
    const hN=Math.abs(pn[0]-pm[0])>=Math.abs(pn[1]-pm[1]);
    doors.push(hN ? {x:pn[0]-4,y:pn[1]-t/2,w:8,h:t} : {x:pn[0]-t/2,y:pn[1]-4,w:t,h:8});
  });
  const doorShapes=doors.map(d=>({type:'rect', x:d.x, y:d.y, w:d.w, h:d.h, color:'#fff', fill:'#fff', width:1, wall:false}));
  m.draw=m.draw.concat(roomShapes, doorShapes, corrShapes);
  window.drawSelectIndex(m.draw.length-1);
  const selTool=document.getElementById('mapDrawTool');
  if(selTool){ selTool.value='select'; selTool.dispatchEvent(new Event('change',{bubbles:true})); }
  saveMap(); requestRender();
  const mbox=document.getElementById('roomLibModal'); if(mbox) closeModal(mbox);
  toast('Пресет «'+p.name+'» добавлен на карту');
}
function bindRoomLib(){
  const libBtn=document.getElementById('mapRoomsLib');
  const mbox=document.getElementById('roomLibModal');
  if(!libBtn || !mbox || libBtn.dataset.bound) return;
  libBtn.dataset.bound='1';
  libBtn.addEventListener('click', ()=>{ renderRoomLib('rooms'); openModal(mbox, libBtn); });
  const closeBtn=document.getElementById('roomLibClose');
  if(closeBtn) closeBtn.addEventListener('click', ()=> closeModal(mbox));
  mbox.querySelectorAll('[data-room-tab]').forEach(tab=>{
    tab.addEventListener('click', ()=>{
      mbox.querySelectorAll('[data-room-tab]').forEach(t=> t.classList.toggle('active', t===tab));
      renderRoomLib(tab.dataset.roomTab);
    });
  });
}
bindRoomLib();

export { MAP_ROOM_LIB, MAP_DUNGEON_LIB, presetItems, presetBBox, presetColor, presetPreview, renderRoomLib, insertMapPreset, bindRoomLib };

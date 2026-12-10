/* Выбор персонажа или монстра для карты. */
/* ═══ Выбор персонажа/монстра для карты ═══ */
import { curMap, saveMap, requestRender } from './10-map-state.js';
import { normMap } from './10-map-model.js';
const mapPickModal = document.getElementById('mapPickModal');
const mapPickSearch = document.getElementById('mapPickSearch');
const mapPickResults = document.getElementById('mapPickResults');

function renderMapPicker(){
  if(!mapPickResults) return;
  const q = normalizeLib(mapPickSearch ? mapPickSearch.value : '');
  const rows = [];
  const party = (blocks||[]).filter(b=>b.type==='pc'||b.type==='mob');
  party.forEach(b=>{
    const kind = b.type==='mob' ? 'Монстр' : 'Персонаж';
    if(q && !normalizeLib((b.title||'')+' '+kind).includes(q)) return;
    rows.push(`<div class="lib-row" data-pick-block="${b.id}">
      <span class="lib-kind k-item">${escapeHtml(kind)}</span>
      <div class="lib-main"><div class="lib-title">${escapeHtml(b.title||'Без имени')}</div>
        <div class="lib-meta">с ширмы</div></div>
      <span class="lib-add">＋</span></div>`);
  });
  (bestAll||[]).slice(0, 600).forEach(m=>{
    if(q && !normalizeLib((m.n||'')+' '+(m.en||'')+' монстр').includes(q)) return;
    rows.push(`<div class="lib-row" data-pick-best="${m.id}">
      <span class="lib-kind k-rule">${escapeHtml(shortCr(m.cr))}</span>
      <div class="lib-main"><div class="lib-title">${escapeHtml(m.n)}</div>
        <div class="lib-meta">Бестиарий · ${escapeHtml(m.type||'')}</div></div>
      <span class="lib-add">＋</span></div>`);
  });
  mapPickResults.innerHTML = rows.length ? rows.join('') : '<div class="lib-empty">Ничего не найдено.</div>';
  mapPickResults.querySelectorAll('[data-pick-block]').forEach(el=>{
    el.addEventListener('click', ()=>{
      const b = (blocks||[]).find(x=>x.id===el.dataset.pickBlock);
      if(b) addBlockToMap(b);
      closeModal(mapPickModal);
    });
  });
  mapPickResults.querySelectorAll('[data-pick-best]').forEach(el=>{
    el.addEventListener('click', ()=>{
      const m = (bestAll||[]).find(x=>x.id==el.dataset.pickBest);
      if(m) addMarkerFromMonster(m);
      closeModal(mapPickModal);
    });
  });
}
function openMapPicker(){
  if(!mapPickModal) return;
  openModal(mapPickModal, document.getElementById('mapAddToken'));
  if(mapPickSearch) mapPickSearch.value='';
  if(bestAll && bestAll.length){ renderMapPicker(); }
  else if(window.BESTIARY && window.BESTIARY.length){ bestAll = window.BESTIARY.slice().concat(BOOKS_CREATURES); renderMapPicker(); }
  else { renderMapPicker(); ensureBestiary().then(()=>{ bestAll = (window.BESTIARY||[]).slice().concat(BOOKS_CREATURES); renderMapPicker(); }).catch(()=>{}); }
}
if(mapPickModal){
  document.getElementById('mapAddToken')?.addEventListener('click', openMapPicker);
  document.getElementById('mapPickClose')?.addEventListener('click', ()=> closeModal(mapPickModal));
  mapPickModal.addEventListener('click', e=>{ if(e.target===mapPickModal) closeModal(mapPickModal); });
  mapPickSearch?.addEventListener('input', debounce(renderMapPicker, 120));
}

function addMapMarker(){
  // включить/выключить режим расстановки маркеров кликом
  mapPlaceOn = !mapPlaceOn;
  const hint=document.getElementById('mapPlaceHint'); if(hint) hint.hidden = !mapPlaceOn;
  const btn=document.getElementById('mapAddMarker'); if(btn) btn.classList.toggle('active', !!mapPlaceOn);
  if(mapPlaceOn){
    mapZoneType='none';
    const zt=document.getElementById('mapZoneType'); if(zt) zt.value='none';
    toast('Кликните по карте, чтобы поставить маркер');
  }
}
function markerLinkedBlock(m,k){
  if(!k || !k.blockId) return null;
  return (blocks||[]).find(b=>b.id===k.blockId) || null;
}
function focusBlockOnScreen(b){
  if(!b) return;
  showTab('chars');
  requestAnimationFrame(()=>{
    const el=document.getElementById('canvas').querySelector('[data-id="'+b.id+'"]');
    if(!el) return;
    el.scrollIntoView({behavior:'smooth', block:'center'});
    el.classList.add('flash');
    setTimeout(()=>el.classList.remove('flash'), 1600);
  });
}
function openMarkerNote(m,k){
  const b=markerLinkedBlock(m,k);
  if(!b){ toast('У метки ещё нет заметки'); return; }
  focusBlockOnScreen(b);
}
function showMapNoteTip(el,m,k){
  const b=markerLinkedBlock(m,k);
  const tip=document.getElementById('mapNoteTip');
  if(!b || !tip) return;
  const text=String(b.text||'').trim();
  tip.innerHTML='<div class="mnt-title">'+escapeHtml(b.title||k.label)+'</div>'+
    '<div class="mnt-text">'+escapeHtml(text.length>500?text.slice(0,500)+'…':text)+'</div>'+
    '<div class="mnt-foot">Клик — открыть заметку на ширме</div>';
  tip.hidden=false;
  const r=el.getBoundingClientRect();
  const tr=tip.getBoundingClientRect();
  let left=r.left+r.width/2-tr.width/2;
  let top=r.top-tr.height-12;
  if(top<8) top=r.bottom+12;
  left=Math.max(8,Math.min(left, window.innerWidth-tr.width-8));
  top=Math.max(8,Math.min(top, window.innerHeight-tr.height-8));
  tip.style.left=left+'px';
  tip.style.top=top+'px';
}
function hideMapNoteTip(){
  const tip=document.getElementById('mapNoteTip');
  if(tip) tip.hidden=true;
}
function markerNoteAction(m,k){
  if(!m||!k) return;
  let b=markerLinkedBlock(m,k);
  if(!b){
    b=makeBlock('rule', k.label||'Метка');
    b.text='Метка на карте «'+(m.name||'Карта')+'».\n\n';
    blocks.push(b);
    k.blockId=b.id;
    save(); saveMap();
    toast('Заметка создана на ширме');
  }
  focusBlockOnScreen(b);
}
async function placeMarkerAt(x,y){
  const m=curMap(); if(!m) return;
  const label=await uiPrompt('Подпись метки:','Метка'); if(label===null) return;
  const k={ id:'k'+Math.random().toString(36).slice(2,7), x:x, y:y,
    label:(label.trim()||'Метка').slice(0,40), color:'#7fb3e6' };
  m.markers.push(k);
  mapPlaceOn=false;
  const hint=document.getElementById('mapPlaceHint'); if(hint) hint.hidden=true;
  const btn=document.getElementById('mapAddMarker'); if(btn) btn.classList.remove('active');
  selectedMarkerId=k.id;
  saveMap(); requestRender();
}
async function renameMap(id){
  const m=maps.find(x=>x.id===id); if(!m) return;
  const t=await uiPrompt('Название карты:',m.name); if(t===null) return;
  m.name=(t.trim()||'Карта').slice(0,40); saveMap(); requestRender();
}
function mapRulerToggle(){
  mapRulerOn=!mapRulerOn; rulerPt=null; rulerPts=[];
  const b=document.getElementById('mapRuler'); if(b) b.classList.toggle('active', !!mapRulerOn);
  const l=document.getElementById('mapRulerLabel'); if(l){ l.hidden=!mapRulerOn; l.textContent=mapRulerOn?'Кликните точку маршрута':''; }
  if(mapRulerOn) toast('Линейка: кликайте точки маршрута, Esc — сбросить');
  requestRender();
}
function mapDuplicate(){
  const m=curMap(); if(!m) return;
  const cp=normMap({ id:'m'+Math.random().toString(36).slice(2,8), name:(m.name||'Карта')+' (копия)',
    bgKey:m.bgKey, bg:m.bg, baseW:m.baseW, baseH:m.baseH, zoom:m.zoom, scrollX:m.scrollX, scrollY:m.scrollY,
    markers:m.markers.map(k=>({...k,id:'k'+Math.random().toString(36).slice(2,7)})),
    props:(m.props||[]).map(p=>({...p,id:'p'+Math.random().toString(36).slice(2,7)})),
    draw:(m.draw||[]).map(s=>JSON.parse(JSON.stringify(s))) });
  maps.push(cp); activeMapId=cp.id; saveMap(); requestRender(); toast('Карта дублирована');
}
function mapSnapPNG(){
  const m=curMap(); if(!m) return;
  const cv=document.createElement('canvas'); cv.width=m.baseW; cv.height=m.baseH;
  const ctx=cv.getContext('2d');
  if(m.bgKey&&mediaCache[m.bgKey]){ const im=new Image(); im.onload=()=>{ drawSnap(im); }; im.src=mediaCache[m.bgKey]; }
  else drawSnap(null);
  function drawSnap(bg){
    if(bg) ctx.drawImage(bg,0,0,cv.width,cv.height);
    (m.draw||[]).forEach(s=>{ if(!s.pts||s.pts.length<2) return; ctx.strokeStyle=s.color; ctx.lineWidth=s.width; ctx.lineCap='round';
      ctx.beginPath(); s.pts.forEach((p,i)=> i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); });
    (m.markers||[]).forEach(k=>{ ctx.beginPath(); ctx.fillStyle=k.color; ctx.arc(k.x,k.y,10,0,Math.PI*2); ctx.fill(); ctx.strokeStyle='#111'; ctx.lineWidth=1; ctx.stroke(); });
    cv.toBlob(b=>{ saveFile((m.name||'карта')+'.png', b, 'image/png'); });
  }
}
function mapClearDraw(){
  const m=curMap(); if(!m) return;
  if(m.draw.length){ uiConfirm('Стереть нарисованное с карты?').then(ok=>{ if(ok){ m.draw=[]; saveMap(); requestRender(); } }); }
}

export { mapPickModal, mapPickSearch, mapPickResults, renderMapPicker, openMapPicker, addMapMarker, placeMarkerAt, markerLinkedBlock, focusBlockOnScreen, openMarkerNote, showMapNoteTip, hideMapNoteTip, markerNoteAction, mapRulerToggle, mapDuplicate, mapSnapPNG, mapClearDraw, renameMap };

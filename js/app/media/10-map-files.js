/* Создание карт из файла, ссылки и буфера обмена. */
import { defaultScreenMap, saveMap, requestRender, MAP_MAX_BYTES, MAP_ALLOWED } from './10-map-state.js';
import { normMap } from './10-map-model.js';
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
/* Создать квадратную карту на весь экран */
function addFullScreenMap(){
  const m=normMap(defaultScreenMap('Карта '+(maps.length+1)));
  m.auto=true; m.shape='square';
  maps.push(m); activeMapId=m.id; saveMap(); requestRender();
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
      e.preventDefault(); activeMapId=maps[d-1].id; saveMap(); requestRender();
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
      e.preventDefault(); activeMapId=maps[j].id; saveMap(); requestRender();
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
      <button class="mt-show" data-mshow="${m.id}" title="Показать эту сцену на экране игроков" aria-label="Показать игрокам">▶</button>
      <button class="mt-del" data-md="${m.id}" title="Удалить карту" aria-label="Удалить карту">✕</button></span>
  </span>`).join('') + `<button class="map-tab add" id="mapAddTab" title="Добавить карту">＋</button>`;
  box.querySelectorAll('[data-mid]').forEach(el=> el.addEventListener('click', e=>{
    if(e.target.closest('.mt-del') || e.target.closest('.mt-show')) return;
    activeMapId=el.dataset.mid; saveMap(); requestRender();
  }));
  box.querySelectorAll('[data-mshow]').forEach(btn=> btn.addEventListener('click', e=>{
    e.stopPropagation();
    const id=btn.dataset.mshow;
    activeMapId=id; saveMap(); requestRender();
    if(window.ShiraDm && typeof window.ShiraDm.setSlide === 'function') window.ShiraDm.setSlide('map');
    if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen();
    const m = maps.find(x=>x.id===id);
    toast('Сцена «' + ((m && m.name) || 'Карта') + '» показана игрокам');
  }));
  box.querySelectorAll('[data-md]').forEach(btn=> btn.addEventListener('click', async e=>{
    e.stopPropagation();
    const id=btn.dataset.md; if(maps.length<=1){ toast('Карта одна — удалять не будем'); return; }
    if(!(await uiConfirm('Удалить эту карту?'))) return;
    const m=maps.find(x=>x.id===id);
    if(m&&m.bgKey){ idbDel(m.bgKey); delete mediaCache[m.bgKey]; }
    maps=maps.filter(x=>x.id!==id);
    if(activeMapId===id) activeMapId=maps[0].id;
    saveMap(); requestRender();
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
  im.onload=()=>{ m.baseW=im.naturalWidth||800; m.baseH=im.naturalHeight||600; saveMap(); requestRender(); };
  im.src=data;
  maps.push(m); activeMapId=m.id;
  saveMap(); requestRender();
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

export { addFullScreenMap, renderMapTabs, mapAddFromFile, createMapFromDataUrl, safeRemoteImageUrl, mapAddFromClipboard, openMapAddMenu };

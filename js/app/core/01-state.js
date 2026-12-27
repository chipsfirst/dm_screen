import { ShiraStore } from './00-storage.js';
import { normalizeBlockList, markSchemaVersion } from './04-schema.js';

/* ════════════ Mодель данных ════════════ */
const TYPE_LABEL = { pc:'ПК', mob:'Монстр', rule:'Правила', note:'Заметка', img:'Файл' };

/* Иконки: game-icons.net (Lorc, Delapouite), CC BY 3.0 */
function gi(name, cls){
  const p = (window.GI_PATHS && window.GI_PATHS[name]) || '';
  return `<svg class="gi${cls?' '+cls:''}" viewBox="0 0 512 512" aria-hidden="true" focusable="false">${p}</svg>`;
}
function hydrateIcons(root){
  (root||document).querySelectorAll('[data-gi]').forEach(el=>{
    if(el.dataset.giDone) return;
    el.innerHTML = gi(el.dataset.gi);
    el.dataset.giDone = '1';
  });
}

/* blocks, activeParentId, collapsed, searchFilter и freeLayout живут в 01-state-data.js. */

const ITEMS_FOR_9 = ['Сила','Ловк','Телосл','Интел','Мудр','Хар'];

const KEYS = {
  blocks: 'shirma_blocks_v1',
  map: 'shirma_map_v1',
  sessions: 'shirma_sessions_v1',
};
const STORE_KEY = KEYS.blocks;

/* ═══ IndexedDB для медиа (картинки/документы/фоны) ═══ */
const MEDIA_DB = 'shirma_media_v1';
const MEDIA_STORE = 'media';
const mediaCache = {}; // key -> dataURL (в памяти)
let mediaDBPromise = null;
function openMediaDB(){
  if(mediaDBPromise) return mediaDBPromise;
  mediaDBPromise = new Promise((resolve)=>{
    let done = false;
    const finish = (db)=>{
      if(done) return;
      done = true;
      resolve(db);
    };
    try{
      const req = indexedDB.open(MEDIA_DB, 1);
      req.onupgradeneeded = ()=>{ const db=req.result; if(!db.objectStoreNames.contains(MEDIA_STORE)) db.createObjectStore(MEDIA_STORE); };
      req.onsuccess = ()=> finish(req.result);
      req.onerror = ()=> finish(null);
      req.onblocked = ()=> finish(null);
    }catch(e){ finish(null); }
  });
  return mediaDBPromise;
}
function runMediaWrite(op){
  return openMediaDB().then(db => new Promise(resolve => {
    if(!db){ resolve(false); return; }
    try{
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      op(tx.objectStore(MEDIA_STORE));
      tx.oncomplete = ()=> resolve(true);
      tx.onerror = ()=> resolve(false);
      tx.onabort = ()=> resolve(false);
    }catch(e){ resolve(false); }
  }));
}
function idbPut(key, val){ return runMediaWrite(store => store.put(val, key)); }
function idbDel(key){ return runMediaWrite(store => store.delete(key)); }
function idbGet(key){
  return openMediaDB().then(db=> new Promise(resolve=>{
    if(!db){ resolve(null); return; }
    try{
      const tx=db.transaction(MEDIA_STORE,'readonly');
      const req=tx.objectStore(MEDIA_STORE).get(key);
      let done = false;
      const finish = (value)=>{ if(done) return; done = true; resolve(value); };
      req.onsuccess=()=>finish(req.result||null);
      req.onerror=()=>finish(null);
      tx.onerror=()=>finish(null);
      tx.onabort=()=>finish(null);
    }catch(e){ resolve(null); }
  }));
}
function loadAllMedia(){
  return openMediaDB().then(db=> new Promise(resolve=>{
    if(!db){ resolve(); return; }
    try{
      const tx=db.transaction(MEDIA_STORE,'readonly');
      const store=tx.objectStore(MEDIA_STORE);
      const req=store.openCursor();
      let done = false;
      const finish = ()=>{ if(done) return; done = true; resolve(); };
      req.onsuccess=(e)=>{ const cur=e.target.result; if(cur){ mediaCache[cur.key]=cur.value; cur.continue(); } else finish(); };
      req.onerror=()=>finish();
      tx.onerror=()=>finish();
      tx.onabort=()=>finish();
    }catch(e){ resolve(); }
  }));
}
function mediaFor(b){ return (b.dataKey && mediaCache[b.dataKey]) || b.data || ''; }
/* Защита от подставляемых извне значений: пропускаем только валидные URL/dataURL */
function safeMediaSrc(s){
  s=String(s||'');
  if(/^data:(?:text\/html|image\/svg\+xml|application\/xhtml\+xml)/i.test(s)) return '';
  return (/^data:(image|application|text)\//.test(s) || /^(blob:|https?:)/.test(s)) ? s : '';
}

/* Общий механизм перетаскивания: onMove(clientEvent), onEnd()
   Работает и с мышью, и с тачскрином (touch-события поверх). */
function pointerDrag(e, onMove, onEnd){
  if(e && e.cancelable) e.preventDefault();
  const getXY = ev => (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
  function move(ev){
    if(ev.type==='touchmove' && ev.cancelable) ev.preventDefault(); // не скроллить страницу пальцем
    onMove(getXY(ev));
  }
  function done(){
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', done);
    window.removeEventListener('touchmove', move);
    window.removeEventListener('touchend', done);
    if(typeof onEnd==='function') onEnd();
  }
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', done);
  window.addEventListener('touchmove', move, { passive:false });
  window.addEventListener('touchend', done);
}

/* ═══ Безопасный разбор localStorage: при битых данных предлагаем скачать копию ═══ */
function safeParseRaw(raw, label){
  if(raw==null || raw==='') return null;
  try{ return JSON.parse(raw); }
  catch(e){
    try{
      saveFile(label+'.повреждено.json', raw, 'application/octet-stream');
    }catch(e2){}
    toast('Данные «'+label+'» повреждены — повреждённая копия скачана файлом');
    return null;
  }
}
function readBlocks(){
  const raw = ShiraStore.text(STORE_KEY);
  const data = safeParseRaw(raw, 'shirma_blocks');
  if(Array.isArray(data) && data.length){
    const normalized = (typeof normalizeBlockList === 'function') ? normalizeBlockList(data) : data;
    return { ok:true, blocks: normalized.length ? normalized : data };
  }
  return { ok:false, blocks:[] };
}
function load(){
  const r = readBlocks();
  if(!r.ok) return false;
  blocks = r.blocks;
  if(typeof markSchemaVersion === 'function') markSchemaVersion();
  return true;
}
function makeBlock(type,title,extra){
  return Object.assign({ id:uniq(), type, title, collapse:false, links:[], stats:[10,10,10,10,10,10], props:{}, res:[], dmg:0, text:'', x:null, y:null, w:360, uid:Date.now().toString(36)+Math.random().toString(36).slice(2,7) }, extra||{});
}
function defaultResRest(name){
  const n = String(name || '').toLowerCase().replace(/ё/g, 'е');
  if(/(?:^|[^а-яa-z])(ци|ки|ki)(?:$|[^а-яa-z])|превосходств|superiority|второе дыхание|second wind|всплеск действий|action surge|божественн|channel divinity|договор|warlock/.test(n)) return 'short';
  return 'long';
}
function sanitizeRes(list){
  const out=[];
  (Array.isArray(list)?list:[]).slice(0,20).forEach(r=>{
    if(!r || typeof r!=='object') return;
    const max = Math.max(0, Math.min(9999, Math.round(+r.max)||0));
    const cur = Math.max(0, Math.min(max||9999, Math.round(+r.cur)||0));
    const name = String(r.name||'').slice(0,40);
    const rec = (r.rec === 'short' || r.rec === 'long') ? r.rec : defaultResRest(name);
    out.push({ name, cur, max, rec });
  });
  return out;
}
function freeCascadePos(){
  if(typeof window.canvasInsertPoint === 'function'){
    const p = window.canvasInsertPoint();
    if(p) return p;
  }
  const n = blocks.length % 12;
  return { x: 40 + (n%4)*400, y: 40 + Math.floor(n/4)*280 };
}
function prepareCanvasForAdd(){
  activeParentId = null;
  if(searchFilter){
    searchFilter='';
    const s=document.getElementById('search'); if(s) s.value='';
  }
}
function uniq(){ return 'b'+Math.random().toString(36).slice(2,9); }
function toast(msg, opts){
  const o = opts || {};
  const t=document.createElement('div');
  t.className='toast'; t.textContent=msg;
  t.setAttribute('role','status'); t.setAttribute('aria-live','polite');
  let hideTimer = null;
  const hide = () => {
    clearTimeout(hideTimer);
    t.classList.remove('show');
    setTimeout(()=>t.remove(), 300);
  };
  let life = 2600;
  if(o.action && o.action.label){
    t.classList.add('toast-action');
    const act = document.createElement('button');
    act.type='button'; act.className='toast-btn'; act.textContent=o.action.label;
    act.addEventListener('click', () => {
      try{ if(typeof o.action.onClick === 'function') o.action.onClick(); }
      finally{ hide(); }
    });
    t.appendChild(act);
    life = 6000;
  }
  document.body.appendChild(t);
  setTimeout(()=>t.classList.add('show'), 10);
  hideTimer = setTimeout(hide, life);
}
/* ═══ Глобальная обработка ошибок: не молчим ═══ */
let lastErrorSig = '', errorCount = 0;
function reportError(kind, err){
  const msg = String((err && (err.message || err.reason || err)) || 'неизвестная ошибка');
  const sig = kind + '|' + msg.slice(0, 120);
  if(sig === lastErrorSig){ errorCount++; } else { lastErrorSig = sig; errorCount = 1; }
  try{ if(typeof console!=='undefined' && console.error) console.error('[' + kind + ']', err); }catch(e){}
  if(errorCount > 3) return;               // один и тот же сбой не спамит
  try{ toast('Ошибка: ' + msg.slice(0, 160)); }catch(e){}
}
window.addEventListener('error', e=>{
  // ошибки загрузки картинок/скриптов приходят без e.error — их не трогаем
  if(e && e.error) reportError('JS', e.error);
});
window.addEventListener('unhandledrejection', e=>{
  const r = e && e.reason;
  // отмену загрузки (AbortError) и ожидаемые отказы данных показывать не нужно
  if(r && (r.name === 'AbortError' || r.name === 'QuotaExceededError')) return;
  reportError('Promise', r);
});

function debounce(fn, ms){
  let t;
  return function(...args){
    clearTimeout(t);
    t = setTimeout(()=>fn.apply(this, args), ms);
  };
}
function persistBlocks(){
  try{ if(!ShiraStore.setJson(STORE_KEY, blocks)) console.warn('Не удалось сохранить блоки: хранилище недоступно или переполнено'); }catch(e){ console.warn('Не удалось сохранить блоки:', e); }
}
const persistBlocksDebounced = debounce(persistBlocks, 250);
function save(){
  const fc=document.getElementById('footerCount'); if(fc) fc.textContent=String(blocks.length);
  persistBlocksDebounced();
  scheduleDirSave();
  scheduleAutoBackup();
  try{ if(typeof CustomEvent==='function') document.dispatchEvent(new CustomEvent('shirma:data-changed')); }catch(e){}
}
window.addEventListener('beforeunload', ()=>{ persistBlocks(); if(saveDirHandle) { try{ writeBackupToDir(); }catch(e){} } });
window.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='hidden') persistBlocks(); });

/* ═══ Сохранение в папку на диске (File System Access API) ═══ */
const SAVE_DIR_KEY = '__shirma_dir';
let saveDirHandle = null;
let dirSaveTimer = null;
const supportsDirPick = typeof window!=='undefined' && typeof window.showDirectoryPicker==='function';

function buildBackupPayload(){
  const media={};
  const collect=k=>{ if(k && mediaCache[k]) media[k]=mediaCache[k]; };
  (typeof blocks!=='undefined'?blocks:[]).forEach(b=> collect(b.dataKey));
  (typeof maps!=='undefined'?maps:[]).forEach(m=>{ collect(m.bgKey); (m.markers||[]).forEach(k=> collect(k.imgKey)); });
  let sessions=null, map=null, battle=null, battleLogData=null;
  try{ sessions = JSON.parse(ShiraStore.text('shirma_sessions_v1')||'null'); }catch(e){}
  try{ map = JSON.parse(ShiraStore.text('shirma_map_v1')||'null'); }catch(e){}
  try{ battle = JSON.parse(ShiraStore.text('shirma_battle_v1')||'null'); }catch(e){}
  try{ battleLogData = JSON.parse(ShiraStore.text('shirma_battle_log_v1')||'null'); }catch(e){}
  let turn = null;
  try{ turn = JSON.parse(ShiraStore.text('shirma_battle_turn_v1')||'null'); }catch(e){}
  const readJson = (key, fallback) => { try{ const v = JSON.parse(ShiraStore.text(key)||'null'); return v == null ? fallback : v; }catch(e){ return fallback; } };
  return { version:5, schema:(typeof SHIRA_SCHEMA_VERSION!=='undefined'?SHIRA_SCHEMA_VERSION:1), exported:Date.now(), blocks, media, sessions, map, battle, battleLog: battleLogData, battleTurn: turn, music: (typeof musicMetaSnapshot === 'function' ? musicMetaSnapshot() : null), ambience: readJson('shirma_ambience_v1', null), templates: (typeof blockTemplates!=='undefined' ? blockTemplates : []), sessionTemplates: readJson('shirma_session_templates_v1', []), contentPacks: readJson('shirma_content_packs_v1', []), inventory: readJson('shirma_party_inventory_v1', null), scenes: readJson('shirma_map_scenes_v1', []), calendar: readJson('shirma_campaign_calendar_v1', null), kbRevealed: readJson('shirma_kb_revealed_v1', {}) };
}
function scheduleDirSave(){
  if(!saveDirHandle) return;
  if(dirSaveTimer) clearTimeout(dirSaveTimer);
  dirSaveTimer = setTimeout(()=>{ dirSaveTimer=null; writeBackupToDir(); }, 1500);
}
async function writeBackupToDir(){
  if(!saveDirHandle) return false;
  try{
    if(saveDirHandle.queryPermission){
      let perm = await saveDirHandle.queryPermission({mode:'readwrite'});
      if(perm!=='granted' && saveDirHandle.requestPermission){
        perm = await saveDirHandle.requestPermission({mode:'readwrite'});
      }
      if(perm!=='granted') return false;
    }
    const fh = await saveDirHandle.getFileHandle('shirma-backup.json', {create:true});
    const w = await fh.createWritable();
    await w.write(JSON.stringify(buildBackupPayload(), null, 2));
    await w.close();
    updateSaveDirStatus();
    return true;
  }catch(e){ return false; }
}
function updateSaveDirStatus(){
  const el = document.getElementById('homeSaveDirStatus');
  if(!el) return;
  if(!supportsDirPick){
    el.textContent = window.__TAURI__
      ? 'В настольной версии используйте «Экспорт» — файл сохранится через диалог.'
      : 'Браузер не поддерживает запись в папку — используйте «Экспорт JSON».';
    el.dataset.state='unsupported'; return;
  }
  if(saveDirHandle){ el.textContent = 'Папка подключена: файл shirma-backup.json обновляется автоматически.'; el.dataset.state='on'; }
  else { el.textContent = 'Папка не подключена. Выберите её, чтобы хранить резервную копию на диске.'; el.dataset.state='off'; }
}
async function chooseSaveDir(){
  if(!supportsDirPick){ toast('Браузер не поддерживает сохранение в папку. Используйте «Экспорт JSON».'); return; }
  try{
    const dir = await window.showDirectoryPicker({ mode:'readwrite' });
    saveDirHandle = dir;
    idbPut(SAVE_DIR_KEY, dir);
    const ok = await writeBackupToDir();
    updateSaveDirStatus();
    toast(ok ? 'Папка сохранений подключена' : 'Папка выбрана, но запись не удалась');
  }catch(e){
    if(e && e.name==='AbortError') return;
    toast('Не удалось выбрать папку');
  }
}
async function initSaveDir(){
  if(!supportsDirPick) { updateSaveDirStatus(); return; }
  try{
    const h = await idbGet(SAVE_DIR_KEY);
    if(!h) { updateSaveDirStatus(); return; }
    let perm = 'prompt';
    if(h.queryPermission){ try{ perm = await h.queryPermission({mode:'readwrite'}); }catch(e){ perm='prompt'; } }
    if(perm==='granted'){ saveDirHandle = h; scheduleDirSave(); }
    else { /* нужно повторное разрешение — подключим по кнопке */ }
    updateSaveDirStatus();
  }catch(e){ updateSaveDirStatus(); }
}
(function(){
  const pick = ()=> chooseSaveDir();
  ['btnSaveDir','homeSaveDir'].forEach(id=>{ const b=document.getElementById(id); if(b) b.addEventListener('click', pick); });
  initSaveDir();
})();

/* ═══ Undo: кольцо снапшотов последнего состояния (до 30 шагов) ═══ */
const UNDO_KEY = 'shirma_undo_v1';
const UNDO_MAX = 30;
const UNDO_BYTES = 1200000;   // бюджет кольца: ~1,2 МБ, чтобы не упереться в квоту localStorage
function undoStack(){
  let stack=[];
  try{ stack=JSON.parse(ShiraStore.text(UNDO_KEY)); }catch(e){}
  return Array.isArray(stack)? stack : [];
}
function pushUndo(label){
  try{
    const stack=undoStack();
    stack.push({
      t:Date.now(), label:String(label||''),
      blocks: JSON.stringify(blocks),
      sessions: JSON.stringify(sessions),
    });
    while(stack.length>UNDO_MAX) stack.shift();
    // ограничение по весу: старые снапшоты выбрасываем, пока кольцо не влезет в бюджет
    let payload=JSON.stringify(stack);
    while(stack.length>1 && payload.length>UNDO_BYTES){
      stack.shift();
      payload=JSON.stringify(stack);
    }
    if(!ShiraStore.setText(UNDO_KEY, payload)){
      // квота всё равно кончилась — режем кольцо вдвое и пробуем ещё
      while(stack.length>1){
        stack.splice(0, Math.ceil(stack.length/2));
        if(ShiraStore.setText(UNDO_KEY, JSON.stringify(stack))) return;
      }
      ShiraStore.remove(UNDO_KEY);
      console.warn('Undo не помещается в localStorage — кольцо очищено');
    }
  }catch(e){ console.warn('Не удалось записать undo:', e); }
}
function undoLast(){
  const stack=undoStack();
  const snap=stack.pop();
  if(!snap){ toast('Нечего отменять'); return; }
  try{
    const b=JSON.parse(snap.blocks);  if(Array.isArray(b)) blocks=b;
    const s=JSON.parse(snap.sessions);if(Array.isArray(s)) sessions=s;
  }catch(e){}
  try{ ShiraStore.setText(UNDO_KEY, JSON.stringify(stack)); }catch(e){}
  // сохраняем свёрнутость только для существующих блоков (не сворачиваем всё подряд)
  collapsed = new Set([...collapsed].filter(id=>blocks.some(b=>b.id===id)));
  activeParentId=null;
  // восстановленные сессии нужно записать, иначе откат потеряется после перезагрузки
  try{ persistSessions(); }catch(e){}
  // переоткрыть сессии из восстановленного состояния
  sessionsInited=true; activeSessionId=(sessions.length? sessions[0].id : null);
  if(currentTab==='sessions'){ renderSessionsList(); if(activeSessionId) selectSession(activeSessionId); }
  showTab('chars');
  save(); render();
  toast('Отменено: '+(snap.label||'последнее изменение'));
}
document.getElementById('btnUndo').addEventListener('click', undoLast);
document.addEventListener('keydown', e=>{
  if(!((e.ctrlKey||e.metaKey) && !e.shiftKey && e.key.toLowerCase()==='z')) return;
  const t=e.target;
  if(t && (t.closest('input,textarea') || t.isContentEditable)) return; // не мешаем undo в редакторе
  if(typeof currentTab!=='undefined' && currentTab==='map' && typeof mapUndoStep==='function'){
    e.preventDefault(); mapUndoStep(); return;
  }
  e.preventDefault(); undoLast();
});
function findBlock(id){ return blocks.find(b=>b.id===id); }
/* Очистка блоков из внешнего JSON: только нужные поля, только допустимые типы/значения.
   id генерируются заново — исключены коллизии и впрыскивание служебных полей. */
function sanitizeBlocks(arr){
  const okTypes=['pc','rule','note','mob','img'];
  const out=[];
  const usedIds=new Set();
  const safeKey=v=> typeof v==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : '';
  const clampStat=v=>{ const n=Math.round(+v); return isFinite(n)?Math.max(1,Math.min(30,n)):10; };
  (Array.isArray(arr)?arr:[]).forEach(raw=>{
    if(!raw || typeof raw!=='object') return;
    if(!okTypes.includes(raw.type)) return;
    const b=makeBlock(raw.type, String(raw.title||TYPE_LABEL[raw.type]));
    const keepId = safeKey(raw.id);
    if(keepId && !usedIds.has(keepId)) b.id = keepId;
    usedIds.add(b.id);
    const keepUid = safeKey(raw.uid);
    if(keepUid) b.uid = keepUid;
    b.collapse=!!raw.collapse;
    b.w=Math.max(200, Math.min(1600, Math.round(+raw.w)||820));
    b.x=(raw.x!=null && isFinite(+raw.x) && +raw.x>=0)? +raw.x : null;
    b.y=(raw.y!=null && isFinite(+raw.y) && +raw.y>=0)? +raw.y : null;
    b.text=String(raw.text!=null?raw.text:'').slice(0,50000);
    if(Array.isArray(raw.stats) && raw.stats.length===6) b.stats=raw.stats.map(clampStat);
    if(raw.props && typeof raw.props==='object' && !Array.isArray(raw.props)){
      const p={};
      Object.entries(raw.props).slice(0,30).forEach(([k,v])=>{ p[String(k).slice(0,60)]=String(v!=null?v:'').slice(0,200); });
      b.props=p;
    }
    if(raw.attack!=null) b.attack=String(raw.attack).slice(0,20);
    b.dmg = Math.max(0, Math.round(+raw.dmg)||0);
    if(Array.isArray(raw.attacks)){
      b.attacks = raw.attacks.filter(a => a && typeof a === 'object').slice(0, 12).map(a => ({
        name: String(a.name || '').slice(0, 80),
        attack: String(a.attack || '').slice(0, 20),
        damage: String(a.damage || '').slice(0, 80)
      }));
    }
    if(Array.isArray(raw.spells)){
      b.spells = raw.spells.filter(s => s && typeof s === 'object' && String(s.n || '').trim()).slice(0, 100).map(s => ({
        n: String(s.n || '').slice(0, 120),
        l: Math.max(0, Math.min(9, Math.round(+s.l) || 0)),
        sc: String(s.sc || '').slice(0, 60),
        t: String(s.t || '').slice(0, 100),
        r: String(s.r || '').slice(0, 100),
        c: String(s.c || '').slice(0, 160),
        d: String(s.d || '').slice(0, 100),
        desc: String(s.desc || '').slice(0, 5000)
      }));
    }
    if(raw.res) b.res=sanitizeRes(raw.res);
    if(raw.fileName) b.fileName=String(raw.fileName).slice(0,120);
    if(raw.kind==='image'||raw.kind==='doc') b.kind=raw.kind;
    if(raw.sizeLabel) b.sizeLabel=String(raw.sizeLabel).slice(0,20);
    if(typeof raw.dataKey==='string' && raw.dataKey) b.dataKey=raw.dataKey.slice(0,80);
    if(typeof raw.data==='string' && /^data:/.test(raw.data)) b.data=raw.data;
    if(raw.mdata && typeof raw.mdata==='object'){
      const d=raw.mdata;
      b.mdata={
        type:String(d.type||''), cr:String(d.cr||''), ac:String(d.ac||''), hp:String(d.hp||''),
        sp:String(d.sp||''), init:String(d.init||''), sk:String(d.sk||'').slice(0,300),
        sen:String(d.sen||'').slice(0,200), lang:String(d.lang||'').slice(0,200),
        sav:String(d.sav||'').slice(0,120), imm:String(d.imm||'').slice(0,300),
        ab_list: safeArr(d.ab_list).slice(0,6).map(a=>({
          k:String(a&&a.k||'').slice(0,4),
          v:clampStat(a&&a.v), m:Math.round(+(a&&a.m))||0, s:String(a&&a.s||'').slice(0,6)
        })),
        acts: safeArr(d.acts).slice(0,60).map(a=>({
          tag:String((a&&typeof a==='object')?a.tag:'').slice(0,30),
          text:String(typeof a==='string'?a:((a&&a.text)||'')).slice(0,3000)
        }))
      };
    }
    if(Array.isArray(raw.links)){
      b.links = [...new Set(raw.links.map(v=>String(v).slice(0,80)).filter(Boolean))].slice(0,80);
    }
    if(raw.linkMeta && typeof raw.linkMeta === 'object'){
      b.linkMeta = {};
      Object.entries(raw.linkMeta).slice(0,80).forEach(([k,v])=>{
        const label = String((v && v.label) || '').slice(0,48);
        const type = ['link','ally','enemy','secret','debt'].includes(v && v.type) ? v.type : 'link';
        if(label || type !== 'link') b.linkMeta[String(k).slice(0,80)] = { label, type };
      });
    }
    out.push(b);
  });
  return out;
}

function seed(){
  blocks = SAMPLES.map(s=>makeBlock(s.type,s.title,{title:s.title, links:s.links, stats:s.stats||[10,10,10,10,10,10], props:s.props||{}, res:sanitizeRes(s.res), text:s.text||''}));
  collapsed = new Set(); blocks.forEach(b=>collapsed.add(b.id));
  save(); render();
}

/* ═══ Авторезервные копии (локально, последние 5) ═══ */
const AUTO_BACKUP_KEY = 'shirma_autobackups_v1';
const AUTO_BACKUP_MAX = 5;
const AUTO_BACKUP_INTERVAL = 5 * 60 * 1000;
let autoBackupTimer = null;
let autoBackupModalEl = null;
function abEsc(v){
  if(typeof escapeHtml === 'function') return escapeHtml(v);
  return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
}
function autoBackupData(){
  const p = buildBackupPayload();
  const data = Object.assign({}, p);
  delete data.exported;
  delete data.media;
  return data;
}
function autoBackupSig(data){
  try{
    const s = JSON.stringify(data);
    let h = 5381;
    for(let i = 0; i < s.length; i += 7) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return s.length + ':' + h;
  }catch(e){ return '0:0'; }
}
function loadAutoBackups(){
  try{
    const arr = ShiraStore.json(AUTO_BACKUP_KEY, []);
    if(!Array.isArray(arr)) return [];
    return arr.filter(x => x && typeof x === 'object' && x.id && x.data && typeof x.data === 'object').slice(0, AUTO_BACKUP_MAX);
  }catch(e){ return []; }
}
function autoBackupMake(reason, force){
  try{
    const list = loadAutoBackups();
    const data = autoBackupData();
    const sig = autoBackupSig(data);
    const now = Date.now();
    const last = list[0];
    if(!force){
      if(last && last.sig === sig) return { saved:false, reason:'same' };
      if(last && now - (last.ts || 0) < AUTO_BACKUP_INTERVAL) return { saved:false, reason:'interval' };
    }
    const rec = {
      id: 'ab' + now.toString(36) + Math.random().toString(36).slice(2, 6),
      ts: now,
      reason: reason === 'manual' ? 'manual' : 'auto',
      sig,
      blocks: Array.isArray(data.blocks) ? data.blocks.length : 0,
      sessions: Array.isArray(data.sessions) ? data.sessions.length : 0,
      data
    };
    list.unshift(rec);
    while(list.length > AUTO_BACKUP_MAX) list.pop();
    let stored = false;
    for(let tries = 0; tries < AUTO_BACKUP_MAX + 1; tries++){
      if(ShiraStore.setJson(AUTO_BACKUP_KEY, list)){
        stored = true;
        break;
      }
      if(list.length > 1) list.pop();
      else { ShiraStore.remove(AUTO_BACKUP_KEY); break; }
    }
    return { saved: stored, rec: stored ? rec : null };
  }catch(e){
    return { saved: false, reason: 'error' };
  }
}
function scheduleAutoBackup(){
  if(typeof setTimeout !== 'function') return;
  if(autoBackupTimer) return;
  autoBackupTimer = setTimeout(()=>{
    autoBackupTimer = null;
    autoBackupMake('auto', false);
  }, 15000);
}
function autoBackupRemove(id){
  const list = loadAutoBackups().filter(x => String(x.id) !== String(id));
  try{ ShiraStore.setJson(AUTO_BACKUP_KEY, list); }catch(e){}
  return list;
}
function applyAutoBackupData(data){
  if(!data || typeof data !== 'object') return false;
  const arr = sanitizeBlocks(Array.isArray(data.blocks) ? data.blocks : []);
  if(!arr.length && !data.sessions) return false;
  pushUndo('восстановление из автокопии');
  blocks = arr; collapsed = new Set(); activeParentId = null; save(); render();
  const setKey = (key, value, normalize) => {
    try{
      const v = normalize ? normalize(value) : value;
      if(v !== undefined) ShiraStore.setText(key, JSON.stringify(v));
    }catch(e){}
  };
  if(data.sessions !== undefined) setKey('shirma_sessions_v1', data.sessions, (typeof normalizeSessions === 'function') ? normalizeSessions : null);
  if(data.map !== undefined) setKey('shirma_map_v1', data.map);
  if(data.battle !== undefined) setKey('shirma_battle_v1', data.battle);
  if(Array.isArray(data.battleLog)) setKey('shirma_battle_log_v1', data.battleLog.slice(0, 200));
  if(data.battleTurn && typeof data.battleTurn === 'object') setKey('shirma_battle_turn_v1', data.battleTurn);
  if(data.ambience !== undefined) setKey('shirma_ambience_v1', data.ambience);
  if(data.inventory !== undefined) setKey('shirma_party_inventory_v1', data.inventory);
  if(data.scenes !== undefined) setKey('shirma_map_scenes_v1', data.scenes);
  if(data.calendar !== undefined) setKey('shirma_campaign_calendar_v1', data.calendar);
  if(data.kbRevealed !== undefined) setKey('shirma_kb_revealed_v1', data.kbRevealed);
  if(Array.isArray(data.templates)) setKey('shirma_templates_v1', data.templates.slice(0, 60));
  if(Array.isArray(data.sessionTemplates)) setKey('shirma_session_templates_v1', data.sessionTemplates.slice(0, 20));
  if(Array.isArray(data.contentPacks)) setKey('shirma_content_packs_v1', data.contentPacks);
  try{ if(data.music && typeof musicMetaRestore === 'function') musicMetaRestore(data.music); }catch(e){}
  setTimeout(()=>location.reload(), 500);
  return true;
}
function autoBackupRestore(id){
  const list = loadAutoBackups();
  const rec = list.find(x => String(x.id) === String(id));
  if(!rec) return false;
  return applyAutoBackupData(rec.data);
}
function autoBackupWhen(ts){
  const d = new Date(ts || Date.now());
  const two = n => String(n).padStart(2, '0');
  return two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
}
function ensureAutoBackupModal(){
  if(autoBackupModalEl) return autoBackupModalEl;
  const m = document.createElement('div');
  m.className = 'modal';
  m.hidden = true;
  m.innerHTML = '<div class="modal-box modal-md ab-box"><div class="modal-head"><strong>Авторезервные копии</strong><button type="button" class="modal-close" data-ab-close="1" aria-label="Закрыть">✕</button></div>' +
    '<div class="ab-body"></div></div>';
  document.body.appendChild(m);
  m.addEventListener('click', e => { if(e.target === m) (typeof closeModal === 'function' ? closeModal(m) : (m.hidden = true)); });
  m.querySelector('[data-ab-close]').addEventListener('click', () => (typeof closeModal === 'function' ? closeModal(m) : (m.hidden = true)));
  m.addEventListener('click', e => {
    const t = e.target;
    if(!t || !t.closest) return;
    const mk = t.closest('[data-ab-make]');
    if(mk){ const r = autoBackupMake('manual', true); if(r.saved){ toast('Копия сохранена'); } else { toast('Не удалось сохранить копию — хранилище занято'); } renderAutoBackupList(); return; }
    const del = t.closest('[data-ab-del]');
    if(del){ autoBackupRemove(del.dataset.abDel); renderAutoBackupList(); return; }
    const rs = t.closest('[data-ab-restore]');
    if(rs){
      const id = rs.dataset.abRestore;
      const ask = () => Promise.resolve(true);
      const p = (typeof uiConfirm === 'function')
        ? uiConfirm('Восстановить данные из этой копии? Текущие карточки, сессии, бой и карта будут заменены.', { ok: 'Восстановить' })
        : ask();
      p.then(ok => { if(ok){ autoBackupRestore(id); } });
    }
  });
  autoBackupModalEl = m;
  return m;
}
function renderAutoBackupList(){
  const m = ensureAutoBackupModal();
  const body = m.querySelector('.ab-body');
  const list = loadAutoBackups();
  const rows = list.map(rec => `<div class="ab-row">
      <div class="ab-main"><b>${abEsc(autoBackupWhen(rec.ts))}</b><span>${rec.reason === 'manual' ? 'вручную' : 'авто'} · блоков: ${+rec.blocks || 0} · сессий: ${+rec.sessions || 0}</span></div>
      <div class="ab-btns"><button type="button" data-ab-restore="${abEsc(rec.id)}" title="Восстановить данные из этой копии">Восстановить</button><button type="button" class="ab-del" data-ab-del="${abEsc(rec.id)}" title="Удалить копию">✕</button></div>
    </div>`).join('');
  body.innerHTML = `<div class="hint">Копии хранятся только на этом устройстве, последние ${AUTO_BACKUP_MAX} шт. Изображения и аудио в них не входят. Автокопия делается не чаще раза в 5 минут при изменениях.</div>
    <div class="ab-bar"><button type="button" data-ab-make="1">Сделать копию сейчас</button></div>
    <div class="ab-list">${rows || '<div class="lib-empty">Копий пока нет.</div>'}</div>`;
}
function openAutoBackups(){
  const m = ensureAutoBackupModal();
  renderAutoBackupList();
  if(typeof openModal === 'function') openModal(m, document.getElementById('btnAutoBackups'));
  else m.hidden = false;
}
(function bindAutoBackupUi(){
  const btn = document.getElementById('btnAutoBackups');
  if(btn) btn.addEventListener('click', openAutoBackups);
  if(typeof setTimeout === 'function'){
    try{ setTimeout(()=>autoBackupMake('auto', false), 4000); }catch(e){}
  }
  if(typeof setInterval === 'function'){
    try{ setInterval(()=>autoBackupMake('auto', false), 60000); }catch(e){}
  }
})();
window.ShiraAutoBackup = {
  key: AUTO_BACKUP_KEY,
  list: () => loadAutoBackups().map(x => ({ id:x.id, ts:x.ts, reason:x.reason, blocks:x.blocks, sessions:x.sessions })),
  makeNow: (reason) => { const r = autoBackupMake(reason || 'manual', true); return { saved:r.saved, id:r.rec ? r.rec.id : '' }; },
  restore: autoBackupRestore,
  remove: autoBackupRemove,
  open: openAutoBackups
};

Object.assign(window, {
  TYPE_LABEL, gi, hydrateIcons, ITEMS_FOR_9, KEYS, mediaCache, idbPut, idbDel, loadAllMedia, mediaFor, safeMediaSrc, pointerDrag, safeParseRaw, readBlocks, load, makeBlock, sanitizeRes, defaultResRest, freeCascadePos, prepareCanvasForAdd, uniq, toast, debounce, persistBlocks, save, buildBackupPayload, pushUndo, undoLast, findBlock, sanitizeBlocks, seed
});

export { readBlocks, makeBlock, sanitizeRes, defaultResRest, persistBlocks, mediaCache, idbPut, loadAllMedia, hydrateIcons, gi, toast, save, findBlock, pushUndo, undoLast, debounce, safeParseRaw, freeCascadePos, prepareCanvasForAdd, sanitizeBlocks };

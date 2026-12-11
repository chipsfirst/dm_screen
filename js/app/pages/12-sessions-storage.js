import { ShiraStore } from '../core/00-storage.js';
import { debounce, safeParseRaw } from '../core/01-state.js';
import { normalizeSessions, markSchemaVersion } from '../core/04-schema.js';
import { stripSessionHtml } from './12-sessions-html.js';
import { callSessionHook } from './12-sessions-hooks.js';

/* Загрузка, сохранение и поиск сессий. */
const STORE_SESSIONS = KEYS.sessions;
/* sessions живёт в 01-state-data.js. */
/* activeSessionId живёт в 01-state-data.js. */
/* sessionsInited живёт в 01-state-data.js. */




function loadSessions(){
  const data = safeParseRaw(ShiraStore.text(STORE_SESSIONS), 'shirma_sessions');
  if(Array.isArray(data)){
    sessions = (typeof normalizeSessions === 'function') ? normalizeSessions(data) : data;
    if(typeof markSchemaVersion === 'function') markSchemaVersion();
    return sessions.length>0;
  }
  sessions=[]; return false;
}
/* Резервная копия сессий в IndexedDB (не ограничена квотой localStorage) */
const SESS_IDB_KEY = 'sess_backup_v1';
function sessionsFromIdb(){
  const raw = mediaCache[SESS_IDB_KEY];
  if(raw==null) return null;
  try{
    const arr = JSON.parse(typeof raw==='string' ? raw : String(raw));
    return (Array.isArray(arr) && arr.length) ? arr : null;
  }catch(e){ return null; }
}
const persistSessions = debounce(()=>{
  try{
    const out=sessions.map(s=>({...s, html:stripSessionHtml(s.html)}));
    const str=JSON.stringify(out);
    if(!ShiraStore.setText(STORE_SESSIONS, str)) console.warn('Сессии не влезли в localStorage — храним в IndexedDB');
    idbPut(SESS_IDB_KEY, str); // всегда дублируем в IndexedDB
    if(document.getElementById('sessionsList')) callSessionHook('renderList');
  }catch(e){ console.warn('Не удалось сохранить сессии:', e); }
}, 300);
function sessionSavedLabel(ts){
  const d=ts ? new Date(ts) : new Date();
  if(Number.isNaN(+d)) return 'Сохранено';
  return 'Сохранено в '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
}
function scheduleSaveSessions(){
  const current=findSession(activeSessionId);
  if(current){
    const last=Array.isArray(current.versions) && current.versions[0];
    if(!last || Date.now()-(last.at||0)>300000) callSessionHook('pushVersion', current, 'Автосохранение');
  }
  persistSessions();
  const el=document.getElementById('sessionSaved');
  if(el){
    el.textContent='Сохранение…';
    const stamp=Date.now();
    setTimeout(()=>{ if(el) el.textContent=sessionSavedLabel(stamp); }, 350);
  }
}
function findSession(id){ return sessions.find(s=>s.id===id); }
function ensureSessions(){
  if(!sessionsInited){
    sessionsInited = true;
    if(!loadSessions()){
      const backup = sessionsFromIdb();         // localStorage пуст/не влез — пробуем IndexedDB
      if(backup){ sessions=backup; toast('Сессии восстановлены из резервной копии'); }
    }
    callSessionHook('bindControls');
    if(!sessions.length){ callSessionHook('newSession', true); }
    else { callSessionHook('renderList'); callSessionHook('selectSession', sessions[0].id); }
  } else {
    callSessionHook('renderList');
  }
}

export { STORE_SESSIONS, loadSessions, SESS_IDB_KEY, sessionsFromIdb, persistSessions, sessionSavedLabel, scheduleSaveSessions, findSession, ensureSessions };

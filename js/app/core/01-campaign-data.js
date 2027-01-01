/* Сборка, очистка и применение данных кампании: экспорт, импорт, профили, автокопии. */
import { ShiraStore } from './00-storage.js';

function readStoreJson(key, fallback){
  try{ const v = JSON.parse(ShiraStore.text(key)||'null'); return v == null ? fallback : v; }catch(e){ return fallback; }
}

/* Один список полей кампании: из него собирается экспорт и восстанавливается автокопия. */
function normalizeBackupTemplates(v){
  if(!Array.isArray(v)) return undefined;
  const okTypes = ['pc','mob','note','rule','img'];
  return v.slice(0, 60).filter(t => t && typeof t === 'object' && t.name).map(t => ({
    id: 't' + Math.random().toString(36).slice(2, 9),
    name: String(t.name || 'Шаблон').slice(0, 80),
    type: okTypes.includes(t.type) ? t.type : 'note',
    props: (t.props && typeof t.props === 'object') ? Object.fromEntries(Object.entries(t.props).slice(0, 30).map(([k, val]) => [String(k).slice(0, 60), String(val == null ? '' : val).slice(0, 200)])) : {},
    stats: Array.isArray(t.stats) && t.stats.length === 6 ? t.stats.map(val => Math.max(1, Math.min(30, Math.round(+val) || 10))) : [10,10,10,10,10,10],
    res: Array.isArray(t.res) ? t.res.slice(0, 20).map(r => ({ name: String(r && r.name || '').slice(0, 40), cur: Math.max(0, Math.round(+(r && r.cur)) || 0), max: Math.max(0, Math.round(+(r && r.max)) || 0) })) : [],
    attack: String(t.attack || '').slice(0, 20),
    damage: String(t.damage || '').slice(0, 40),
    mdata: (t.mdata && typeof t.mdata === 'object') ? t.mdata : null,
    text: String(t.text || '').slice(0, 5000),
    w: Math.max(200, Math.min(1600, +t.w || 820)),
    created: +t.created || Date.now()
  }));
}
function normalizeBackupSessionTemplates(v){
  if(!Array.isArray(v)) return undefined;
  return v.slice(0, 20).filter(t => t && typeof t === 'object' && t.name).map(t => ({
    id: 'st' + Math.random().toString(36).slice(2, 9),
    name: String(t.name).slice(0, 80),
    html: (typeof sanitizeSessionHtml === 'function' ? sanitizeSessionHtml(t.html || '') : String(t.html || '')).slice(0, 200000),
    created: +t.created || Date.now()
  }));
}
/** @type {Array<{field:string, key:string, fallback:any, read?:()=>any, normalize?:(v:any)=>any}>} */
const BACKUP_FIELDS = [
  { field:'sessions', key:'shirma_sessions_v1', fallback:null, normalize: v => (typeof normalizeSessions === 'function' ? normalizeSessions(v) : v) },
  { field:'map', key:'shirma_map_v1', fallback:null },
  { field:'battle', key:'shirma_battle_v1', fallback:null },
  { field:'battleLog', key:'shirma_battle_log_v1', fallback:null, normalize: v => Array.isArray(v) ? v.slice(0, 200) : undefined },
  { field:'battleTurn', key:'shirma_battle_turn_v1', fallback:null, normalize: v => (v && typeof v === 'object') ? v : undefined },
  { field:'ambience', key:'shirma_ambience_v1', fallback:null },
  { field:'inventory', key:'shirma_party_inventory_v1', fallback:null },
  { field:'scenes', key:'shirma_map_scenes_v1', fallback:[] },
  { field:'preparedBattles', key:'shirma_battle_prepared_v1', fallback:[], normalize: v => Array.isArray(v) ? v.slice(0, 20) : undefined },
  { field:'calendar', key:'shirma_campaign_calendar_v1', fallback:null },
  { field:'kbRevealed', key:'shirma_kb_revealed_v1', fallback:{} },
  { field:'kbNotes', key:'shirma_kb_notes_v1', fallback:{} },
  { field:'customBestiary', key:'shirma_custom_bestiary_v1', fallback:[], normalize: v => Array.isArray(v) ? v.slice(0, 500) : undefined },
  { field:'encounters', key:'shirma_encounters_v1', fallback:[], normalize: v => Array.isArray(v) ? v.slice(0, 100) : undefined },
  { field:'partyXp', key:'shirma_party_xp_v1', fallback:null },
  { field:'battleLair', key:'shirma_battle_lair_v1', fallback:'' },
  { field:'battlePlace', key:'shirma_battle_place_v1', fallback:'' },
  { field:'battleNote', key:'shirma_battle_note_v1', fallback:'' },
  { field:'runDrafts', key:'shirma_session_run_drafts_v1', fallback:{}, normalize: v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {} },
  { field:'sessionReadPos', key:'shirma_session_read_pos_v1', fallback:{}, normalize: v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {} },
  { field:'templates', key:'shirma_templates_v1', fallback:[], read: () => (typeof blockTemplates !== 'undefined' ? blockTemplates : readStoreJson('shirma_templates_v1', [])), normalize: normalizeBackupTemplates },
  { field:'sessionTemplates', key:'shirma_session_templates_v1', fallback:[], normalize: normalizeBackupSessionTemplates },
  { field:'contentPacks', key:'shirma_content_packs_v1', fallback:[], normalize: v => Array.isArray(v) ? (typeof window.sanitizeContentPacks === 'function' ? window.sanitizeContentPacks(v) : v) : undefined }
];
function backupFieldsData(){
  const out = {};
  BACKUP_FIELDS.forEach(f => { out[f.field] = typeof f.read === 'function' ? f.read() : readStoreJson(f.key, f.fallback); });
  return out;
}
function buildBackupPayload(){
  const media={};
  const collect=k=>{ if(k && mediaCache[k]) media[k]=mediaCache[k]; };
  (typeof blocks!=='undefined'?blocks:[]).forEach(b=> collect(b.dataKey));
  (typeof maps!=='undefined'?maps:[]).forEach(m=>{ collect(m.bgKey); (m.markers||[]).forEach(k=> collect(k.imgKey)); });
  return { version:5, schema:(typeof SHIRA_SCHEMA_VERSION!=='undefined'?SHIRA_SCHEMA_VERSION:1), exported:Date.now(), blocks, media, music: (typeof musicMetaSnapshot === 'function' ? musicMetaSnapshot() : null), sessionLast: ShiraStore.text('shirma_session_last_v1', ''), ...backupFieldsData() };
}
function emptyCampaignData(){
  const data = { blocks: [], media: {}, music: null, sessionLast: '' };
  BACKUP_FIELDS.forEach(f => {
    if(typeof f.fallback === 'function') data[f.field] = f.fallback();
    else if(f.fallback && typeof f.fallback === 'object') data[f.field] = JSON.parse(JSON.stringify(f.fallback));
    else data[f.field] = f.fallback;
  });
  data.sessions = [];
  data.map = [];
  data.battle = [];
  data.battleLog = [];
  data.battleTurn = null;
  return data;
}
/* Единое применение данных кампании: импорт, автокопия и переключение профиля. */
function applyGameData(data, opts){
  if(!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const options = opts || {};
  const arr = sanitizeBlocks(Array.isArray(data.blocks) ? data.blocks : []);
  if(!arr.length && !data.sessions && !options.allowEmpty) return false;
  /** @type {Array<[string, any]>} */
  const entries = [[KEYS.blocks, arr]];
  BACKUP_FIELDS.forEach(f => {
    if(data[f.field] === undefined) return;
    try{
      const v = typeof f.normalize === 'function' ? f.normalize(data[f.field]) : data[f.field];
      if(v !== undefined) entries.push([f.key, v]);
    }catch(e){}
  });
  if(typeof data.sessionLast === 'string') entries.push(['shirma_session_last_v1', data.sessionLast]);
  const prev = entries.map(([key]) => [key, ShiraStore.has(key) ? ShiraStore.text(key) : null]);
  let ok = true;
  for(const [key, value] of entries){
    const written = key === 'shirma_session_last_v1' ? ShiraStore.setText(key, value) : ShiraStore.setJson(key, value);
    if(!written){ ok = false; break; }
  }
  if(!ok){
    for(const [key, raw] of prev){
      if(raw == null) ShiraStore.remove(key);
      else ShiraStore.setText(key, raw);
    }
    toast('Не удалось восстановить данные: хранилище переполнено или недоступно');
    return false;
  }
  if(data.media && typeof data.media === 'object'){
    Object.entries(data.media).forEach(([k, v]) => {
      if(typeof k === 'string' && typeof v === 'string' && /^data:/.test(v)){ mediaCache[k] = v; idbPut(k, v); }
    });
  }
  try{
    if(data.music && typeof musicMetaRestore === 'function') musicMetaRestore(data.music);
    else if(data.music === null) ShiraStore.remove('shirma_music_v1');
  }catch(e){}
  pushUndo(options.label || 'восстановление данных');
  blocks = arr; collapsed = new Set(); activeParentId = null; save(); render();
  if(options.reload !== false) setTimeout(() => location.reload(), options.reloadDelay || 500);
  return true;
}

export { BACKUP_FIELDS, buildBackupPayload, emptyCampaignData, applyGameData };

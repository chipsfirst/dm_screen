/* Профили кампаний: отдельные снимки данных кампании в IndexedDB. */
import { ShiraStore } from './00-storage.js';

(function(){
  const INDEX_KEY = 'shirma_campaign_profiles_v1';
  const DB_NAME = 'shirma_profiles_v1';
  const STORE = 'profiles';
  let dbPromise = null;

  function openDB(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise(resolve => {
      let done = false;
      const finish = db => { if(done) return; done = true; resolve(db || null); };
      try{
        if(typeof indexedDB === 'undefined'){ finish(null); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if(!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => finish(req.result);
        req.onerror = () => finish(null);
        req.onblocked = () => finish(null);
      }catch(e){ finish(null); }
    });
    return dbPromise;
  }
  function idbGet(id){
    return openDB().then(db => new Promise(resolve => {
      if(!db){ resolve(null); return; }
      try{
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(id);
        let done = false;
        const finish = v => { if(done) return; done = true; resolve(v || null); };
        req.onsuccess = () => finish(req.result);
        req.onerror = () => finish(null);
        tx.onerror = () => finish(null);
        tx.onabort = () => finish(null);
      }catch(e){ resolve(null); }
    })).catch(() => null);
  }
  function idbPut(id, value){
    return openDB().then(db => new Promise(resolve => {
      if(!db){ resolve(false); return; }
      try{
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(value, id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      }catch(e){ resolve(false); }
    })).catch(() => false);
  }
  function idbDel(id){
    return openDB().then(db => new Promise(resolve => {
      if(!db){ resolve(false); return; }
      try{
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      }catch(e){ resolve(false); }
    })).catch(() => false);
  }

  function newId(){ return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function cleanName(name, fallback){
    const v = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 80);
    return v || fallback || 'Кампания';
  }
  function cleanSnapshot(data){
    const copy = Object.assign({}, data || {});
    delete copy.media;
    delete copy.profiles;
    try{ return JSON.parse(JSON.stringify(copy)); }catch(e){ return copy; }
  }
  function defaultMeta(){
    const now = Date.now();
    return { id: newId(), name: 'Моя кампания', createdAt: now, updatedAt: now, blocks: 0, sessions: 0 };
  }
  function normalizeIndex(raw){
    if(!raw || typeof raw !== 'object' || !Array.isArray(raw.list)) return null;
    const seen = new Set();
    const list = raw.list.slice(0, 50).filter(p => {
      if(!p || typeof p !== 'object') return false;
      const id = String(p.id || '').trim().slice(0, 60);
      if(!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    }).map(p => ({
      id: String(p.id),
      name: cleanName(p.name, 'Кампания'),
      createdAt: +p.createdAt || Date.now(),
      updatedAt: +p.updatedAt || Date.now(),
      blocks: +p.blocks || 0,
      sessions: +p.sessions || 0
    }));
    if(!list.length) return null;
    const activeId = list.some(p => p.id === raw.activeId) ? raw.activeId : list[0].id;
    return { activeId, list };
  }
  function ensureIndex(){
    let idx = normalizeIndex(ShiraStore.json(INDEX_KEY, null));
    if(!idx){
      const meta = defaultMeta();
      idx = { activeId: meta.id, list: [meta] };
      writeIndex(idx);
    }
    return idx;
  }
  function writeIndex(idx){ return ShiraStore.setJson(INDEX_KEY, normalizeIndex(idx) || idx); }
  function readIndex(){ return ensureIndex(); }
  function counts(data){
    return {
      blocks: Array.isArray(data.blocks) ? data.blocks.length : 0,
      sessions: Array.isArray(data.sessions) ? data.sessions.length : 0
    };
  }

  async function saveCurrent(){
    const idx = ensureIndex();
    const meta = idx.list.find(p => p.id === idx.activeId) || idx.list[0];
    if(!meta || !window.ShiraData) return false;
    const data = cleanSnapshot(window.ShiraData.build());
    const ok = await idbPut(meta.id, data);
    if(ok){
      const c = counts(data);
      meta.blocks = c.blocks;
      meta.sessions = c.sessions;
      meta.updatedAt = Date.now();
      writeIndex(idx);
    }
    return ok;
  }

  async function switchProfile(id){
    const idx = ensureIndex();
    if(id === idx.activeId || !idx.list.some(p => p.id === id)) return false;
    if(!(await saveCurrent())){
      if(typeof toast === 'function') toast('Не удалось сохранить текущую кампанию — переключение отменено');
      return false;
    }
    const cur = ensureIndex();
    const prevActive = cur.activeId;
    cur.activeId = id;
    writeIndex(cur);
    const snap = await idbGet(id);
    const data = snap && typeof snap === 'object' ? snap : window.ShiraData.empty();
    const ok = window.ShiraData.apply(data, { allowEmpty: true, label: 'переключение кампании', reloadDelay: 150 });
    if(!ok){
      cur.activeId = prevActive;
      writeIndex(cur);
    }
    return ok;
  }

  async function createProfile(name){
    if(!(await saveCurrent())){
      if(typeof toast === 'function') toast('Не удалось сохранить текущую кампанию — создание отменено');
      return false;
    }
    const idx = ensureIndex();
    const prevActive = idx.activeId;
    const now = Date.now();
    const meta = { id: newId(), name: cleanName(name, 'Новая кампания'), createdAt: now, updatedAt: now, blocks: 0, sessions: 0 };
    idx.list.push(meta);
    idx.activeId = meta.id;
    writeIndex(idx);
    const data = window.ShiraData.empty();
    const stored = await idbPut(meta.id, cleanSnapshot(data));
    if(!stored){
      idx.list = idx.list.filter(p => p.id !== meta.id);
      idx.activeId = prevActive;
      writeIndex(idx);
      if(typeof toast === 'function') toast('Не удалось сохранить новую кампанию — проверьте свободное место');
      return false;
    }
    const ok = window.ShiraData.apply(data, { allowEmpty: true, label: 'новая кампания', reloadDelay: 150 });
    if(!ok){
      idx.list = idx.list.filter(p => p.id !== meta.id);
      idx.activeId = prevActive;
      writeIndex(idx);
      await idbDel(meta.id);
    }
    return ok;
  }

  function renameProfile(id, name){
    const idx = ensureIndex();
    const meta = idx.list.find(p => p.id === id);
    if(!meta) return false;
    meta.name = cleanName(name, meta.name);
    meta.updatedAt = Date.now();
    writeIndex(idx);
    return true;
  }

  async function deleteProfile(id){
    const idx = ensureIndex();
    if(idx.list.length <= 1) return false;
    if(!idx.list.some(p => p.id === id)) return false;
    if(!(await saveCurrent())){
      if(typeof toast === 'function') toast('Не удалось сохранить текущую кампанию — удаление отменено');
      return false;
    }
    const cur = ensureIndex();
    if(cur.list.length <= 1) return false;
    const wasActive = cur.activeId === id;
    const prevList = cur.list.slice();
    const prevActive = cur.activeId;
    cur.list = cur.list.filter(p => p.id !== id);
    if(wasActive){
      const targetId = cur.list[0].id;
      const snap = await idbGet(targetId);
      if(!snap || typeof snap !== 'object'){
        if(typeof toast === 'function') toast('Не удалось прочитать данные другой кампании — удаление отменено');
        return false;
      }
      cur.activeId = targetId;
      writeIndex(cur);
      const ok = window.ShiraData.apply(snap, { allowEmpty: true, label: 'удаление кампании', reloadDelay: 150 });
      if(!ok){
        cur.list = prevList;
        cur.activeId = prevActive;
        writeIndex(cur);
        return false;
      }
      await idbDel(id);
      return true;
    }
    writeIndex(cur);
    await idbDel(id);
    return true;
  }

  async function exportAll(){
    await saveCurrent();
    const idx = ensureIndex();
    const top = window.ShiraData.build();
    const list = [];
    for(const meta of idx.list){
      let data;
      if(meta.id === idx.activeId) data = cleanSnapshot(top);
      else data = cleanSnapshot((await idbGet(meta.id)) || window.ShiraData.empty());
      list.push({ ...meta, data });
    }
    return Object.assign({}, top, { profiles: { version: 1, activeId: idx.activeId, list } });
  }

  async function importProfiles(input, activeSnapshotRaw){
    if(!input || typeof input !== 'object' || !Array.isArray(input.list) || !input.list.length) return false;
    const seen = new Set();
    const entries = [];
    for(const p of input.list.slice(0, 50)){
      if(!p || typeof p !== 'object') continue;
      const id = String(p.id || '').trim().slice(0, 60);
      if(!id || seen.has(id)) continue;
      seen.add(id);
      entries.push({
        meta: {
          id,
          name: cleanName(p.name, 'Кампания'),
          createdAt: +p.createdAt || Date.now(),
          updatedAt: +p.updatedAt || Date.now(),
          blocks: +p.blocks || 0,
          sessions: +p.sessions || 0
        },
        data: (p.data && typeof p.data === 'object' && !Array.isArray(p.data)) ? cleanSnapshot(p.data) : null
      });
    }
    if(!entries.length) return false;
    let activeId = String(input.activeId || '').trim();
    if(!entries.some(e => e.meta.id === activeId)) activeId = entries[0].meta.id;
    const activeSnap = activeSnapshotRaw ? cleanSnapshot(activeSnapshotRaw) : null;
    for(const e of entries){
      const data = e.meta.id === activeId && activeSnap ? activeSnap : (e.data || cleanSnapshot(window.ShiraData.empty()));
      const c = counts(data);
      e.meta.blocks = c.blocks;
      e.meta.sessions = c.sessions;
      await idbPut(e.meta.id, data);
    }
    return writeIndex({ activeId, list: entries.map(e => e.meta) });
  }

  function active(){
    ensureIndex();
    const idx = readIndex();
    return idx.list.find(p => p.id === idx.activeId) || idx.list[0];
  }
  function list(){ return readIndex().list.map(p => ({ ...p })); }
  function activeId(){ return readIndex().activeId; }

  let autoSaveTimer = null;
  function cancelAutoSave(){
    if(autoSaveTimer){ clearTimeout(autoSaveTimer); autoSaveTimer = null; }
  }
  function scheduleAutoSave(){
    if(typeof setTimeout !== 'function') return;
    if(autoSaveTimer) clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      autoSaveTimer = null;
      if(window.ShiraData) saveCurrent().catch(() => {});
    }, 2500);
  }
  if(typeof document !== 'undefined' && document.addEventListener){
    document.addEventListener('shirma:data-changed', scheduleAutoSave);
    document.addEventListener('visibilitychange', () => {
      if(document.visibilityState !== 'hidden') return;
      cancelAutoSave();
      if(window.ShiraData) saveCurrent().catch(() => {});
    });
  }

  try{ ensureIndex(); }catch(e){}
  window.ShiraProfiles = {
    key: INDEX_KEY,
    list,
    active,
    activeId,
    saveCurrent,
    flush: () => { cancelAutoSave(); return saveCurrent(); },
    switch: switchProfile,
    create: createProfile,
    rename: renameProfile,
    remove: deleteProfile,
    exportAll,
    importProfiles,
    _idb: { get: idbGet, put: idbPut, del: idbDel }
  };
})();

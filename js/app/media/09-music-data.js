import { ShiraStore } from '../core/00-storage.js';
import { toast } from '../core/01-state.js';

/* Данные музыки: IndexedDB, метаданные, плейлисты и очередь. */
/* ════════════ Музыка ════════════ */
const MUSIC_KEY = 'shirma_music_v1';
const MUSIC_DB = 'shirma_audio_v1';
const MUSIC_STORE = 'audio';
const MUSIC_ALL = '__all';
const MUSIC_MAX_BYTES = 200*1024*1024;   // предел одного трека в байтах (200 МБ)

const music = {
  tracks: {},          // id -> {id,key,title,artist,dur,size,added}
  order: [],           // порядок треков в «Все треки»
  lists: [],           // [{id,name,trackIds:[]}]
  currentList: MUSIC_ALL,
  currentId: null,
  queue: [],
  queueIndex: -1,
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeat: 'off',
};

const musicState = { dbPromise:null, objectUrl:null, pickSelection:new Set(), query:'', storageAt:0, saveWarned:false, mnSeeking:false };

const musicAudio = document.getElementById('musicAudio');

/* Аудио лежит в отдельной базе: файлы крупные, в резервную копию и localStorage им нельзя */
function openMusicDB(){
  if(musicState.dbPromise) return musicState.dbPromise;
  musicState.dbPromise = new Promise((resolve)=>{
    const fail = ()=>{ musicState.dbPromise = null; resolve(null); };   // следующая попытка откроет базу заново
    try{
      if(typeof indexedDB === 'undefined'){ fail(); return; }
      const req = indexedDB.open(MUSIC_DB, 1);
      req.onupgradeneeded = ()=>{ const db=req.result; if(!db.objectStoreNames.contains(MUSIC_STORE)) db.createObjectStore(MUSIC_STORE); };
      req.onsuccess = ()=> resolve(req.result);
      req.onerror = fail;
      req.onblocked = fail;
    }catch(e){ fail(); }
  });
  return musicState.dbPromise;
}
function musicPut(key, blob){
  return openMusicDB().then(db=> new Promise(resolve=>{
    if(!db){ resolve(false); return; }
    try{
      const tx = db.transaction(MUSIC_STORE,'readwrite');
      tx.objectStore(MUSIC_STORE).put(blob, key);
      tx.oncomplete = ()=> resolve(true);
      tx.onerror = ()=> resolve(false);
      tx.onabort = ()=> resolve(false);
    }catch(e){ resolve(false); }
  }));
}
function musicGet(key){
  return openMusicDB().then(db=> new Promise(resolve=>{
    if(!db){ resolve(null); return; }
    try{
      const tx = db.transaction(MUSIC_STORE,'readonly');
      const req = tx.objectStore(MUSIC_STORE).get(key);
      req.onsuccess = ()=> resolve(req.result || null);
      req.onerror = ()=> resolve(null);
    }catch(e){ resolve(null); }
  }));
}
function musicDel(key){
  return openMusicDB().then(db=> new Promise(resolve=>{
    if(!db){ resolve(false); return; }
    try{
      const tx = db.transaction(MUSIC_STORE,'readwrite');
      tx.objectStore(MUSIC_STORE).delete(key);
      tx.oncomplete = ()=> resolve(true);
      tx.onerror = ()=> resolve(false);
    }catch(e){ resolve(false); }
  }));
}

function musicLoad(){
  let raw = null;
  try{ raw = JSON.parse(ShiraStore.text(MUSIC_KEY)||'null'); }catch(e){ raw = null; }
  if(!raw || typeof raw !== 'object') return;
  if(raw.tracks && typeof raw.tracks === 'object'){
    Object.keys(raw.tracks).forEach(id=>{
      const t = raw.tracks[id];
      if(!t || typeof t !== 'object') return;
      music.tracks[id] = {
        id: String(t.id||id),
        key: String(t.key||('audio_'+id)),
        title: String(t.title||'Трек').slice(0,160),
        artist: String(t.artist||'').slice(0,120),
        dur: Math.max(0, +t.dur||0),
        size: Math.max(0, +t.size||0),
        added: +t.added||0,
      };
    });
  }
  if(Array.isArray(raw.lists)){
    music.lists = raw.lists.slice(0,100).map(l=>({
      id: String(l.id||('ml_'+Math.random().toString(36).slice(2,7))),
      name: String(l.name||'Плейлист').slice(0,60),
      trackIds: Array.isArray(l.trackIds) ? l.trackIds.map(String).filter(id=> music.tracks[id]) : [],
    }));
  }
  const allIds = Object.keys(music.tracks);
  music.order = Array.isArray(raw.order) ? raw.order.map(String).filter(id=> music.tracks[id]) : allIds.slice();
  allIds.forEach(id=>{ if(!music.order.includes(id)) music.order.push(id); });
  music.currentList = (raw.currentList===MUSIC_ALL || music.lists.some(l=> l.id===raw.currentList)) ? raw.currentList : MUSIC_ALL;
  music.currentId = (raw.currentId && music.tracks[raw.currentId]) ? raw.currentId : null;
  music.volume = Math.min(1, Math.max(0, raw.volume==null ? 0.8 : +raw.volume));
  music.muted = !!raw.muted;
  music.shuffle = !!raw.shuffle;
  music.repeat = ['off','all','one'].includes(raw.repeat) ? raw.repeat : 'off';
}
function musicMeta(){
  return {
    tracks: music.tracks, order: music.order, lists: music.lists, currentList: music.currentList,
    currentId: music.currentId, volume: music.volume, muted: music.muted,
    shuffle: music.shuffle, repeat: music.repeat,
  };
}
function musicSave(){
  try{
    ShiraStore.setText(MUSIC_KEY, JSON.stringify(musicMeta()));
  }catch(e){
    if(!musicState.saveWarned){
      musicState.saveWarned = true;
      toast('Список треков не сохранился: в браузере мало места');
    }
  }
}
/* Снимок для резервной копии: только описание плейлистов, без самих аудиофайлов */
function musicMetaSnapshot(){
  try{
    if(typeof music === 'undefined' || !music.tracks) return null;
    const meta = musicMeta();
    return { tracks: meta.tracks, lists: meta.lists, currentList: meta.currentList,
             currentId: meta.currentId, volume: meta.volume, muted: meta.muted,
             shuffle: meta.shuffle, repeat: meta.repeat };
  }catch(e){ return null; }
}
function musicMetaRestore(raw){
  try{
    if(!raw || typeof raw !== 'object') return false;
    ShiraStore.setText(MUSIC_KEY, JSON.stringify(raw));
    return true;
  }catch(e){ return false; }
}

function musicTrack(id){ return music.tracks[id] || null; }
function musicList(id){ return music.lists.find(l=> l.id===id) || null; }
function musicListName(id){
  if(id===MUSIC_ALL) return 'Все треки';
  const l = musicList(id);
  return l ? l.name : 'Все треки';
}
function musicListTracks(id){
  if(id===MUSIC_ALL){
    const ids = (Array.isArray(music.order) && music.order.length) ? music.order : Object.keys(music.tracks);
    const list = ids.map(id=> music.tracks[id]).filter(Boolean);
    Object.keys(music.tracks).forEach(k=>{ if(!ids.includes(k)) list.push(music.tracks[k]); });
    return list;
  }
  const l = musicList(id);
  return l ? l.trackIds.map(t=> music.tracks[t]).filter(Boolean) : [];
}
function musicFmtTime(sec){
  sec = Math.max(0, Math.round(+sec||0));
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
}
/* «1 файл», «2 файла», «5 файлов» */
function musicFilesWord(n){
  const a = Math.abs(n) % 100, b = a % 10;
  if(a > 10 && a < 20) return 'файлов';
  if(b === 1) return 'файл';
  if(b >= 2 && b <= 4) return 'файла';
  return 'файлов';
}
function musicFmtBytes(n){
  n = +n||0;
  if(n >= 1024*1024*1024) return (n/1024/1024/1024).toFixed(1)+' ГБ';
  if(n >= 1024*1024) return (n/1024/1024).toFixed(1)+' МБ';
  if(n >= 1024) return Math.round(n/1024)+' КБ';
  return n+' Б';
}

function musicBuildQueue(listId, startId){
  const ids = musicListTracks(listId).map(t=> t.id);
  if(music.shuffle && ids.length > 1){
    for(let i=ids.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const tmp=ids[i]; ids[i]=ids[j]; ids[j]=tmp; }
    if(startId){
      const k = ids.indexOf(startId);
      if(k > 0){ ids.splice(k,1); ids.unshift(startId); }
    }
  }
  let at = startId ? ids.indexOf(startId) : 0;
  if(startId && at < 0){ ids.unshift(startId); at = 0; }
  music.queue = ids;
  music.queueIndex = Math.max(0, at);
}

export { MUSIC_KEY, MUSIC_DB, MUSIC_STORE, MUSIC_ALL, MUSIC_MAX_BYTES, music, musicState, musicAudio, openMusicDB, musicPut, musicGet, musicDel, musicLoad, musicMeta, musicSave, musicMetaSnapshot, musicMetaRestore, musicTrack, musicList, musicListName, musicListTracks, musicFmtTime, musicFilesWord, musicFmtBytes, musicBuildQueue };

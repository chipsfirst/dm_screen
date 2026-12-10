import { music, musicState, musicSave, musicPut, musicGet, musicDel, musicTrack, musicList, musicFmtTime, musicFilesWord, openMusicDB, MUSIC_STORE, MUSIC_MAX_BYTES, MUSIC_ALL } from './09-music-data.js';
import { musicStop } from './09-music-player.js';

/* Импорт, проверка длительности, удаление и выбор треков. */
function musicIsAudioFile(f){
  if(!f) return false;
  if(/^audio\//.test(f.type||'')) return true;
  return /\.(mp3|ogg|oga|wav|m4a|aac|flac|opus|weba?)$/i.test(f.name||'');
}
/* Длительность читаем по одному файлу: пачка из полусотни треков не должна
   поднимать столько же декодеров одновременно */
let musicProbeQueue = [];
let musicProbeBusy = false;
function musicProbeDuration(id, blob){
  if(typeof Audio === 'undefined' || !blob) return;
  musicProbeQueue.push({ id, blob });
  musicProbeRun();
}
function musicProbeRun(){
  if(musicProbeBusy) return;
  const job = musicProbeQueue.shift();
  if(!job) return;
  musicProbeBusy = true;
  let url = null, timer = 0, done = false;
  const finish = ()=>{
    if(done) return;
    done = true;
    if(timer) clearTimeout(timer);
    if(url){ try{ URL.revokeObjectURL(url); }catch(e){} url = null; }
    musicProbeBusy = false;
    setTimeout(musicProbeRun, 0);
  };
  try{
    url = URL.createObjectURL(job.blob);
    const a = new Audio();
    if(typeof a.addEventListener !== 'function'){ finish(); return; }
    a.addEventListener('loadedmetadata', ()=>{
      const tr = music.tracks[job.id];
      if(tr && isFinite(a.duration) && a.duration > 0 && Math.abs((+tr.dur||0) - a.duration) > 0.01){
        tr.dur = a.duration;
        musicSave(); window.musicRenderTracks?.();
      }
      finish();
    });
    a.addEventListener('error', finish);
    a.addEventListener('abort', finish);
    timer = setTimeout(finish, 10000);      // если движок так и не ответил
    a.preload = 'metadata';
    a.src = url;
  }catch(e){ finish(); }
}
function musicAddFiles(fileList, listId){
  const all = Array.from(fileList||[]);
  const files = all.filter(musicIsAudioFile);
  const notAudio = all.length - files.length;
  if(!files.length){
    toast(all.length ? 'Это не аудиофайлы: нужны mp3, ogg, wav, m4a, flac, aac или opus' : 'Выберите аудиофайлы');
    return Promise.resolve(0);
  }
  const target = listId || music.currentList;
  const list = target === MUSIC_ALL ? null : musicList(target);
  const limitMb = Math.round(MUSIC_MAX_BYTES/1024/1024);
  let added = 0, tooBig = 0, failed = 0, tooBigName = '';
  return files.reduce((chain, f)=> chain.then(()=>{
    if(f.size > MUSIC_MAX_BYTES){
      tooBig++;
      if(!tooBigName) tooBigName = String(f.name||'файл');
      return;
    }
    const id = 'tr_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    const key = 'audio_'+id;
    return musicPut(key, f).then(ok=>{
      if(!ok){ failed++; return; }
      const title = (String(f.name||'Трек').replace(/\.[a-z0-9]{2,5}$/i,'') || 'Трек').slice(0,160);
      music.tracks[id] = { id, key, title, artist:'', dur:0, size:+f.size||0, added:Date.now() };
      if(Array.isArray(music.order)) music.order.push(id);
      if(list) list.trackIds.push(id);
      added++;
      musicProbeDuration(id, f);
    });
  }), Promise.resolve()).then(()=>{
    musicSave(); window.musicRenderAll?.();
    const parts = [];
    if(added) parts.push(added === 1 ? 'Добавлен 1 трек' : 'Добавлено треков: '+added);
    if(tooBig) parts.push((tooBig === 1 ? '«'+tooBigName+'» весит больше ' : tooBig+' '+musicFilesWord(tooBig)+' весят больше ')+limitMb+' МБ — пропущено');
    if(failed) parts.push('не удалось сохранить: '+failed+' '+musicFilesWord(failed)+' (возможно, мало места)');
    if(notAudio) parts.push('не аудио: '+notAudio+' '+musicFilesWord(notAudio));
    toast(parts.length ? parts.join('; ') : 'Ничего не добавлено');
    return added;
  });
}

function musicMoveTrack(fromId, toId, after){
  if(!fromId || !toId || fromId === toId) return false;
  const all = music.currentList === MUSIC_ALL;
  const arr = all ? music.order : ((musicList(music.currentList)||{}).trackIds);
  if(!Array.isArray(arr)) return false;
  const fi = arr.indexOf(fromId);
  if(fi < 0 || arr.indexOf(toId) < 0) return false;
  arr.splice(fi, 1);
  let ti = arr.indexOf(toId);
  if(ti < 0) ti = arr.length - 1;
  arr.splice(ti + (after ? 1 : 0), 0, fromId);
  musicSave();
  window.musicRenderTracks?.();
  return true;
}
/* Дочитываем длительности у треков, добавленных раньше или без метаданных */
function musicProbeLoadedDurations(){
  Object.keys(music.tracks).forEach(id=>{
    const t = music.tracks[id];
    if(!t || +t.dur > 0 || t.missing) return;
    musicGet(t.key).then(blob=>{ if(blob) musicProbeDuration(id, blob); });
  });
}
function musicRemoveFromList(id){
  const l = musicList(music.currentList);
  if(!l) return;
  l.trackIds = l.trackIds.filter(x=> x!==id);
  music.queue = music.queue.filter(x=> x!==id);
  musicSave(); window.musicRenderAll?.();
}
async function musicDeleteTrack(id){
  const tr = musicTrack(id);
  if(!tr) return;
  const ok = await uiConfirm('Удалить файл «'+tr.title+'»?\nОн исчезнет из всех плейлистов и из хранилища приложения.');
  if(!ok) return;
  delete music.tracks[id];
  music.order = (music.order||[]).filter(x=> x!==id);
  music.lists.forEach(l=>{ l.trackIds = l.trackIds.filter(x=> x!==id); });
  music.queue = music.queue.filter(x=> x!==id);
  if(music.currentId === id){ musicStop(); music.currentId = null; }
  musicDel(tr.key);
  musicSave(); window.musicRenderAll?.();
  toast('Трек удалён');
}
async function musicNewList(){
  const name = await uiPrompt('Название плейлиста или сцены:', 'Сцена '+(music.lists.length+1));
  if(name == null) return;
  const nm = String(name).trim().slice(0,60);
  if(!nm) return;
  const id = 'ml_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  music.lists.push({ id, name:nm, trackIds:[] });
  music.currentList = id;
  musicSave(); window.musicRenderAll?.();
  toast('Плейлист «'+nm+'» создан');
}
async function musicRenameList(){
  const l = musicList(music.currentList);
  if(!l) return;
  const name = await uiPrompt('Новое название плейлиста:', l.name);
  if(name == null) return;
  const nm = String(name).trim().slice(0,60);
  if(!nm) return;
  l.name = nm;
  musicSave(); window.musicRenderAll?.();
}
async function musicDeleteList(){
  const l = musicList(music.currentList);
  if(!l) return;
  const ok = await uiConfirm('Удалить плейлист «'+l.name+'»? Файлы останутся в «Все треки».');
  if(!ok) return;
  music.lists = music.lists.filter(x=> x.id!==l.id);
  music.currentList = MUSIC_ALL;
  musicSave(); window.musicRenderAll?.();
}

function musicRenderPick(){
  const el = document.getElementById('musicPickList');
  if(!el) return;
  const searchEl = document.getElementById('musicPickSearch');
  const q = normalizeLib((searchEl && searchEl.value) || '');
  const l = musicList(music.currentList);
  const inList = new Set(l ? l.trackIds : []);
  const items = Object.keys(music.tracks).map(k=> music.tracks[k])
    .filter(t=> !inList.has(t.id))
    .filter(t=> !q || normalizeLib(t.title).includes(q));
  if(!items.length){
    el.innerHTML = '<div class="lib-empty">'+(l ? 'В библиотеке нет треков для добавления.' : 'Выберите плейлист слева.')+'</div>';
    return;
  }
  el.innerHTML = items.map(t=>
    '<label class="mt-pick"><input type="checkbox" data-mpick="'+escapeHtml(t.id)+'"'+(musicState.pickSelection.has(t.id)?' checked':'')+'>'
    + '<span class="mt-pick-name">'+escapeHtml(t.title)+'</span>'
    + '<span class="mt-pick-dur">'+(t.dur?musicFmtTime(t.dur):'—')+'</span></label>'
  ).join('');
}
function musicPickAddSelected(){
  const l = musicList(music.currentList);
  const modal = document.getElementById('musicPickModal');
  if(!l){ closeModal(modal); return; }
  let n = 0;
  musicState.pickSelection.forEach(id=>{
    if(music.tracks[id] && !l.trackIds.includes(id)){ l.trackIds.push(id); n++; }
  });
  musicState.pickSelection = new Set();
  closeModal(modal);
  musicSave(); window.musicRenderAll?.();
  toast(n ? 'Добавлено в плейлист: '+n : 'Ничего не выбрано');
}

/* После импорта резервной копии на другом устройстве в плейлистах остаются описания без файлов */
function musicMarkMissing(){
  return openMusicDB().then(db=> new Promise(resolve=>{
    if(!db){ resolve(); return; }
    let req = null;
    try{ req = db.transaction(MUSIC_STORE,'readonly').objectStore(MUSIC_STORE).getAllKeys(); }
    catch(e){ resolve(); return; }
    req.onsuccess = ()=>{
      const have = new Set(req.result || []);
      Object.keys(music.tracks).forEach(id=>{ music.tracks[id].missing = !have.has(music.tracks[id].key); });
      resolve();
    };
    req.onerror = ()=> resolve();
  })).then(()=>{ window.musicRenderTracks?.(); });
}

export { musicIsAudioFile, musicProbeDuration, musicProbeRun, musicAddFiles, musicMoveTrack, musicProbeLoadedDurations, musicRemoveFromList, musicDeleteTrack, musicNewList, musicRenameList, musicDeleteList, musicRenderPick, musicPickAddSelected, musicMarkMissing };

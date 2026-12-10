import { music, musicState, musicAudio, musicSave, musicBuildQueue, musicListTracks, musicListName, musicTrack, musicGet } from './09-music-data.js';

/* Воспроизведение, очередь и Media Session. */
function musicApplyVolume(){
  if(!musicAudio) return;
  try{ musicAudio.volume = music.muted ? 0 : music.volume; }catch(e){}
}
function musicSetVolume(v){
  music.volume = Math.max(0, Math.min(1, +v||0));
  if(music.volume > 0) music.muted = false;   // ползунок сам снимает «выключено»
  musicApplyVolume(); musicSave(); window.musicRenderBar?.();
}
function musicToggleMute(){
  music.muted = !music.muted;
  if(!music.muted && music.volume <= 0){
    music.volume = 0.5;
    const el = document.getElementById('mbVol');
    if(el) el.value = 50;
  }
  musicApplyVolume(); musicSave(); window.musicRenderBar?.();
}

function musicPlay(id, listId){
  const tr = musicTrack(id);
  if(!tr || !musicAudio) return Promise.resolve();
  const list = listId || music.currentList;
  const listIds = musicListTracks(list).map(t=> t.id);
  /* очередь годится, только если целиком из этого плейлиста и трек в ней уже есть */
  const queueFits = music.queue.length > 0 && music.queue.every(x=> listIds.includes(x));
  if(listIds.includes(id)){
    if(!queueFits || !music.queue.includes(id)) musicBuildQueue(list, id);
    else music.queueIndex = music.queue.indexOf(id);
  } else {
    music.queue = [id]; music.queueIndex = 0;
  }
  if(listId) music.currentList = list;
  return musicGet(tr.key).then(blob=>{
    if(!blob){
      tr.missing = true;
      window.musicRenderTracks?.();
      toast('Файл «'+tr.title+'» не найден на этом устройстве — добавьте его заново');
      return;
    }
    tr.missing = false;
    if(musicState.objectUrl){ try{ URL.revokeObjectURL(musicState.objectUrl); }catch(e){} musicState.objectUrl = null; }
    musicState.objectUrl = URL.createObjectURL(blob);
    musicAudio.src = musicState.objectUrl;
    music.currentId = id;
    musicApplyVolume();
    const p = musicAudio.play();
    if(p && p.catch) p.catch(()=>{});
    musicMediaSession(tr);
    musicSave(); musicRenderAll();
  }).catch(()=>{ toast('Не удалось открыть файл трека'); });
}
function musicToggle(){
  if(!musicAudio) return;
  if(music.currentId && musicTrack(music.currentId)){
    if(!musicAudio.getAttribute('src')){ musicPlay(music.currentId, music.currentList); return; }
    if(musicAudio.paused){ const p = musicAudio.play(); if(p && p.catch) p.catch(()=>{}); }
    else musicAudio.pause();
    window.musicRenderBar?.(); musicSave(); return;
  }
  const list = musicListTracks(music.currentList);
  if(!list.length){ toast('Сначала добавьте треки во вкладке «Музыка»'); showTab('music'); return; }
  musicPlay(list[0].id, music.currentList);
}
function musicNext(auto){
  if(!musicAudio || !music.queue.length) return;
  if(!music.currentId){ musicPlay(music.queue[0], music.currentList); return; }
  let i = music.queue.indexOf(music.currentId);
  i = i < 0 ? 0 : i + 1;
  if(i >= music.queue.length){
    if(music.repeat === 'all' || !auto){ i = 0; }
    else { musicAudio.pause(); try{ musicAudio.currentTime = 0; }catch(e){} window.musicRenderBar?.(); return; }
  }
  musicPlay(music.queue[i], music.currentList);
}
function musicPrev(){
  if(!musicAudio || !music.queue.length) return;
  if(!music.currentId){ musicPlay(music.queue[0], music.currentList); return; }
  if(musicAudio.currentTime > 3){ try{ musicAudio.currentTime = 0; }catch(e){} return; }
  let i = music.queue.indexOf(music.currentId);
  i = i <= 0 ? music.queue.length - 1 : i - 1;
  musicPlay(music.queue[i], music.currentList);
}
function musicStop(){
  if(!musicAudio) return;
  try{ musicAudio.pause(); }catch(e){}
  try{ musicAudio.removeAttribute('src'); musicAudio.load(); }catch(e){}
  if(musicState.objectUrl){ try{ URL.revokeObjectURL(musicState.objectUrl); }catch(e){} musicState.objectUrl = null; }
}
function musicMediaSession(tr){
  try{
    if(!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: tr.title,
      artist: tr.artist || 'Ширма мастера',
      album: musicListName(music.currentList),
    });
  }catch(e){}
}
function musicBindMediaSession(){
  try{
    if(!('mediaSession' in navigator) || !navigator.mediaSession.setActionHandler) return;
    navigator.mediaSession.setActionHandler('play', ()=> musicToggle());
    navigator.mediaSession.setActionHandler('pause', ()=> musicToggle());
    navigator.mediaSession.setActionHandler('previoustrack', ()=> musicPrev());
    navigator.mediaSession.setActionHandler('nexttrack', ()=> musicNext(false));
  }catch(e){}
}

export { musicApplyVolume, musicSetVolume, musicToggleMute, musicPlay, musicToggle, musicNext, musicPrev, musicStop, musicMediaSession, musicBindMediaSession };

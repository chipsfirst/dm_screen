import { music, musicState, musicAudio, musicTrack, musicListName, musicListTracks, musicFmtTime, musicFmtBytes, MUSIC_ALL, MUSIC_MAX_BYTES } from './09-music-data.js';

/* Отрисовка плеера, плейлистов и треков. */
function musicRenderNow(){
  const box = document.getElementById('musicNow');
  if(!box) return;
  const tr = music.currentId ? musicTrack(music.currentId) : null;
  box.hidden = false;
  const title = document.getElementById('mnTitle');
  const sub = document.getElementById('mnSub');
  const art = document.getElementById('mnArt');
  const listEl = document.getElementById('mnList');
  const curEl = document.getElementById('mnCur');
  const durEl = document.getElementById('mnDur');
  const play = document.getElementById('mnPlay');
  const seek = document.getElementById('mnSeek');
  if(listEl) listEl.textContent = musicListName(music.currentList);
  if(!tr){
    box.classList.add('is-empty');
    if(title) title.textContent = 'Ничего не играет';
    if(sub) sub.textContent = 'Выберите трек из очереди ниже';
    if(art) art.textContent = '♪';
    if(curEl) curEl.textContent = '0:00';
    if(durEl) durEl.textContent = '0:00';
    if(play){ const html = gi('play'); if(play.innerHTML !== html) play.innerHTML = html; play.title = 'Играть'; play.setAttribute('aria-label', 'Играть'); }
    if(seek){ seek.disabled = true; seek.style.setProperty('--p', '0%'); if(document.activeElement !== seek && !musicState.mnSeeking) seek.value = 0; }
    return;
  }
  box.classList.remove('is-empty');
  if(title) title.textContent = tr.title;
  if(sub) sub.textContent = [tr.artist || 'Ширма мастера', musicListName(music.currentList)].filter(Boolean).join(' · ');
  if(art) art.textContent = (Array.from(String(tr.title || '♪').trim())[0] || '♪').toUpperCase();
  const dur = (musicAudio && isFinite(musicAudio.duration) && musicAudio.duration > 0) ? musicAudio.duration : (+tr.dur || 0);
  const cur = (musicAudio && isFinite(musicAudio.currentTime)) ? musicAudio.currentTime : 0;
  if(curEl) curEl.textContent = musicFmtTime(cur);
  if(durEl) durEl.textContent = dur ? musicFmtTime(dur) : '—';
  if(play){
    const playing = !!(musicAudio && !musicAudio.paused);
    const html = playing ? gi('pause') : gi('play');
    if(play.innerHTML !== html) play.innerHTML = html;
    play.title = playing ? 'Пауза' : 'Играть';
    play.setAttribute('aria-label', playing ? 'Пауза' : 'Играть');
  }
  if(seek){
    seek.disabled = !dur;
    const pct = dur ? Math.min(100, Math.max(0, cur / dur * 100)) : 0;
    seek.style.setProperty('--p', pct.toFixed(2) + '%');
    if(document.activeElement !== seek && !musicState.mnSeeking) seek.value = dur ? Math.round(cur / dur * 1000) : 0;
  }
}
function musicRenderBar(){
  const titleEl = document.getElementById('mbTitleText');
  const playBtn = document.getElementById('mbPlay');
  const muteBtn = document.getElementById('mbMute');
  const volEl = document.getElementById('mbVol');
  const tr = music.currentId ? musicTrack(music.currentId) : null;
  const bar = document.getElementById('musicBar');
  if(bar) bar.classList.toggle('is-empty', !Object.keys(music.tracks).length);
  if(titleEl) titleEl.textContent = tr ? tr.title : (Object.keys(music.tracks).length ? 'Выберите трек' : 'Нет треков');
  if(playBtn){
    const playing = !!(tr && musicAudio && !musicAudio.paused);
    playBtn.innerHTML = playing ? gi('pause') : gi('play');
    playBtn.title = playing ? 'Пауза (Ctrl+Space)' : 'Играть (Ctrl+Space)';
    playBtn.setAttribute('aria-label', playing ? 'Пауза' : 'Играть');
  }
  if(muteBtn) muteBtn.classList.toggle('is-off', music.muted || music.volume === 0);
  if(volEl && document.activeElement !== volEl) volEl.value = Math.round(music.volume*100);
  if(titleEl && document.getElementById('mbTitle')) document.getElementById('mbTitle').title = tr ? ('Играет: '+tr.title+' — открыть музыку') : 'Открыть вкладку «Музыка»';
}
function musicRenderLists(){
  const el = document.getElementById('musicLists');
  if(!el) return;
  const items = [{ id:MUSIC_ALL, name:'Все треки', n:Object.keys(music.tracks).length }]
    .concat(music.lists.map(l=>({ id:l.id, name:l.name, n:l.trackIds.length })));
  el.innerHTML = items.map(it=>
    '<button class="music-list'+(music.currentList===it.id?' active':'')+'" data-mlist="'+escapeHtml(it.id)+'" title="'+escapeHtml(it.name)+'">'
    + '<span class="gi" data-gi="'+(it.id===MUSIC_ALL?'music':'note')+'"></span>'
    + '<span class="music-list-name">'+escapeHtml(it.name)+'</span>'
    + '<span class="music-list-n">'+it.n+'</span>'
    + '</button>'
  ).join('');
  hydrateIcons(el);
}
function musicRenderTracks(){
  const el = document.getElementById('musicTracks');
  if(!el) return;
  const source = musicListTracks(music.currentList);
  const q = musicState.query.trim().toLowerCase();
  const list = q ? source.filter(tr => ((tr.title||'')+' '+(tr.artist||'')).toLowerCase().includes(q)) : source;
  const all = music.currentList === MUSIC_ALL;
  const titleEl = document.getElementById('musicListTitle');
  const countEl = document.getElementById('musicListCount');
  const delBtn = document.getElementById('musicDelete');
  const renBtn = document.getElementById('musicRename');
  const addBtn = document.getElementById('musicAddFromLib');
  if(titleEl) titleEl.textContent = musicListName(music.currentList);
  if(countEl){
    const total = list.reduce((s,t)=> s + (+t.dur||0), 0);
    countEl.textContent = q ? (list.length + ' из ' + source.length) : (list.length ? (list.length + ' · ' + (total ? musicFmtTime(total) : '—')) : 'пусто');
  }
  if(delBtn) delBtn.disabled = all;
  if(renBtn) renBtn.disabled = all;
  if(addBtn) addBtn.disabled = all;
  if(!list.length){
    if(q){
      el.innerHTML = '<div class="music-empty">Ничего не найдено по запросу «'+escapeHtml(musicState.query.trim())+'».</div>';
      return;
    }
    el.innerHTML = '<div class="music-empty">'
      + '<b class="me-title">' + (all ? 'Музыка пока не добавлена' : 'В этом плейлисте пусто') + '</b>'
      + '<p>' + (all
        ? 'Добавьте аудиофайлы — они хранятся локально и никуда не отправляются. До '+Math.round(MUSIC_MAX_BYTES/1024/1024)+' МБ на файл.'
        : 'Выберите готовые треки из библиотеки или перетащите файлы в список.') + '</p>'
      + '<div class="music-empty-actions">'
      + (all
        ? '<button type="button" class="btn-primary" data-music-empty="import">Добавить треки</button>'
        : '<button type="button" class="btn-primary" data-music-empty="lib">＋ Из библиотеки</button><button type="button" data-music-empty="import">Загрузить файлы</button>')
      + '</div></div>';
    return;
  }
  el.innerHTML = list.map((tr, i)=>{
    const isCur = tr.id === music.currentId;
    const isPlaying = isCur && !!(musicAudio && !musicAudio.paused);
    return '<div class="music-track'+(isCur?' playing':'')+(tr.missing?' missing':'')+'" data-mid="'+escapeHtml(tr.id)+'">'
    + '<span class="mt-grip" draggable="true" title="Перетащите, чтобы изменить порядок">⋮⋮</span>'
    + '<button type="button" class="mt-idx" title="'+(isPlaying?'Пауза':'Играть')+'" aria-label="'+(isPlaying?'Пауза':'Играть')+'">'+(isCur?(isPlaying?gi('pause'):gi('play')):(i+1))+'</button>'
    + '<span class="mt-main"><div class="mt-name">'+escapeHtml(tr.title)+'</div>'
    + '<div class="mt-sub">'+escapeHtml(tr.missing ? 'файла нет на этом устройстве' : (tr.artist || (all?'Библиотека':'Плейлист')))+'</div></span>'
    + '<span class="mt-dur">'+(tr.dur?musicFmtTime(tr.dur):'—')+'</span>'
    + '<span class="mt-acts">'
    + (all?'':'<button class="mt-btn" data-mact="remove" title="Убрать из плейлиста">✕</button>')
    + '<button class="mt-btn del" data-mact="delete" title="Удалить файл">'+gi('trash')+'</button>'
    + '</span></div>';
  }).join('');
}
/* Поиск по трекам */
(function musicSearchInit(){
  const inp = document.getElementById('musicSearch');
  if(!inp) return;
  inp.addEventListener('input', ()=>{
    musicState.query = inp.value.trim();
    musicRenderTracks();
  });
})();

function musicUpdateStorage(force){
  const el = document.getElementById('musicStorage');
  if(!el) return;
  const now = Date.now();
  if(!force && now - musicState.storageAt < 5000) return;
  musicState.storageAt = now;
  const size = Object.keys(music.tracks).reduce((s,id)=> s + (+music.tracks[id].size||0), 0);
  el.textContent = size ? ('Аудио: '+musicFmtBytes(size)) : 'Локально, без интернета';
  try{
    if(navigator.storage && navigator.storage.estimate){
      navigator.storage.estimate().then(est=>{
        if(!est || !est.quota) return;
        const free = Math.max(0, est.quota - (est.usage||0));
        if(free < 500*1024*1024) el.textContent = 'Мало места: свободно '+musicFmtBytes(free);
      }).catch(()=>{});
    }
  }catch(e){}
}
function musicRenderAll(){
  musicRenderBar();
  musicRenderNow();
  musicRenderLists();
  musicRenderTracks();
  musicUpdateStorage();
}

Object.assign(window, {
  musicRenderNow, musicRenderBar, musicRenderTracks, musicRenderAll
});
export { musicRenderNow, musicRenderBar, musicRenderLists, musicRenderTracks, musicUpdateStorage, musicRenderAll };

import { musicRenderNow, musicRenderBar, musicRenderTracks, musicRenderAll } from './09-music-ui.js';
import { musicAddFiles, musicMoveTrack, musicProbeLoadedDurations, musicRemoveFromList, musicDeleteTrack, musicNewList, musicRenameList, musicDeleteList, musicRenderPick, musicPickAddSelected, musicMarkMissing } from './09-music-library.js';
import { musicApplyVolume, musicSetVolume, musicToggleMute, musicPlay, musicToggle, musicNext, musicPrev, musicStop, musicBindMediaSession } from './09-music-player.js';
import { MUSIC_ALL, music, musicState, musicAudio, musicLoad, musicSave, musicMetaSnapshot, musicMetaRestore, musicTrack, musicListTracks, musicFmtTime, musicFilesWord, musicFmtBytes, musicBuildQueue } from './09-music-data.js';
function musicInit(){
  musicLoad();
  const volEl = document.getElementById('mbVol');
  if(volEl) volEl.value = Math.round(music.volume*100);
  const shEl = document.getElementById('musicShuffle');
  if(shEl) shEl.checked = music.shuffle;
  const rpEl = document.getElementById('musicRepeat');
  if(rpEl) rpEl.value = music.repeat;
  musicApplyVolume();
  musicRenderAll();
  musicBindMediaSession();
  musicMarkMissing().then(()=> musicProbeLoadedDurations());
}

(function bindMusic(){
  const on = (id, ev, fn)=>{
    const el = document.getElementById(id);
    if(el) el.addEventListener(ev, fn);
  };

  on('mbPrev','click', musicPrev);
  on('mbPlay','click', musicToggle);
  on('mbNext','click', ()=> musicNext(false));
  on('mbMute','click', musicToggleMute);
  on('mbTitle','click', ()=> showTab('music'));
  on('mbVol','input', ()=>{
    const v = document.getElementById('mbVol');
    musicSetVolume(v ? (+v.value||0)/100 : 0);
  });

  on('musicImport','click', ()=>{ const f = document.getElementById('musicFileInput'); if(f) f.click(); });
  on('musicFileInput','change', e=>{
    musicAddFiles(e.target.files);
    e.target.value = '';
  });
  on('musicNewList','click', musicNewList);
  on('musicPlayAll','click', ()=>{
    const list = musicListTracks(music.currentList);
    if(!list.length){ toast('В плейлисте нет треков'); return; }
    musicBuildQueue(music.currentList, null);
    if(music.queue.length) musicPlay(music.queue[0], music.currentList);
  });
  on('musicShuffle','change', e=>{
    music.shuffle = !!e.target.checked;
    musicBuildQueue(music.currentList, music.currentId);
    musicSave();
    toast(music.shuffle ? 'Треки перемешаны' : 'Треки по порядку');
  });
  on('musicRepeat','change', e=>{ music.repeat = e.target.value; musicSave(); });
  on('musicRename','click', musicRenameList);
  on('musicDelete','click', musicDeleteList);
  on('musicAddFromLib','click', ()=>{
    if(music.currentList === MUSIC_ALL){ toast('Выберите плейлист слева'); return; }
    musicState.pickSelection = new Set();
    const s = document.getElementById('musicPickSearch');
    if(s) s.value = '';
    musicRenderPick();
    openModal(document.getElementById('musicPickModal'), document.getElementById('musicAddFromLib'));
  });

  const listsEl = document.getElementById('musicLists');
  if(listsEl) listsEl.addEventListener('click', e=>{
    const b = e.target && e.target.closest ? e.target.closest('[data-mlist]') : null;
    if(!b) return;
    music.currentList = b.dataset.mlist;
    musicSave(); musicRenderAll();
  });
  const tracksEl = document.getElementById('musicTracks');
  if(tracksEl) tracksEl.addEventListener('click', e=>{
    const emptyBtn = e.target && e.target.closest ? e.target.closest('[data-music-empty]') : null;
    if(emptyBtn){
      if(emptyBtn.dataset.musicEmpty === 'import') document.getElementById('musicImport')?.click();
      else if(emptyBtn.dataset.musicEmpty === 'lib') document.getElementById('musicAddFromLib')?.click();
      return;
    }
    const act = e.target && e.target.closest ? e.target.closest('[data-mact]') : null;
    const row = e.target && e.target.closest ? e.target.closest('[data-mid]') : null;
    if(!row) return;
    const id = row.dataset.mid;
    if(act){
      if(act.dataset.mact === 'remove') musicRemoveFromList(id);
      else if(act.dataset.mact === 'delete') musicDeleteTrack(id);
      return;
    }
    if(id === music.currentId){ musicToggle(); return; }
    musicPlay(id, music.currentList);
  });
  if(tracksEl){
    let dragId = null;
    const clearMarks = ()=>{
      tracksEl.querySelectorAll('.drop-before,.drop-after,.dragging').forEach(el=> el.classList.remove('drop-before','drop-after','dragging'));
    };
    tracksEl.addEventListener('dragstart', e=>{
      const grip = e.target.closest ? e.target.closest('.mt-grip') : null;
      const row = grip ? grip.closest('.music-track[data-mid]') : null;
      if(!row) return;
      dragId = row.dataset.mid;
      row.classList.add('dragging');
      if(e.dataTransfer){
        e.dataTransfer.effectAllowed = 'move';
        try{ e.dataTransfer.setData('text/plain', dragId); }catch(err){}
      }
    });
    tracksEl.addEventListener('dragover', e=>{
      if(!dragId) return;
      const row = e.target.closest ? e.target.closest('.music-track[data-mid]') : null;
      if(!row || row.dataset.mid === dragId) return;
      e.preventDefault();
      if(e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const after = (e.clientY - row.getBoundingClientRect().top) > row.getBoundingClientRect().height/2;
      tracksEl.querySelectorAll('.drop-before,.drop-after').forEach(el=> el.classList.remove('drop-before','drop-after'));
      row.classList.add(after ? 'drop-after' : 'drop-before');
    });
    tracksEl.addEventListener('dragleave', e=>{
      const row = e.target.closest ? e.target.closest('.music-track[data-mid]') : null;
      if(row) row.classList.remove('drop-before','drop-after');
    });
    tracksEl.addEventListener('drop', e=>{
      if(!dragId) return;
      e.preventDefault();
      const row = e.target.closest ? e.target.closest('.music-track[data-mid]') : null;
      if(row){
        const after = (e.clientY - row.getBoundingClientRect().top) > row.getBoundingClientRect().height/2;
        musicMoveTrack(dragId, row.dataset.mid, after);
      }
      dragId = null;
      clearMarks();
    });
    tracksEl.addEventListener('dragend', ()=>{ dragId = null; clearMarks(); });
  }

  const viewMusic = document.getElementById('view-music');
  const musicMainEl = document.querySelector('.music-main');
  if(viewMusic){
    viewMusic.addEventListener('dragover', e=>{
      if(!e.dataTransfer) return;
      e.preventDefault();
      if(musicMainEl) musicMainEl.classList.add('dragover');
    });
    viewMusic.addEventListener('dragleave', ()=>{ if(musicMainEl) musicMainEl.classList.remove('dragover'); });
    viewMusic.addEventListener('drop', e=>{
      e.preventDefault();
      if(musicMainEl) musicMainEl.classList.remove('dragover');
      const files = e.dataTransfer && e.dataTransfer.files;
      if(files && files.length) musicAddFiles(files);
    });
  }

  const pickModal = document.getElementById('musicPickModal');
  if(pickModal){
    on('musicPickClose','click', ()=> closeModal(pickModal));
    pickModal.addEventListener('click', e=>{ if(e.target === pickModal) closeModal(pickModal); });
    on('musicPickSearch','input', musicRenderPick);
    on('musicPickAdd','click', musicPickAddSelected);
    const pickList = document.getElementById('musicPickList');
    if(pickList) pickList.addEventListener('change', e=>{
      const cb = e.target && e.target.closest ? e.target.closest('[data-mpick]') : null;
      if(!cb) return;
      if(cb.checked) musicState.pickSelection.add(cb.dataset.mpick);
      else musicState.pickSelection.delete(cb.dataset.mpick);
    });
  }

  if(musicAudio){
    musicAudio.addEventListener('play', ()=> { musicRenderBar(); musicRenderNow(); musicRenderTracks(); });
    musicAudio.addEventListener('pause', ()=> { musicRenderBar(); musicRenderNow(); musicRenderTracks(); });
    musicAudio.addEventListener('timeupdate', musicRenderNow);
    musicAudio.addEventListener('loadedmetadata', ()=>{
      const tr = music.currentId ? musicTrack(music.currentId) : null;
      const d = musicAudio.duration;
      if(tr && isFinite(d) && d > 0 && Math.abs((+tr.dur||0) - d) > 0.01){
        tr.dur = d; musicSave(); musicRenderTracks();
      }
      musicRenderNow();
    });
    musicAudio.addEventListener('durationchange', musicRenderNow);
    musicAudio.addEventListener('ended', ()=>{
      if(music.repeat === 'one'){
        try{ musicAudio.currentTime = 0; }catch(e){}
        const p = musicAudio.play();
        if(p && p.catch) p.catch(()=>{});
        return;
      }
      musicNext(true);
    });
  }

  const mnPlay = document.getElementById('mnPlay');
  if(mnPlay) mnPlay.addEventListener('click', ()=> musicToggle());
  const mnPrev = document.getElementById('mnPrev');
  if(mnPrev) mnPrev.addEventListener('click', musicPrev);
  const mnNext = document.getElementById('mnNext');
  if(mnNext) mnNext.addEventListener('click', ()=> musicNext(false));
  const mnStop = document.getElementById('mnStop');
  if(mnStop) mnStop.addEventListener('click', ()=>{
    musicStop();
    music.currentId = null;
    musicSave(); musicRenderAll();
  });
  const mnSeek = document.getElementById('mnSeek');
  if(mnSeek){
    const seekTo = ()=>{
      const tr = music.currentId ? musicTrack(music.currentId) : null;
      const dur = (musicAudio && isFinite(musicAudio.duration) && musicAudio.duration > 0) ? musicAudio.duration : (tr ? (+tr.dur || 0) : 0);
      if(!dur) return;
      const pos = (+mnSeek.value / 1000) * dur;
      mnSeek.style.setProperty('--p', (mnSeek.value / 10).toFixed(2) + '%');
      if(musicAudio) { try{ musicAudio.currentTime = pos; }catch(e){} }
      const curEl = document.getElementById('mnCur');
      if(curEl) curEl.textContent = musicFmtTime(pos);
    };
    mnSeek.addEventListener('input', ()=>{ musicState.mnSeeking = true; seekTo(); });
    mnSeek.addEventListener('change', ()=>{ musicState.mnSeeking = false; seekTo(); });
    mnSeek.addEventListener('pointerup', ()=>{ musicState.mnSeeking = false; });
  }

  document.addEventListener('keydown', e=>{
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if(tag==='input' || tag==='textarea' || tag==='select' || (e.target && e.target.isContentEditable)) return;
    const ctrl = e.ctrlKey && !e.altKey && !e.metaKey;
    if(!ctrl) return;
    const code = e.code || '';
    if(!e.shiftKey && (code === 'Space' || e.key === ' ')){
      e.preventDefault();
      musicToggle();
    } else if(e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || code === 'ArrowLeft' || code === 'ArrowRight')){
      e.preventDefault();
      if(e.key === 'ArrowLeft' || code === 'ArrowLeft') musicPrev(); else musicNext(false);
    } else if(!e.shiftKey && (code === 'KeyM' || e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь')){
      e.preventDefault();
      musicToggleMute();
    }
  });
})();

window.musicInit = musicInit;
window.musicMetaSnapshot = musicMetaSnapshot;
window.musicMetaRestore = musicMetaRestore;
window.musicFmtTime = musicFmtTime;
window.musicFilesWord = musicFilesWord;

window.musicFmtBytes = musicFmtBytes;

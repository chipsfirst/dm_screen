/* Отрисовка списка сессий, выбор и создание. */
import { updateSessionEmpty } from './12-sessions-core.js';
import { sessionQuery, applySavedFolds } from './12-sessions-list.js';
import { localIsoDate, sessionDate, sessionMonthLabel, sessionPlain, sessionTaskStats } from './12-sessions-model.js';
import { sessionSavedLabel, scheduleSaveSessions, findSession, ensureSessions, persistSessions } from './12-sessions-storage.js';
import { hydrateSessionHtml, hydrateSessionImages, ensureTaskDeleteButtons } from './12-sessions-html.js';
import { callSessionHook } from './12-sessions-hooks.js';
function renderSessionsList(){
  const box=document.getElementById('sessionsList');
  if(!box) return;
  const q=sessionQuery();
  const list=sessions.filter(s=>{
    if(!q) return true;
    return ((s.title||'')+' '+sessionPlain(s)).toLowerCase().replace(/ё/g,'е').includes(q);
  }).sort((a,b)=>{
    const da=String(a.date||''), db=String(b.date||'');
    if(da!==db) return db.localeCompare(da);
    const ua=a.updated||a.created||0, ub=b.updated||b.created||0;
    return ub-ua;
  });
  if(!sessions.length){ box.innerHTML='<div class="hint" style="padding:8px">Нет сессий</div>'; return; }
  if(!list.length){ box.innerHTML='<div class="hint" style="padding:8px">Ничего не найдено</div>'; return; }
  let html='', lastGroup=null;
  list.forEach(s=>{
    const st=sessionTaskStats(s);
    const group=sessionMonthLabel(s);
    if(group!==lastGroup){
      lastGroup=group;
      html+=`<div class="si-group">${escapeHtml(group)}</div>`;
    }
    html+=`<div class="session-item ${s.id===activeSessionId?'active':''}" data-sid="${s.id}">
      <span class="si-tab">${escapeHtml(sessionDate(s))}${st.total ? ` · ${st.done}/${st.total}` : ''}</span>
      <div class="si-title">${escapeHtml(s.title||'Без названия')}</div>
      <div class="si-excerpt">${escapeHtml(sessionPlain(s).slice(0,90)||'Пустая сессия')}</div>
    </div>`;
  });
  box.innerHTML=html;
  box.querySelectorAll('[data-sid]').forEach(el=> el.addEventListener('click', ()=> selectSession(el.dataset.sid)));
}

function activateSession(id){
  activeSessionId=id;
  window.ShiraStore.setText('shirma_session_last_v1', id);
}
function selectSession(id){
  const s=findSession(id); if(!s) return;
  if(activeSessionId && activeSessionId!==id){
    if(window.ShiraRun && typeof window.ShiraRun.remember==='function') window.ShiraRun.remember();
    const prev=findSession(activeSessionId);
    if(prev){ prev.html=document.getElementById('sessionEditor')?.innerHTML.replace(/\u200b/g,'') || prev.html; callSessionHook('pushVersion', prev, 'Перед переключением'); }
  }
  activateSession(id);
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value = s.title||'';
  if(ed){ ed.innerHTML = hydrateSessionHtml(s.html||''); applySavedFolds(s); ensureTaskDeleteButtons(ed); hydrateSessionImages(ed); }
  const sv=document.getElementById('sessionSaved');
  if(sv) sv.textContent = s.updated ? sessionSavedLabel(s.updated) : '';
  renderSessionsList();
  if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  if(typeof renderSessionLinks==='function') callSessionHook('renderLinks', );
  if(window.ShiraRun && typeof window.ShiraRun.open==='function') window.ShiraRun.open();
}
function openSessionById(id){
  showTab('sessions');
  ensureSessions().then(()=> selectSession(id));
}
function newSession(silent, opts){
  const o=opts||{};
  const now=Date.now();
  const s={ id:'s'+now.toString(36)+Math.random().toString(36).slice(2,6),
    title:o.title || ('Сессия '+new Date(now).toLocaleDateString('ru-RU')),
    html:o.html||'', links:[], updated:now, status:'plan', folds:[],
    date:localIsoDate(now) };
  sessions.unshift(s);
  persistSessions();
  activateSession(s.id);
  const reader=document.getElementById('sessionReader');
  if(reader) reader.hidden=true;
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value=s.title;
  if(ed){ ed.innerHTML=s.html||''; applySavedFolds(s); ensureTaskDeleteButtons(ed); hydrateSessionImages(ed); }
  const sv=document.getElementById('sessionSaved'); if(sv) sv.textContent=sessionSavedLabel(now);
  renderSessionsList();
  if(typeof renderSessionLinks==='function') callSessionHook('renderLinks', );
  if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  const sw=document.querySelector('.sessions-wrap');
  if(sw && window.matchMedia && window.matchMedia('(max-width:820px)').matches && !sw.classList.contains('list-collapsed')){
    document.getElementById('sessionsListToggle')?.click();
  }
  if(!silent){ scheduleSaveSessions(); }
}

export { renderSessionsList, selectSession, openSessionById, newSession };

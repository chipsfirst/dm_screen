/* Отрисовка списка сессий, выбор и создание. */
import { updateSessionEmpty, updateHistoryButtons } from './12-sessions-core.js';
import { updateSessionMeta, sessionQuery, updateSessionStats, applySavedFolds, updateStatusBtn, updateSessionTagOptions } from './12-sessions-list.js';
import { localIsoDate, sessionDate, sessionStatusOf, sessionStatusLabel, sessionMonthLabel, sessionPlain, sessionTaskStats, sessionTags } from './12-sessions-model.js';
import { sessionSavedLabel, scheduleSaveSessions, findSession, ensureSessions, persistSessions } from './12-sessions-storage.js';
import { hydrateSessionHtml, hydrateSessionImages, ensureTaskDeleteButtons } from './12-sessions-html.js';
import { renderSessionRail } from './12-sessions-rail.js';
import { callSessionHook } from './12-sessions-hooks.js';
function renderSessionsList(){
  const box=document.getElementById('sessionsList');
  if(!box) return;
  updateSessionTagOptions();
  const q=sessionQuery();
  const list=sessions.filter(s=>{
    const st=sessionStatusOf(s);
    if(sessionFilter!=='all' && st!==sessionFilter) return false;
    if(sessionTagFilterValue && !sessionTags(s).includes(sessionTagFilterValue)) return false;
    if(!q) return true;
    return ((s.title||'')+' '+sessionPlain(s)).toLowerCase().replace(/ё/g,'е').includes(q);
  }).sort((a,b)=>{
    const da=String(a.date||''), db=String(b.date||'');
    if(da!==db) return sessionSortNewest ? db.localeCompare(da) : da.localeCompare(db);
    const ua=a.updated||a.created||0, ub=b.updated||b.created||0;
    return sessionSortNewest ? ub-ua : ua-ub;
  });
  if(!sessions.length){ box.innerHTML='<div class="hint" style="padding:8px">Нет сессий</div>'; return; }
  if(!list.length){ box.innerHTML='<div class="hint" style="padding:8px">Ничего не найдено</div>'; return; }
  let html='', lastGroup=null;
  list.forEach(s=>{
    const st=sessionTaskStats(s);
    const status=sessionStatusOf(s);
    const group=sessionMonthLabel(s);
    if(group!==lastGroup){
      lastGroup=group;
      html+=`<div class="si-group">${escapeHtml(group)}</div>`;
    }
    html+=`<div class="session-item ${s.id===activeSessionId?'active':''}" data-sid="${s.id}">
      <div class="si-title">${escapeHtml(s.title||'Без названия')}</div>
      <div class="si-meta">
        <span class="si-date">${escapeHtml(sessionDate(s))}</span>
        ${st.total ? `<span class="si-progress">${st.done}/${st.total}</span>` : ''}
        ${status!=='plan' ? `<span class="si-status">${sessionStatusLabel(status)}</span>` : ''}
      </div>
      <div class="si-excerpt">${escapeHtml(sessionPlain(s).slice(0,90)||'Пустая сессия')}</div>
      ${sessionTags(s).length ? `<div class="si-tags">${sessionTags(s).map(t=>`<span class="si-tag" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    </div>`;
  });
  box.innerHTML=html;
  box.querySelectorAll('[data-sid]').forEach(el=> el.addEventListener('click', ()=> selectSession(el.dataset.sid)));
}

function selectSession(id){
  const s=findSession(id); if(!s) return;
  if(activeSessionId && activeSessionId!==id){
    const prev=findSession(activeSessionId);
    if(prev){ prev.html=document.getElementById('sessionEditor')?.innerHTML.replace(/\u200b/g,'') || prev.html; callSessionHook('pushVersion', prev, 'Перед переключением'); }
  }
  activeSessionId=id;
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value = s.title||'';
  if(ed){ ed.innerHTML = hydrateSessionHtml(s.html||''); applySavedFolds(s); ensureTaskDeleteButtons(ed); hydrateSessionImages(ed); }
  const sv=document.getElementById('sessionSaved');
  if(sv) sv.textContent = s.updated ? sessionSavedLabel(s.updated) : '';
  renderSessionsList();
  updateSessionStats();
  updateStatusBtn();
  updateSessionMeta();
  if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  if(typeof updateHistoryButtons==='function') updateHistoryButtons();
  if(typeof renderSessionLinks==='function') callSessionHook('renderLinks', );
  if(typeof renderSessionRail==='function') renderSessionRail();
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
  activeSessionId=s.id;
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value=s.title;
  if(ed){ ed.innerHTML=s.html||''; applySavedFolds(s); ensureTaskDeleteButtons(ed); hydrateSessionImages(ed); }
  const sv=document.getElementById('sessionSaved'); if(sv) sv.textContent=sessionSavedLabel(now);
  renderSessionsList();
  if(typeof renderSessionLinks==='function') callSessionHook('renderLinks', );
  if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  updateSessionMeta();
  if(typeof renderSessionRail==='function') renderSessionRail();
  const sw=document.querySelector('.sessions-wrap');
  if(sw && window.matchMedia && window.matchMedia('(max-width:820px)').matches && !sw.classList.contains('list-collapsed')){
    document.getElementById('sessionsListToggle')?.click();
  }
  if(!silent){ scheduleSaveSessions(); }
}

export { renderSessionsList, selectSession, openSessionById, newSession };

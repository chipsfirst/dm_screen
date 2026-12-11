import { sessionPlain, sessionVersionTime } from './12-sessions-model.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
import { callSessionHook } from './12-sessions-hooks.js';
/* История версий сессии. */
function pushSessionVersion(s, reason){
  if(!s) return;
  const html=s.html||'';
  if(!html.trim()) return;
  if(!Array.isArray(s.versions)) s.versions=[];
  const title=s.title||'';
  const last=s.versions[0];
  if(last && (last.html||'')===html && (last.title||'')===title) return;
  s.versions.unshift({ html, title, at:Date.now(), reason:reason||'Изменение' });
  s.versions=s.versions.slice(0,20);
}
function renderSessionHistory(){
  const list=document.getElementById('sessionHistoryList');
  if(!list) return;
  const s=findSession(activeSessionId);
  if(!s || !Array.isArray(s.versions) || !s.versions.length){
    list.innerHTML='<div class="sh-empty">Пока нет сохранённых версий. Снимок создаётся автоматически при работе и завершении сессии.</div>';
    return;
  }
  list.innerHTML=s.versions.map((v,i)=>{
    const preview=sessionPlain({html:v.html||''}).slice(0,110)||'Пустая версия';
    return `<div class="sh-row">
      <div class="sh-main"><b>${escapeHtml(v.reason||'Версия')}</b><small>${escapeHtml(sessionVersionTime(v.at))} · ${escapeHtml(preview)}</small></div>
      <button type="button" data-version-restore="${i}">Вернуть</button>
    </div>`;
  }).join('');
}
function openSessionHistory(){
  renderSessionHistory();
  const modal=document.getElementById('sessionHistoryModal');
  if(modal) openModal(modal, document.getElementById('sessionHistoryBtn'));
}
async function restoreSessionVersion(index){
  const s=findSession(activeSessionId);
  if(!s || !Array.isArray(s.versions) || !s.versions[index]) return;
  const src=s.versions[index];
  if(!src) return;
  const modal=document.getElementById('sessionHistoryModal');
  if(modal) closeModal(modal);
  if(!(await uiConfirm('Вернуть эту версию? Текущий текст будет заменён.'))){ openSessionHistory(); return; }
  pushSessionVersion(s,'Перед восстановлением');
  s.html=(typeof sanitizeSessionHtml==='function') ? sanitizeSessionHtml(src.html||'') : (src.html||'');
  s.title=src.title||s.title;
  s.updated=Date.now();
  callSessionHook('selectSession', s.id);
  scheduleSaveSessions();
  toast('Версия восстановлена');
}

export { pushSessionVersion, renderSessionHistory, openSessionHistory, restoreSessionVersion };

/* Правая панель сессии: шаги и прокрутка. */
import { updateSessionEmpty, updateHistoryButtons } from './12-sessions-core.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
let sessionRailTimer=0;
function scheduleSessionRail(){
  clearTimeout(sessionRailTimer);
  sessionRailTimer=setTimeout(()=>{ if(typeof renderSessionRail==='function') renderSessionRail(); }, 180);
}
function syncSessionEdit(){
  const ed=document.getElementById('sessionEditor');
  const s=findSession(activeSessionId);
  if(!ed || !s) return;
  s.html=ed.innerHTML.replace(/\u200b/g,'');
  s.updated=Date.now();
  scheduleSaveSessions();
  updateSessionEmpty();
  updateHistoryButtons();
  scheduleSessionRail();
}

function renderSessionRail(){
  const body=document.getElementById('sessionRailBody');
  if(!body) return;
  const s=findSession(activeSessionId);
  if(!s){ body.innerHTML='<div class="sr-empty">Сессия не выбрана</div>'; return; }
  const ed=document.getElementById('sessionEditor');
  const heads=ed ? [...ed.querySelectorAll('h1,h2,h3')] : [];
  const tasks=ed ? [...ed.querySelectorAll('.org-task')] : [];
  let html='';
  html+='<div class="sr-section"><span class="sr-title">Структура</span>';
  html+=heads.length ? heads.map((h,i)=>`<button type="button" class="sr-row" data-rail-head="${i}" style="padding-left:${5+(+h.tagName[1]-1)*9}px">${escapeHtml((h.textContent||'Без названия').trim().slice(0,60)||'Без названия')}</button>`).join('') : '<div class="sr-empty">Заголовков пока нет</div>';
  html+='</div>';
  html+='<div class="sr-section"><span class="sr-title">Открытые шаги</span>';
  const open=tasks.map((t,i)=>({t,i})).filter(x=>{ const cb=x.t.querySelector('input[type=checkbox]'); return cb && !(cb.checked||cb.hasAttribute('checked')); });
  html+=open.length ? open.map(x=>`<div class="sr-row task" data-rail-task-row="${x.i}"><input type="checkbox" class="sr-check" data-rail-task="${x.i}"><span class="sr-task-text">${escapeHtml((x.t.textContent||'').trim().slice(0,70)||'Шаг')}<button type="button" class="sr-carry" data-rail-carry="${x.i}" title="Перенести этот шаг в новую сессию">→</button></span></div>`).join('') : '<div class="sr-empty">Все шаги закрыты</div>';
  html+='</div>';
  const cards=(s.links||[]).map(id=>findBlock(id)).filter(Boolean);
  html+='<div class="sr-section"><span class="sr-title">Карточки</span>';
  html+=cards.length ? `<div class="sr-chips">${cards.map(b=>`<button type="button" class="sr-chip" data-rail-card="${b.id}">${escapeHtml(b.title||'Карточка')}</button>`).join('')}</div>` : '<button type="button" class="sr-row" data-rail-link="1">＋ Связать карточки</button>';
  html+='</div>';
  /** @type {{sid:string,title:string,text:string}|null} */
  let next=null;
  sessions.forEach(ss=>{
    if(next || ss.id===s.id) return;
    const d=document.createElement('div'); d.innerHTML=ss.html||'';
    const t=[...d.querySelectorAll('.org-task')].find(x=>{ const cb=x.querySelector('input[type=checkbox]'); return cb && !(cb.checked||cb.hasAttribute('checked')); });
    if(t) next={sid:ss.id, title:ss.title||'Сессия', text:(t.textContent||'').trim()};
  });
  html+='<div class="sr-section"><span class="sr-title">Дальше</span>';
  html+=next ? `<button type="button" class="sr-row" data-rail-next="${next.sid}">${escapeHtml(next.text||'Открытый шаг')}<small>${escapeHtml(next.title)}</small></button>` : '<div class="sr-empty">Нет открытых шагов в других сессиях</div>';
  html+='</div>';
  body.innerHTML=html;
}
function railScrollTo(selector,index){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const el=[...ed.querySelectorAll(selector)][index]; if(!el) return;
  el.scrollIntoView({block:'center',behavior:'smooth'});
  ed.focus();
}

/* ── поиск и замена в документе ── */



export { scheduleSessionRail, syncSessionEdit, renderSessionRail, railScrollTo, sessionRailTimer };

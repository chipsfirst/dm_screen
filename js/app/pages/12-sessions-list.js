import { insertHtmlAtCaret } from './12-sessions-core.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
import { applySessionFolds, ensureTaskDeleteButtons } from './12-sessions-html.js';
import { localIsoDate, sessionStatusOf, sessionStatusLabel, sessionModeOf, sessionTaskStats, sessionTags } from './12-sessions-model.js';
import { syncSessionEdit, renderSessionRail } from './12-sessions-rail.js';
import { callSessionHook } from './12-sessions-hooks.js';

/* Список сессий, хранение и выбор. */
function toggleSessionFold(h){
  if(!h) return;
  h.classList.toggle('org-closed');
  applySessionFolds();
  saveSessionFolds();
}
function ensureEditorCaret(ed){
  const sel=window.getSelection();
  let inside=false;
  if(sel && sel.rangeCount){ inside=ed.contains(sel.getRangeAt(0).commonAncestorContainer); }
  if(!inside){
    const r=document.createRange(); r.selectNodeContents(ed); r.collapse(false);
    sel.removeAllRanges(); sel.addRange(r);
  }
}
function renderSessionOutline(){
  const panel=document.getElementById('sessionOutlinePanel');
  const ed=document.getElementById('sessionEditor');
  if(!panel || !ed) return;
  const heads=[...ed.querySelectorAll('h1,h2,h3')];
  panel.innerHTML = heads.length ? heads.map((h,i)=>{
    const lvl=+h.tagName[1];
    const text=(h.textContent||'').replace(/\s+/g,' ').trim().slice(0,70) || 'Без названия';
    return `<button type="button" data-outline-i="${i}" style="padding-left:${8+(lvl-1)*12}px">${escapeHtml(text)}</button>`;
  }).join('') : '<span class="menu-caption">Нет заголовков</span>';
  panel.querySelectorAll('[data-outline-i]').forEach(btn=> btn.addEventListener('click', ()=>{
    const list=[...ed.querySelectorAll('h1,h2,h3')];
    const h=list[+btn.dataset.outlineI];
    if(h){ h.scrollIntoView({block:'center', behavior:'smooth'}); ed.focus(); }
  }));
  let agenda='';
  sessions.forEach(ss=>{
    const d=document.createElement('div'); d.innerHTML=ss.html||'';
    const todos=[...d.querySelectorAll('h1[data-todo="TODO"],h2[data-todo="TODO"],h3[data-todo="TODO"]')].map(h=>(h.textContent||'').trim()).filter(Boolean);
    const tasks=[...d.querySelectorAll('.org-task')].filter(t=>{
      const cb=t.querySelector('input[type=checkbox]');
      return cb && !(cb.checked || cb.hasAttribute('checked'));
    }).map(t=>(t.textContent||'').trim()).filter(Boolean);
    if(!todos.length && !tasks.length) return;
    agenda+='<span class="menu-caption">'+escapeHtml(ss.title||'Сессия')+'</span>';
    todos.slice(0,8).forEach(t=> agenda+='<button type="button" data-agenda-sid="'+ss.id+'">TODO · '+escapeHtml(t)+'</button>');
    tasks.slice(0,12).forEach(t=> agenda+='<button type="button" data-agenda-sid="'+ss.id+'">☐ '+escapeHtml(t.slice(0,70))+'</button>');
  });
  if(agenda) panel.innerHTML += '<span class="menu-caption">Открытые шаги</span>'+agenda;
  panel.querySelectorAll('[data-agenda-sid]').forEach(btn=> btn.addEventListener('click', ()=>{
    const wrap=panel.closest('.menu-wrap'); if(wrap) wrap.classList.remove('open');
    callSessionHook('selectSession', btn.dataset.agendaSid);
  }));
}
function applySessionMode(){
  const s=findSession(activeSessionId);
  const mode=sessionModeOf(s);
  const wrap=document.querySelector('.sessions-wrap');
  if(wrap){ wrap.classList.toggle('mode-play',mode==='play'); wrap.classList.toggle('mode-recap',mode==='recap'); }
  document.querySelectorAll('[data-smode]').forEach(b=> b.setAttribute('aria-pressed', b.dataset.smode===mode?'true':'false'));
}
function setSessionMode(mode){
  const s=findSession(activeSessionId); if(!s) return;
  s.mode=['play','recap'].includes(mode)?mode:'prep';
  s.updated=Date.now();
  scheduleSaveSessions();
  applySessionMode();
}
function sessionParticipants(s){
  return ((s && s.links)||[]).map(id=> (typeof findBlock==='function' ? findBlock(id) : null)).filter(b=> b && b.type==='pc');
}
function updateSessionMeta(){
  const s=findSession(activeSessionId);
  const dateEl=document.getElementById('sessionDate');
  if(dateEl) dateEl.value = s ? (s.date || localIsoDate(s.created||Date.now())) : '';
  const st=sessionStatusOf(s);
  document.querySelectorAll('[data-sstatus]').forEach(b=> b.setAttribute('aria-pressed', b.dataset.sstatus===st ? 'true' : 'false'));
  const parts=document.getElementById('sessionParticipants');
  if(parts){
    const pcs=sessionParticipants(s);
    parts.innerHTML = pcs.length
      ? pcs.map(b=>`<button type="button" class="sm-chip pc" data-meta-card="${b.id}" title="${escapeHtml(b.title||'')}">${escapeHtml(b.title||'Персонаж')}</button>`).join('')
      : '<button type="button" class="sm-chip" data-meta-link="1">＋ Участники</button>';
  }
  const tags=document.getElementById('sessionMetaTags');
  if(tags){
    const list=sessionTags(s);
    tags.innerHTML = list.map(t=>`<button type="button" class="sm-chip tag" data-meta-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`).join('');
  }
  applySessionMode();
}
function setSessionStatus(status){
  const s=findSession(activeSessionId); if(!s) return;
  const next=['plan','play','done'].includes(status) ? status : 'plan';
  if(next===sessionStatusOf(s)) return;
  if(next==='done'){
    callSessionHook('pushVersion', s, 'Завершение сессии');
    s.snapshot={ html:s.html||'', title:s.title||'', at:Date.now() };
  }
  s.status=next;
  s.updated=Date.now();
  scheduleSaveSessions();
  updateStatusBtn();
  updateSessionMeta();
  callSessionHook('renderList');
}
function sessionQuery(){ const el=document.getElementById('sessionSearch'); return el ? String(el.value||'').trim().toLowerCase().replace(/ё/g,'е') : ''; }
function updateSessionStats(){
  const el=document.getElementById('sessionStats');
  if(!el) return;
  const s=findSession(activeSessionId);
  const st=sessionTaskStats(s);
  el.textContent = st.total ? (st.done+'/'+st.total+' шагов') : '';
  if(typeof renderSessionRail==='function') renderSessionRail();
}
function saveSessionFolds(){
  const ed=document.getElementById('sessionEditor'); const s=findSession(activeSessionId);
  if(!ed || !s) return;
  const closed=[];
  [...ed.querySelectorAll('h1,h2,h3')].forEach((h,i)=>{ if(h.classList.contains('org-closed')) closed.push(i); });
  s.folds=closed;
  s.updated=Date.now();
  scheduleSaveSessions();
}
function applySavedFolds(s){
  const ed=document.getElementById('sessionEditor');
  if(!ed || !s || !Array.isArray(s.folds) || !s.folds.length) return;
  const heads=[...ed.querySelectorAll('h1,h2,h3')];
  s.folds.forEach(i=>{ if(heads[i]) heads[i].classList.add('org-closed'); });
  applySessionFolds();
}
function deleteSessionTask(task){
  const ed=document.getElementById('sessionEditor');
  if(!ed || !task) return;
  const sel=window.getSelection();
  const parent=task.parentNode;
  const next=task.nextElementSibling;
  const prev=task.previousElementSibling;
  const after=task.nextSibling;
  const neighbour=(next && next.classList && next.classList.contains('org-task')) ? next
    : (prev && prev.classList && prev.classList.contains('org-task')) ? prev : null;
  task.remove();
  let target=null;
  if(neighbour){
    target=neighbour.querySelector('.org-task-text');
  } else {
    const p=document.createElement('p');
    p.appendChild(document.createElement('br'));
    if(parent && after && after.parentNode===parent) parent.insertBefore(p, after);
    else if(parent) parent.appendChild(p);
    else ed.appendChild(p);
    target=p;
  }
  if(target && sel){
    const r=document.createRange();
    if(target.tagName==='P'){ r.selectNodeContents(target); r.collapse(true); }
    else if(neighbour===prev){ r.selectNodeContents(target); r.collapse(false); }
    else { r.selectNodeContents(target); r.collapse(true); }
    sel.removeAllRanges(); sel.addRange(r);
  }
  syncSessionEdit();
  updateSessionStats();
}
function updateStatusBtn(){
  const btn=document.getElementById('sessionStatusBtn');
  if(!btn) return;
  const s=findSession(activeSessionId);
  btn.textContent='Статус: '+sessionStatusLabel(sessionStatusOf(s));
  const rb=document.getElementById('sessionRestore');
  if(rb){
    rb.hidden=!(s && s.snapshot && s.snapshot.html!=null);
    if(!rb.hidden){
      const at=s.snapshot.at ? new Date(s.snapshot.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}) : '';
      rb.textContent='↺ Вернуть снимок'+(at?' '+at:'');
    }
  }
}
function toggleSessionStatus(){
  const s=findSession(activeSessionId); if(!s) return;
  setSessionStatus(sessionStatusOf(s)==='done' ? 'plan' : 'done');
}
function duplicateSession(){
  const s=findSession(activeSessionId); if(!s) return;
  callSessionHook('newSession', true,{ title:(s.title||'Сессия')+' (копия)', html:s.html||'' });
  callSessionHook('renderList');
}
function carryOverTasks(){
  const s=findSession(activeSessionId); if(!s) return;
  callSessionHook('pushVersion', s, 'Перед переносом в следующую сессию');
  const d=document.createElement('div'); d.innerHTML=s.html||'';
  const esc=(v)=>String(v==null?'':v).replace(/[&<>"]/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
  const allTasks=[...d.querySelectorAll('.org-task')];
  const doneCount=allTasks.filter(t=>{
    const cb=t.querySelector('.org-check');
    return cb && (cb.checked || cb.hasAttribute('checked'));
  }).length;
  const open=allTasks.filter(t=>{
    const cb=t.querySelector('.org-check');
    return cb && !(cb.checked || cb.hasAttribute('checked'));
  });
  const secrets=[...d.querySelectorAll('details.sess-secret')].filter(det => det.getAttribute('data-revealed') !== '1')
    .map(det => {
      let html = det.outerHTML;
      if(!/org-secret-done/.test(html)){
        html = html.replace(/<\/summary>/i, '</summary><label class="sess-secret-state" contenteditable="false"><input type="checkbox" class="org-secret-done" contenteditable="false"> вскрыто</label>');
      }
      return html;
    });
  const parts=[
    '<h1>Следующая сессия</h1>',
    '<h2>Итоги прошлой сессии</h2>',
    `<p>«${esc(s.title||'Сессия')}»: выполнено шагов — ${doneCount} из ${allTasks.length}; невскрытых секретов — ${secrets.length}.</p>`
  ];
  if(open.length){
    parts.push('<h2>Открытые шаги</h2>');
    open.forEach(t=>parts.push(t.outerHTML));
  } else {
    parts.push('<h2>Открытые шаги</h2><p>Незакрытых шагов не осталось.</p>');
  }
  if(secrets.length){
    parts.push('<h2>Невскрытые секреты</h2>');
    secrets.forEach(x=>parts.push(x));
  } else {
    parts.push('<h2>Невскрытые секреты</h2><p>Все секреты вскрыты.</p>');
  }
  callSessionHook('newSession', true,{ title:'Следующая сессия', html:parts.join('') });
  callSessionHook('renderList');
  toast(`Перенесено: шагов ${open.length}, секретов ${secrets.length}`);
}
function insertSessionTemplate(kind){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const T={
    scene:'<h2>Сцена</h2><p>Где и когда:</p><p>Кто участвует:</p><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Отыграть сцену</span></div>',
    npc:'<h2>НПС</h2><p>Имя и роль:</p><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Чего хочет</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Чего боится</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Секрет</span></div>',
    treasure:'<h2>Сокровище</h2><p>Что нашли и сколько:</p><p>Кому достанется:</p>',
    summary:'<h2>Итоги</h2><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Что изменилось в мире</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Что перенести на следующий раз</span></div>',
    split:'<div class="sess-split"><div class="sess-col sess-players"><h3>Знают игроки</h3><p>Напишите, что известно группе.</p></div><div class="sess-col sess-gm"><h3>Знает только мастер</h3><p>Тайны, которые ещё не раскрыты.</p></div></div>'
  };
  const html=T[kind]; if(!html) return;
  ed.focus(); ensureEditorCaret(ed); if(!insertHtmlAtCaret(html)) return;
  ensureTaskDeleteButtons(ed);
  if(typeof syncSessionEdit==='function') syncSessionEdit();
}
function allSessionTags(){
  const set=new Set();
  sessions.forEach(s=> sessionTags(s).forEach(t=>set.add(t)));
  return [...set].sort((a,b)=>a.localeCompare(b,'ru'));
}
function updateSessionTagOptions(){
  const sel=document.getElementById('sessionTagFilter');
  if(!sel) return;
  const tags=allSessionTags();
  const cur=sel.value||sessionTagFilterValue||'';
  sel.innerHTML='<option value="">Все теги</option>'+tags.map(t=>`<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');
  if(tags.includes(cur)) sel.value=cur;
  else { sel.value=''; sessionTagFilterValue=''; }
}
export { toggleSessionFold, ensureEditorCaret, renderSessionOutline, applySessionMode, setSessionMode, sessionParticipants, updateSessionMeta, setSessionStatus, sessionQuery, updateSessionStats, saveSessionFolds, applySavedFolds, deleteSessionTask, updateStatusBtn, toggleSessionStatus, duplicateSession, carryOverTasks, insertSessionTemplate, allSessionTags, updateSessionTagOptions };

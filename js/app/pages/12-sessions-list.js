import { insertHtmlAtCaret } from './12-sessions-core.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
import { applySessionFolds, ensureTaskDeleteButtons } from './12-sessions-html.js';
import { syncSessionEdit } from './12-sessions-rail.js';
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
function sessionQuery(){ const el=document.getElementById('sessionSearch'); return el ? String(el.value||'').trim().toLowerCase().replace(/ё/g,'е') : ''; }
function updateSessionStats(){}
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
export { toggleSessionFold, ensureEditorCaret, sessionQuery, updateSessionStats, saveSessionFolds, applySavedFolds, deleteSessionTask, insertSessionTemplate };

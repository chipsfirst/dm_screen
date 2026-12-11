/* Org-операции сессий: шаги, заголовки, TODO и перемещение разделов. */
import { insertHtmlAtCaret } from './12-sessions-core.js';
import { isSessionHeading } from './12-sessions-html.js';
import { ensureEditorCaret } from './12-sessions-list.js';
import { scheduleSessionRail, syncSessionEdit } from './12-sessions-rail.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
function insertSessionTask(text){
  const ed = document.getElementById('sessionEditor'); if(!ed) return;
  ed.focus(); ensureEditorCaret(ed);
  const sel = window.getSelection();
  let node = sel && sel.rangeCount ? sel.anchorNode : null;
  if(node && node.nodeType === 3) node = node.parentNode;
  const block = node && node.closest ? node.closest('h1,h2,h3,p,li,blockquote,pre,.org-task') : null;
  const task = document.createElement('div');
  task.className = 'org-task';
  task.innerHTML = '<span class="org-task-grip" contenteditable="false" draggable="true" aria-hidden="true" title="Перетащить шаг">⠿</span><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">' + escapeHtml(text || '') + '</span><button type="button" class="org-task-del" contenteditable="false" aria-label="Удалить шаг" title="Удалить шаг"></button>';
  let placed = false;
  if(block && block !== ed && ed.contains(block)){
    block.after(task);
    placed = true;
  } else {
    const tmp = 'tk' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    task.setAttribute('data-tmp', tmp);
    if(insertHtmlAtCaret(task.outerHTML)) placed = true;
  }
  if(!placed) return;
  const finalTask = task.isConnected ? task : ed.querySelector('.org-task[data-tmp]');
  if(!finalTask) return;
  finalTask.removeAttribute('data-tmp');
  const txt = finalTask.querySelector('.org-task-text');
  if(txt){
    const r = document.createRange(); r.selectNodeContents(txt); r.collapse(false);
    const s2 = window.getSelection(); s2.removeAllRanges(); s2.addRange(r);
  }
  if(typeof syncSessionEdit === 'function') syncSessionEdit();
}

function cycleSessionHeading(){
  const ed = document.getElementById('sessionEditor'); if(!ed) return;
  const sel = window.getSelection(); if(!sel || !sel.rangeCount) return;
  let n = sel.anchorNode; if(n && n.nodeType === 3) n = n.parentNode;
  if(!n || !ed.contains(n)) return;
  if(n.closest && n.closest('.org-task')) return;
  const block = n.closest('h1,h2,h3,p,div,li');
  if(!block || block === ed){
    try{ document.execCommand('formatBlock', false, 'h1'); }catch(e){}
    return;
  }
  const tag = block.tagName.toLowerCase();
  const next = tag === 'h1' ? 'h2' : tag === 'h2' ? 'h3' : tag === 'h3' ? 'p' : 'h1';
  try{ document.execCommand('formatBlock', false, next); }catch(e){}
}

function cycleHeadingTodo(h){
  if(!h) return;
  const order = ['TODO', 'WAIT', 'DONE', ''];
  const cur = h.getAttribute('data-todo') || '';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  if(next) h.setAttribute('data-todo', next); else h.removeAttribute('data-todo');
  const s = findSession(activeSessionId);
  if(s){
    s.html = document.getElementById('sessionEditor').innerHTML.replace(/\u200b/g, '');
    s.updated = Date.now();
    scheduleSaveSessions();
    scheduleSessionRail();
  }
}

function currentHeading(){
  const ed = document.getElementById('sessionEditor'); if(!ed) return null;
  const sel = window.getSelection(); if(!sel || !sel.rangeCount) return null;
  let n = sel.anchorNode; if(n && n.nodeType === 3) n = n.parentNode;
  const h = n && n.closest ? n.closest('h1,h2,h3') : null;
  return h && ed.contains(h) ? h : null;
}

function caretAtTaskEdge(task, edge){
  if(!task) return false;
  const txt = task.querySelector('.org-task-text');
  if(!txt) return false;
  const sel = window.getSelection();
  if(!sel || !sel.rangeCount || !sel.isCollapsed) return false;
  const r = sel.getRangeAt(0);
  if(!task.contains(r.startContainer)) return false;
  const before = document.createRange();
  before.selectNodeContents(txt);
  before.setEnd(r.startContainer, r.startOffset);
  if(edge === 'start') return before.toString() === '';
  const after = document.createRange();
  after.selectNodeContents(txt);
  after.setStart(r.startContainer, r.startOffset);
  return after.toString() === '';
}

function headingSectionNodes(h){
  const lvl = +h.tagName[1];
  const out = [h];
  let n = h.nextElementSibling;
  while(n && !(isSessionHeading(n) && +n.tagName[1] <= lvl)){ out.push(n); n = n.nextElementSibling; }
  return out;
}

function moveCurrentHeading(dir){
  const h = currentHeading(); if(!h) return false;
  const nodes = headingSectionNodes(h);
  if(dir < 0){
    let prev = h.previousElementSibling;
    while(prev && !isSessionHeading(prev)) prev = prev.previousElementSibling;
    if(!prev) return false;
    nodes.forEach(n => prev.before(n));
  } else {
    const sec = nodes[nodes.length - 1];
    let next = sec.nextElementSibling;
    while(next && !isSessionHeading(next)) next = next.nextElementSibling;
    if(!next) return false;
    const nextNodes = headingSectionNodes(next);
    const last = nextNodes[nextNodes.length - 1];
    nodes.forEach(n => last.after(n));
  }
  return true;
}


export { insertSessionTask, cycleSessionHeading, cycleHeadingTodo, currentHeading, caretAtTaskEdge, headingSectionNodes, moveCurrentHeading };

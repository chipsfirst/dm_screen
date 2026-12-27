/* ═══ Сессии: клавиатура и отметки в редакторе шагов ═══ */
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
import { scheduleSessionRail } from './12-sessions-rail.js';
import { toggleSessionFold, updateSessionStats, deleteSessionTask } from './12-sessions-list.js';
import { insertSessionTask, cycleSessionHeading, cycleHeadingTodo, currentHeading, caretAtTaskEdge, moveCurrentHeading } from './12-sessions-org.js';
import { ensureTaskDeleteButtons } from './12-sessions-html.js';

function bindSessionEditorKeys(ed){
  ed.addEventListener('keydown', e=>{
    if(e.key!=='Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
    const sel=window.getSelection();
    if(!sel || !sel.rangeCount) return;
    let n=sel.anchorNode;
    if(n && n.nodeType===3) n=n.parentNode;
    const h=n && n.closest ? n.closest('h1,h2,h3') : null;
    if(h && ed.contains(h)){
      e.preventDefault();
      toggleSessionFold(h);
    }
  });
  ed.addEventListener('keydown', e=>{
    const hNow=currentHeading();
    if((e.key==='Backspace' || e.key==='Delete') && !e.ctrlKey && !e.metaKey && !e.altKey){
      const sel=window.getSelection();
      if(sel && sel.rangeCount && sel.isCollapsed){
        let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
        const task=n && n.closest ? n.closest('.org-task') : null;
        if(task && ed.contains(task)){
          const txt=task.querySelector('.org-task-text');
          const empty=!txt || !txt.textContent.trim();
          if(empty || (e.key==='Backspace' && caretAtTaskEdge(task,'start')) || (e.key==='Delete' && caretAtTaskEdge(task,'end'))){
            e.preventDefault();
            deleteSessionTask(task);
            return;
          }
        }
      }
    }
    if(e.shiftKey && !e.altKey && e.key==='Enter' && hNow){
      e.preventDefault(); cycleHeadingTodo(hNow); return;
    }
    if(e.ctrlKey && e.key==='Enter'){
      const sel=window.getSelection();
      if(sel && sel.rangeCount){
        let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
        const task=n && n.closest ? n.closest('.org-task') : null;
        const cb=task ? task.querySelector('input[type=checkbox]') : null;
        if(cb){ e.preventDefault(); cb.click(); return; }
      }
    }
    if(e.altKey && (e.key==='ArrowUp' || e.key==='ArrowDown')){
      e.preventDefault();
      moveCurrentHeading(e.key==='ArrowUp' ? -1 : 1);
      return;
    }
    if(e.altKey && (e.key==='ArrowLeft' || e.key==='ArrowRight')){
      if(!hNow) return;
      e.preventDefault();
      const levels=['h1','h2','h3'];
      const i=levels.indexOf(hNow.tagName.toLowerCase());
      if(i<0) return;
      const next=levels[Math.max(0, Math.min(levels.length-1, i + (e.key==='ArrowRight' ? 1 : -1)))];
      try{ document.execCommand('formatBlock', false, next); }catch(err){}
      return;
    }
    if(e.altKey && e.key==='Enter'){
      e.preventDefault();
      if(e.shiftKey) insertSessionTask('Новый шаг');
      else { cycleSessionHeading(); scheduleSessionRail(); }
      return;
    }
    if(e.key==='Enter' && !e.shiftKey && !e.altKey){
      const sel=window.getSelection();
      if(!sel || !sel.rangeCount) return;
      let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
      const task=n && n.closest ? n.closest('.org-task') : null;
      if(!task || !ed.contains(task)){
        const block=n && n.closest ? n.closest('p,div') : null;
        const safeBlock=block && ed.contains(block) && !(block.tagName==='DIV' && block.className) && !block.querySelector('input,button,details,table');
        if(!safeBlock) return;
        e.preventDefault();
        const range=sel.getRangeAt(0);
        const after=range.cloneRange();
        after.setStart(range.endContainer, range.endOffset);
        after.setEnd(block, block.childNodes.length);
        const frag=after.extractContents();
        const np=document.createElement('p');
        np.appendChild(frag);
        if(!np.textContent.trim() && !np.querySelector('br,img')) np.appendChild(document.createElement('br'));
        block.after(np);
        if(!block.textContent.trim() && !block.querySelector('br,img')) block.appendChild(document.createElement('br'));
        const nr=document.createRange(); nr.setStart(np,0); nr.collapse(true);
        sel.removeAllRanges(); sel.addRange(nr);
        ed.dispatchEvent(new Event('input',{bubbles:true}));
        return;
      }
      e.preventDefault();
      const nt=task.cloneNode(true);
      nt.querySelectorAll('input').forEach(cb=>{ cb.checked=false; cb.removeAttribute('checked'); });
      const txt=nt.querySelector('.org-task-text');
      if(txt) txt.textContent='\u200b';
      task.after(nt);
      ensureTaskDeleteButtons(ed);
      if(txt){
        const r=document.createRange(); r.selectNodeContents(txt); r.collapse(false);
        sel.removeAllRanges(); sel.addRange(r);
      }
    }
  });
  ed.addEventListener('change', e=>{
    const sec=e.target && e.target.closest ? e.target.closest('.org-secret-done') : null;
    if(sec){
      sec.toggleAttribute('checked', sec.checked);
      const det=sec.closest('.sess-secret');
      if(det) det.setAttribute('data-revealed', sec.checked ? '1' : '0');
      const sess=findSession(activeSessionId);
      if(sess){ sess.html=ed.innerHTML.replace(/\u200b/g,''); sess.updated=Date.now(); scheduleSaveSessions(); }
      return;
    }
    const cb=e.target && e.target.closest ? e.target.closest('.org-check') : null;
    if(!cb) return;
    cb.toggleAttribute('checked', cb.checked);
    const s=findSession(activeSessionId);
    if(s){ s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); updateSessionStats(); }
  });
  document.getElementById('sessionTaskBtn')?.addEventListener('click', ()=>{
    insertSessionTask('Новый шаг');
    const box=document.querySelector('.sessions-editor');
    if(box?.classList.contains('format-open')){
      box.classList.remove('format-open');
      document.getElementById('sessionFormatBtn')?.setAttribute('aria-expanded','false');
    }
  });
}

export { bindSessionEditorKeys };

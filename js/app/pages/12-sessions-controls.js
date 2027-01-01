import { updateSessionEmpty } from './12-sessions-core.js';
import { callSessionHook } from './12-sessions-hooks.js';
import { rollSessionDiceButton, renderSessionMobList, insertMobStatblock } from './12-sessions-blocks.js';
import { exportSessionMd } from './12-sessions-export.js';
import { bindSessionFind } from './12-sessions-find.js';
import { ensureTaskDeleteButtons, wrapLooseSessionText } from './12-sessions-html.js';
import { renderSessionsList, selectSession, newSession } from './12-sessions-list-ui.js';
import { toggleSessionFold, deleteSessionTask } from './12-sessions-list.js';
import { bindSessionEditorKeys } from './12-sessions-editor-keys.js';
import { syncSessionEdit } from './12-sessions-rail.js';
import { scheduleSaveSessions, findSession, persistSessions } from './12-sessions-storage.js';
import { bindSessionUX } from './12-sessions-ux.js';
import { bindSessionRailMobile } from './12-sessions-rail-mobile.js';
/* Привязки панели управления сессией. */
function bindSessionControls(){
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  const delBtn=document.getElementById('sessionDelete');
  const newBtn=document.getElementById('sessionNew');
  if(newBtn) newBtn.addEventListener('click', ()=> newSession());
  const searchEl=document.getElementById('sessionSearch');
  if(searchEl) searchEl.addEventListener('input', renderSessionsList);
  if(titleEl) titleEl.addEventListener('input', ()=>{
    const s=findSession(activeSessionId); if(!s) return;
    s.title=titleEl.value; s.updated=Date.now(); scheduleSaveSessions(); renderSessionsList();
  });
  if(ed) ed.addEventListener('focus', ()=>{
    if(!ed.childNodes.length){
      ed.innerHTML='<p><br></p>';
      const r=document.createRange();
      r.setStart(ed.firstChild,0); r.collapse(true);
      const sel=window.getSelection();
      if(sel){ sel.removeAllRanges(); sel.addRange(r); }
    }
  });
  if(ed) ed.addEventListener('input', ()=>{
    wrapLooseSessionText(ed);
    const s=findSession(activeSessionId); if(!s) return;
    s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions();
    ensureTaskDeleteButtons(ed);
    if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  });
  if(ed){
    let dragTask=null;
    ed.addEventListener('dragstart', e=>{
      const grip=e.target.closest && e.target.closest('.org-task-grip');
      if(!grip){ return; }
      dragTask=grip.closest('.org-task');
      if(!dragTask){ return; }
      dragTask.classList.add('dragging');
      try{ e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain','org-task'); }catch(err){}
    });
    ed.addEventListener('dragover', e=>{
      if(!dragTask) return;
      const over=e.target.closest && e.target.closest('.org-task');
      if(!over || over===dragTask) return;
      e.preventDefault();
      ed.querySelectorAll('.org-task.drag-over-top,.org-task.drag-over-bottom').forEach(t=> t.classList.remove('drag-over-top','drag-over-bottom'));
      const r=over.getBoundingClientRect();
      over.classList.add(e.clientY > r.top + r.height/2 ? 'drag-over-bottom' : 'drag-over-top');
    });
    ed.addEventListener('drop', e=>{
      if(!dragTask) return;
      const over=e.target.closest && e.target.closest('.org-task');
      if(!over || over===dragTask) return;
      e.preventDefault();
      const r=over.getBoundingClientRect();
      if(e.clientY > r.top + r.height/2) over.after(dragTask); else over.before(dragTask);
      dragTask.classList.remove('dragging');
      ed.querySelectorAll('.org-task.drag-over-top,.org-task.drag-over-bottom').forEach(t=> t.classList.remove('drag-over-top','drag-over-bottom'));
      dragTask=null;
      syncSessionEdit();
    });
    ed.addEventListener('dragend', ()=>{
      if(dragTask) dragTask.classList.remove('dragging');
      ed.querySelectorAll('.org-task.drag-over-top,.org-task.drag-over-bottom').forEach(t=> t.classList.remove('drag-over-top','drag-over-bottom'));
      dragTask=null;
    });
    ed.addEventListener('click', e=>{
      const dice=e.target.closest && e.target.closest('[data-dice]');
      if(dice){ e.preventDefault(); rollSessionDiceButton(dice); return; }
      const del=e.target.closest && e.target.closest('.org-task-del');
      if(del){
        e.preventDefault();
        const task=del.closest('.org-task');
        if(task) deleteSessionTask(task);
        return;
      }
      const cb=e.target.closest && e.target.closest('.org-check');
      if(cb){
        setTimeout(()=>{
          cb.toggleAttribute('checked', cb.checked);
          const sess=findSession(activeSessionId);
          if(sess){ sess.html=ed.innerHTML.replace(/\u200b/g,''); sess.updated=Date.now(); scheduleSaveSessions(); }
        }, 0);
        return;
      }
      const h=e.target.closest && e.target.closest('h1,h2,h3');
      if(!h || !ed.contains(h)) return;
      const r=h.getBoundingClientRect();
      if(e.clientX - r.left > 20) return;
      e.preventDefault();
      toggleSessionFold(h);
    });
    bindSessionEditorKeys(ed);
  }
  const listToggle=document.getElementById('sessionsListToggle');
  const sessWrap=document.querySelector('.sessions-wrap');
  if(listToggle && sessWrap){
    const narrow=()=> !!(window.matchMedia && window.matchMedia('(max-width:820px)').matches);
    const applyList=(collapsed)=>{
      sessWrap.classList.toggle('list-collapsed', !!collapsed);
      sessWrap.classList.toggle('list-open', !collapsed);
      listToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      listToggle.classList.toggle('is-collapsed', !!collapsed);
    };
    // На десктопе список всегда открыт: старое сохранённое «свёрнуто» больше не прячет его.
    applyList(narrow());
    listToggle.addEventListener('click', ()=>{
      if(!narrow()){ applyList(false); return; }
      applyList(!sessWrap.classList.contains('list-collapsed'));
    });
    const listEl=document.getElementById('sessionsList');
    if(listEl) listEl.addEventListener('click', e=>{
      if(!e.target.closest('.session-item')) return;
      if(narrow()) applyList(true);
    });
    if(window.matchMedia){
      const mq=window.matchMedia('(max-width:820px)');
      const onMq=()=> applyList(mq.matches);
      if(mq.addEventListener) mq.addEventListener('change', onMq);
    }
  }
  if(delBtn) delBtn.addEventListener('click', async ()=>{
    if(!activeSessionId) return;
    if(!(await uiConfirm('Удалить эту сессию?'))) return;
    pushUndo('удаление сессии');
    sessions = sessions.filter(s=>s.id!==activeSessionId);
    persistSessions();
    if(sessions.length){ selectSession(sessions[0].id); } else { activeSessionId=null; const sr=document.getElementById('sessionReader'); if(sr) sr.hidden=true; const t=document.getElementById('sessionTitle'); const e=document.getElementById('sessionEditor'); if(t)t.value=''; if(e)e.innerHTML=''; renderSessionsList(); }
  });
  const mdBtn=document.getElementById('sessionExportMd');
  if(mdBtn) mdBtn.addEventListener('click', exportSessionMd);

  bindSessionRailMobile(ed);
  document.getElementById('sessionMobClose')?.addEventListener('click', ()=> closeModal(document.getElementById('sessionMobModal')));
  document.getElementById('sessionMobModal')?.addEventListener('click', e=>{ if(e.target.id==='sessionMobModal') closeModal(e.target); });
  document.getElementById('sessionMobSearch')?.addEventListener('input', renderSessionMobList);
  document.getElementById('sessionMobList')?.addEventListener('click', e=>{
    const b=e.target.closest('[data-mob-pick]');
    if(b) insertMobStatblock(b.dataset.mobPick);
  });
  let linkTip=null;
  function hideLinkTip(){ if(linkTip){ linkTip.remove(); linkTip=null; } }
  document.addEventListener('mouseover', e=>{
    const a=e.target.closest ? e.target.closest('.sess-card-link[data-card-open]') : null;
    if(!a){ return; }
    const b=findBlock(a.getAttribute('data-card-open')); if(!b) return;
    hideLinkTip();
    linkTip=document.createElement('div');
    linkTip.className='sess-link-tip';
    linkTip.innerHTML='<b>'+escapeHtml(b.title||'Карточка')+'</b><small>'+escapeHtml(TYPE_LABEL[b.type]||'Карточка')+'</small>'+(blockSummary(b)?'<div>'+escapeHtml(blockSummary(b).slice(0,140))+'</div>':'');
    document.body.appendChild(linkTip);
    const r=a.getBoundingClientRect();
    const w=linkTip.offsetWidth||240, h=linkTip.offsetHeight||60;
    linkTip.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
    linkTip.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-h-8))+'px';
  });
  document.addEventListener('mouseout', e=>{
    if(e.target.closest && e.target.closest('.sess-card-link')) hideLinkTip();
  });
  document.getElementById('sessionEditor')?.addEventListener('scroll', hideLinkTip);
  bindSessionFind();
  callSessionHook('bindToolbar');
  if(typeof bindSessionUX==='function') bindSessionUX();
}

export { bindSessionControls };

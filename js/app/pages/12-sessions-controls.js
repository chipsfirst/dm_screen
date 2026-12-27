import { updateSessionEmpty, saveFile } from './12-sessions-core.js';
import { callSessionHook } from './12-sessions-hooks.js';
import { rollSessionDiceButton, renderSessionMobList, insertMobStatblock } from './12-sessions-blocks.js';
import { exportSessionMd, exportSessionPdf } from './12-sessions-export.js';
import { bindSessionFind } from './12-sessions-find.js';
import { pushSessionVersion, renderSessionHistory, openSessionHistory, restoreSessionVersion } from './12-sessions-history.js';
import { ensureTaskDeleteButtons, wrapLooseSessionText } from './12-sessions-html.js';
import { renderSessionsList, selectSession, newSession } from './12-sessions-list-ui.js';
import { toggleSessionFold, renderSessionOutline, setSessionMode, setSessionStatus, updateSessionStats, deleteSessionTask, toggleSessionStatus, duplicateSession, carryOverTasks, insertSessionTemplate } from './12-sessions-list.js';
import { bindSessionEditorKeys } from './12-sessions-editor-keys.js';
import { scheduleSessionRail, syncSessionEdit, renderSessionRail } from './12-sessions-rail.js';
import { scheduleSaveSessions, findSession, persistSessions } from './12-sessions-storage.js';
import { bindSessionUX } from './12-sessions-ux.js';
import { openSessLinks } from '../ui/17-sessions-ext.js';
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
  document.querySelectorAll('[data-session-tpl]').forEach(btn=> btn.addEventListener('click', ()=> insertSessionTemplate(btn.dataset.sessionTpl)));
  const sessListEl=document.getElementById('sessionsList');
  if(sessListEl && !sessListEl.dataset.tagBound){
    sessListEl.dataset.tagBound='1';
    sessListEl.addEventListener('click', e=>{
      const tag=e.target.closest('.si-tag');
      if(!tag) return;
      e.preventDefault(); e.stopPropagation();
      sessionTagFilterValue=tag.dataset.tag||'';
      const sel=document.getElementById('sessionTagFilter');
      if(sel) sel.value=sessionTagFilterValue;
      renderSessionsList();
    }, true);
  }
  document.getElementById('sessionStatusBtn')?.addEventListener('click', toggleSessionStatus);
  document.getElementById('sessionRead')?.addEventListener('click', ()=>{
    const wrap=document.querySelector('.sessions-wrap');
    if(!wrap) return;
    const on=!wrap.classList.contains('read-mode');
    wrap.classList.toggle('read-mode', on);
    ed.setAttribute('contenteditable', on ? 'false' : 'true');
    const btn=document.getElementById('sessionRead');
    if(btn) btn.textContent = on ? 'Редактирование' : 'Только чтение';
  });
  document.getElementById('sessionExportTxt')?.addEventListener('click', ()=>{
    const s=findSession(activeSessionId); if(!s) return;
    const text=(ed.innerText||'').replace(/\n{3,}/g,'\n\n').trim();
    const name=(s.title||'session').replace(/[\/\\:*?"<>|]+/g,'_').slice(0,80)+'.txt';
    if(typeof saveFile==='function') saveFile(name, text, 'text/plain');
  });
  document.getElementById('sessionDup')?.addEventListener('click', duplicateSession);
  document.getElementById('sessionCarry')?.addEventListener('click', carryOverTasks);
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
    scheduleSessionRail();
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
      syncSessionEdit(); updateSessionStats();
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
          if(sess){ sess.html=ed.innerHTML.replace(/\u200b/g,''); sess.updated=Date.now(); scheduleSaveSessions(); updateSessionStats(); }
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
    const KEY='shirma_sessions_list_collapsed';
    const applyList=(collapsed)=>{
      sessWrap.classList.toggle('list-collapsed', !!collapsed);
      sessWrap.classList.toggle('list-open', !collapsed);
      listToggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      listToggle.classList.toggle('is-collapsed', !!collapsed);
    };
    const narrow=()=> !!(window.matchMedia && window.matchMedia('(max-width:820px)').matches);
    let stored=null;
    try{ stored=ShiraStore.text(KEY); }catch(e){}
    applyList(narrow() ? true : stored==='1');
    listToggle.addEventListener('click', ()=>{
      const now=!sessWrap.classList.contains('list-collapsed');
      applyList(now);
      try{ ShiraStore.setText(KEY, now ? '1' : '0'); }catch(e){}
    });
    const listEl=document.getElementById('sessionsList');
    if(listEl) listEl.addEventListener('click', e=>{
      if(!e.target.closest('.session-item')) return;
      if(window.matchMedia && window.matchMedia('(max-width:820px)').matches) applyList(true);
    });
  }
  if(delBtn) delBtn.addEventListener('click', async ()=>{
    if(!activeSessionId) return;
    if(!(await uiConfirm('Удалить эту сессию?'))) return;
    pushUndo('удаление сессии');
    sessions = sessions.filter(s=>s.id!==activeSessionId);
    persistSessions();
    if(sessions.length){ selectSession(sessions[0].id); } else { activeSessionId=null; const t=document.getElementById('sessionTitle'); const e=document.getElementById('sessionEditor'); if(t)t.value=''; if(e)e.innerHTML=''; renderSessionsList(); }
  });
  const mdBtn=document.getElementById('sessionExportMd');
  const pdfBtn=document.getElementById('sessionExportPdf');
  if(mdBtn) mdBtn.addEventListener('click', exportSessionMd);
  if(pdfBtn) pdfBtn.addEventListener('click', exportSessionPdf);

  /* шапка: дата, статус, участники, теги и быстрые действия */
  document.getElementById('sessionDate')?.addEventListener('change', e=>{
    const s=findSession(activeSessionId); if(!s) return;
    s.date=e.target.value; s.updated=Date.now();
    scheduleSaveSessions(); renderSessionsList(); renderSessionRail();
  });
  document.querySelectorAll('[data-sstatus]').forEach(b=> b.addEventListener('click', ()=> setSessionStatus(b.dataset.sstatus)));
  document.querySelectorAll('[data-smode]').forEach(b=> b.addEventListener('click', ()=> setSessionMode(b.dataset.smode)));
  document.getElementById('sessionMeta')?.addEventListener('click', e=>{
    const card=e.target.closest('[data-meta-card]');
    if(card && typeof openLinkedBlock==='function'){ openLinkedBlock(card.dataset.metaCard); return; }
    if(e.target.closest('[data-meta-link]')){ document.querySelector('#sessionLinks [data-sess-link-edit]')?.click(); return; }
    const tag=e.target.closest('[data-meta-tag]');
    if(tag){ sessionTagFilterValue=tag.dataset.metaTag; const sel=document.getElementById('sessionTagFilter'); if(sel) sel.value=sessionTagFilterValue; renderSessionsList(); }
  });
  document.getElementById('sessionHistoryBtn')?.addEventListener('click', openSessionHistory);
  document.getElementById('sessionLinksMenuBtn')?.addEventListener('click', ()=>{ if(typeof openSessLinks==='function') openSessLinks('links'); });
  const formatBtn=document.getElementById('sessionFormatBtn');
  const sessionsEditorBox=document.querySelector('.sessions-editor');
  const metaToggle=document.getElementById('sessionMetaToggle');
  metaToggle?.addEventListener('click', e=>{
    e.stopPropagation();
    const hidden=!sessionsEditorBox?.classList.contains('meta-collapsed');
    sessionsEditorBox?.classList.toggle('meta-collapsed',hidden);
    metaToggle.setAttribute('aria-expanded', hidden ? 'false' : 'true');
  });
  formatBtn?.addEventListener('click', e=>{
    e.stopPropagation();
    const on=!sessionsEditorBox.classList.contains('format-open');
    sessionsEditorBox.classList.toggle('format-open',on);
    formatBtn.setAttribute('aria-expanded',on?'true':'false');
  });
  document.addEventListener('click', e=>{
    if(!sessionsEditorBox?.classList.contains('format-open')) return;
    if(e.target.closest('#sessionToolbar') || e.target.closest('#sessionFormatBtn')) return;
    sessionsEditorBox.classList.remove('format-open');
    formatBtn?.setAttribute('aria-expanded','false');
  });
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && sessionsEditorBox?.classList.contains('format-open')){
      sessionsEditorBox.classList.remove('format-open');
      formatBtn?.setAttribute('aria-expanded','false');
    }
  });
  document.getElementById('sessionVersionSave')?.addEventListener('click', ()=>{
    const s=findSession(activeSessionId); if(!s) return;
    s.html=document.getElementById('sessionEditor')?.innerHTML.replace(/\u200b/g,'') || s.html;
    pushSessionVersion(s,'Снимок вручную');
    renderSessionHistory();
    toast('Снимок сохранён');
  });
  document.getElementById('sessionHistoryClose')?.addEventListener('click', ()=> closeModal(document.getElementById('sessionHistoryModal')));
  document.getElementById('sessionHistoryModal')?.addEventListener('click', e=>{ if(e.target.id==='sessionHistoryModal') closeModal(e.target); });
  document.getElementById('sessionHistoryList')?.addEventListener('click', e=>{
    const b=e.target.closest('[data-version-restore]');
    if(b) restoreSessionVersion(+b.dataset.versionRestore);
  });

  /* фильтры списка */
  document.querySelectorAll('[data-sfilter]').forEach(b=> b.addEventListener('click', ()=>{
    sessionFilter=b.dataset.sfilter;
    document.querySelectorAll('[data-sfilter]').forEach(x=> x.setAttribute('aria-pressed', x===b ? 'true' : 'false'));
    renderSessionsList();
  }));
  document.getElementById('sessionTagFilter')?.addEventListener('change', e=>{
    sessionTagFilterValue=e.target.value||'';
    renderSessionsList();
  });
  document.getElementById('sessionSortBtn')?.addEventListener('click', e=>{
    sessionSortNewest=!sessionSortNewest;
    e.currentTarget.textContent=sessionSortNewest?'Сначала новые':'Сначала старые';
    renderSessionsList();
  });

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
  bindSessionOutline();
}

function bindSessionOutline(){
  const outlineBtn=document.getElementById('sessionOutlineBtn');
  if(outlineBtn) outlineBtn.addEventListener('click', renderSessionOutline);
  document.querySelectorAll('[data-org-fold]').forEach(btn=> btn.addEventListener('click', ()=>{
    const ed2=document.getElementById('sessionEditor'); if(!ed2) return;
    ed2.querySelectorAll('h1,h2,h3').forEach(h=>{
      const closed=h.classList.contains('org-closed');
      if(btn.dataset.orgFold==='all' && !closed) toggleSessionFold(h);
      if(btn.dataset.orgFold==='none' && closed) toggleSessionFold(h);
    });
  }));
}

/* ── помощники форматирования редактора сессий ── */

export { bindSessionControls, bindSessionOutline };

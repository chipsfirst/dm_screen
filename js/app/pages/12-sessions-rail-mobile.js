/* ═══ Сессии: панель сессии (rail) и мобильная строка команд ═══ */
import { ShiraStore } from '../core/00-storage.js';
import { carrySingleTask } from './12-sessions-blocks.js';
import { railScrollTo, syncSessionEdit } from './12-sessions-rail.js';
import { selectSession } from './12-sessions-list-ui.js';
import { updateSessionStats } from './12-sessions-list.js';
import { insertSessionTask } from './12-sessions-org.js';
import { openSessLinks } from '../ui/17-sessions-ext.js';

function bindSessionRailMobile(ed){
  /* панель сессии */
  const railBtn=document.getElementById('sessionRailBtn');
  const railClose=document.getElementById('sessionRailClose');
  const railWrap=document.querySelector('.sessions-wrap');
  const narrowRail=()=> !!(window.matchMedia && window.matchMedia('(max-width:1100px)').matches);
  function setRail(open){
    if(!railWrap) return;
    if(narrowRail()) railWrap.classList.toggle('rail-open',!!open);
    else {
      railWrap.classList.toggle('rail-collapsed',!open);
      try{ ShiraStore.setText('shirma_session_rail_collapsed', open?'0':'1'); }catch(err){}
    }
    if(railBtn) railBtn.setAttribute('aria-expanded', open?'true':'false');
  }
  let railCollapsed=false;
  try{ railCollapsed=ShiraStore.text('shirma_session_rail_collapsed')==='1'; }catch(err){}
  if(!narrowRail()) railWrap?.classList.toggle('rail-collapsed',railCollapsed);
  if(railBtn) railBtn.setAttribute('aria-expanded', narrowRail() ? 'false' : (railCollapsed ? 'false' : 'true'));
  const closeRailMobile=()=>{ if(narrowRail()) setRail(false); };
  railBtn?.addEventListener('click', ()=>{
    if(narrowRail()) setRail(!railWrap.classList.contains('rail-open'));
    else setRail(railWrap.classList.contains('rail-collapsed'));
  });
  railClose?.addEventListener('click', ()=> setRail(false));
  const railBody=document.getElementById('sessionRailBody');
  railBody?.addEventListener('click', e=>{
    const carry=e.target.closest('[data-rail-carry]');
    if(carry){ e.preventDefault(); e.stopPropagation(); carrySingleTask(+carry.dataset.railCarry); closeRailMobile(); return; }
    const head=e.target.closest('[data-rail-head]');
    if(head){ railScrollTo('h1,h2,h3',+head.dataset.railHead); closeRailMobile(); return; }
    const task=e.target.closest('[data-rail-task-row]');
    if(task && !e.target.closest('input')){ railScrollTo('.org-task',+task.dataset.railTaskRow); closeRailMobile(); return; }
    if(e.target.closest('[data-rail-link]')){ if(typeof openSessLinks==='function') openSessLinks('links'); closeRailMobile(); return; }
    const card=e.target.closest('[data-rail-card]');
    if(card && typeof openLinkedBlock==='function'){ openLinkedBlock(card.dataset.railCard); closeRailMobile(); return; }
    const next=e.target.closest('[data-rail-next]');
    if(next){ selectSession(next.dataset.railNext); closeRailMobile(); }
  });
  railBody?.addEventListener('change', e=>{
    const cb=e.target.closest('[data-rail-task]'); if(!cb) return;
    const ed2=document.getElementById('sessionEditor');
    const task=ed2 ? [...ed2.querySelectorAll('.org-task')][+cb.dataset.railTask] : null;
    const box=task ? task.querySelector('input[type=checkbox]') : null;
    if(box){ box.checked=cb.checked; box.toggleAttribute('checked',cb.checked); syncSessionEdit(); updateSessionStats(); }
  });

  const mobileBar=document.getElementById('sessionMobileBar');
  if(mobileBar && !mobileBar.dataset.bound){
    mobileBar.dataset.bound='1';
    const isMobile=()=> !!(window.matchMedia && window.matchMedia('(max-width:820px)').matches);
    const placeBar=()=>{
      const vv=window.visualViewport;
      const kb=vv ? Math.max(0, window.innerHeight-(vv.height+vv.offsetTop)) : 0;
      mobileBar.style.bottom=Math.max(92,kb+8)+'px';
    };
    const showBar=()=>{ if(!isMobile()) return; mobileBar.hidden=false; placeBar(); };
    const hideBar=()=>{ mobileBar.hidden=true; };
    ed.addEventListener('focus', showBar);
    ed.addEventListener('blur', ()=> setTimeout(()=>{ if(!mobileBar.contains(document.activeElement)) hideBar(); },80));
    if(window.visualViewport){ window.visualViewport.addEventListener('resize', placeBar); window.visualViewport.addEventListener('scroll', placeBar); }
    mobileBar.addEventListener('mousedown', e=>{ if(e.target.closest('button')) e.preventDefault(); });
    mobileBar.addEventListener('click', e=>{
      const b=e.target.closest('[data-mb]'); if(!b) return;
      const cmd=b.dataset.mb;
      ed.focus();
      if(cmd==='task') insertSessionTask('Новый шаг');
      else if(cmd==='commands') document.getElementById('sessionCmdBtn')?.click();
      else if(cmd==='h2'){ try{ document.execCommand('formatBlock', false, 'h2'); }catch(err){} syncSessionEdit(); }
      else { try{ document.execCommand(cmd, false, null); }catch(err){} syncSessionEdit(); }
    });
  }
}

export { bindSessionRailMobile };

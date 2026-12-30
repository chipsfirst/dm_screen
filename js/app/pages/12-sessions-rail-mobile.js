/* ═══ Сессии: нижняя строка команд на телефоне ═══ */
import { insertSessionTask } from './12-sessions-org.js';
import { syncSessionEdit } from './12-sessions-rail.js';

function bindSessionRailMobile(ed){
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
      else if(cmd==='commands'){
        ed.dispatchEvent(new KeyboardEvent('keydown',{ key:'/', code:'Slash', ctrlKey:true, bubbles:true, cancelable:true }));
      }
      else { try{ document.execCommand(cmd, false, null); }catch(err){} syncSessionEdit(); }
    });
  }
}

export { bindSessionRailMobile };

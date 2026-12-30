/* Правая панель убрана: структура и шаги живут в самом тексте. */
import { updateSessionEmpty } from './12-sessions-core.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
let sessionRailTimer=0;
function scheduleSessionRail(){}
function syncSessionEdit(){
  const ed=document.getElementById('sessionEditor');
  const s=findSession(activeSessionId);
  if(!ed || !s) return;
  s.html=ed.innerHTML.replace(/\u200b/g,'');
  s.updated=Date.now();
  scheduleSaveSessions();
  updateSessionEmpty();
}
function renderSessionRail(){}
function railScrollTo(){}
export { scheduleSessionRail, syncSessionEdit, renderSessionRail, railScrollTo, sessionRailTimer };

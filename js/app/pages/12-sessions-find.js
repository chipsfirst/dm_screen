/* Поиск по открытой сессии: подсветка, переходы и замена. */
import { syncSessionEdit } from './12-sessions-rail.js';
let sessionFindRanges=[];
let sessionFindIndex=0;
function clearSessionFindHighlights(){
  try{
    if(window.CSS && CSS.highlights){
      CSS.highlights.delete('session-find');
      CSS.highlights.delete('session-find-current');
    }
  }catch(e){}
}
function collectSessionFindRanges(q){
  const ed=document.getElementById('sessionEditor');
  const out=[];
  if(!ed || !q) return out;
  const needle=q.toLowerCase();
  const walker=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);
  let n;
  while((n=walker.nextNode())){
    const text=(n.nodeValue||'').toLowerCase();
    let pos=0;
    while((pos=text.indexOf(needle,pos))!==-1){
      const r=document.createRange();
      r.setStart(n,pos); r.setEnd(n,pos+q.length);
      out.push(r); pos+=Math.max(1,q.length);
    }
  }
  return out;
}
function updateSessionFindCount(){
  const c=document.getElementById('sessionFindCount');
  if(c) c.textContent=(sessionFindRanges.length?sessionFindIndex+1:0)+'/'+sessionFindRanges.length;
}
function paintSessionFind(){
  clearSessionFindHighlights();
  if(!sessionFindRanges.length) return;
  try{
    if(window.CSS && CSS.highlights && window.Highlight){
      CSS.highlights.set('session-find',new Highlight(...sessionFindRanges));
      const cur=sessionFindRanges[sessionFindIndex];
      if(cur) CSS.highlights.set('session-find-current',new Highlight(cur));
    }
  }catch(e){}
}
function updateSessionFind(keepIndex){
  const input=document.getElementById('sessionFindInput');
  const q=input ? input.value : '';
  sessionFindRanges=collectSessionFindRanges(q);
  if(!keepIndex) sessionFindIndex=0;
  if(sessionFindIndex>=sessionFindRanges.length) sessionFindIndex=0;
  updateSessionFindCount();
  paintSessionFind();
  if(sessionFindRanges.length) scrollSessionFindCurrent();
}
function scrollSessionFindCurrent(){
  const r=sessionFindRanges[sessionFindIndex]; if(!r) return;
  let el=r.startContainer; if(el.nodeType===3) el=el.parentNode;
  if(el && el.scrollIntoView) el.scrollIntoView({block:'center',behavior:'smooth'});
}
function openSessionFind(){
  const panel=document.getElementById('sessionFind');
  if(!panel) return;
  panel.hidden=false;
  const input=document.getElementById('sessionFindInput');
  if(input){ input.focus(); input.select(); }
  updateSessionFind();
}
function closeSessionFind(){
  const panel=document.getElementById('sessionFind'); if(panel) panel.hidden=true;
  sessionFindRanges=[]; clearSessionFindHighlights();
}
function replaceSessionFind(all){
  if(!sessionFindRanges.length){ updateSessionFind(); if(!sessionFindRanges.length) return; }
  const input=document.getElementById('sessionReplaceInput');
  const replacement=input ? input.value : '';
  if(all){
    for(let i=sessionFindRanges.length-1;i>=0;i--){
      const r=sessionFindRanges[i];
      r.deleteContents();
      r.insertNode(document.createTextNode(replacement));
    }
  } else {
    const r=sessionFindRanges[sessionFindIndex];
    if(r){ r.deleteContents(); r.insertNode(document.createTextNode(replacement)); }
  }
  syncSessionEdit();
  updateSessionFind();
}
function bindSessionFind(){
  const ed=document.getElementById('sessionEditor');
  const panel=document.getElementById('sessionFind');
  if(!ed || !panel || panel.dataset.bound) return;
  panel.dataset.bound='1';
  document.getElementById('sessionFindBtn')?.addEventListener('click', openSessionFind);
  document.getElementById('sessionFindClose')?.addEventListener('click', closeSessionFind);
  const input=document.getElementById('sessionFindInput');
  if(input){
    input.addEventListener('input', ()=> updateSessionFind());
    input.addEventListener('keydown', e=>{
      if(e.key==='Enter'){ e.preventDefault(); if(sessionFindRanges.length){ sessionFindIndex=(sessionFindIndex+(e.shiftKey?-1:1)+sessionFindRanges.length)%sessionFindRanges.length; paintSessionFind(); scrollSessionFindCurrent(); updateSessionFindCount(); } }
      if(e.key==='Escape'){ e.preventDefault(); closeSessionFind(); }
    });
  }
  document.getElementById('sessionFindPrev')?.addEventListener('click', ()=>{ if(!sessionFindRanges.length)return; sessionFindIndex=(sessionFindIndex-1+sessionFindRanges.length)%sessionFindRanges.length; paintSessionFind(); scrollSessionFindCurrent(); updateSessionFindCount(); });
  document.getElementById('sessionFindNext')?.addEventListener('click', ()=>{ if(!sessionFindRanges.length)return; sessionFindIndex=(sessionFindIndex+1)%sessionFindRanges.length; paintSessionFind(); scrollSessionFindCurrent(); updateSessionFindCount(); });
  document.getElementById('sessionReplaceOne')?.addEventListener('click', ()=> replaceSessionFind(false));
  document.getElementById('sessionReplaceAll')?.addEventListener('click', ()=> replaceSessionFind(true));
  document.addEventListener('keydown', e=>{
    if((e.ctrlKey || e.metaKey) && (e.key==='f' || e.key==='F')){
      const view=document.getElementById('view-sessions');
      if(!view || view.hidden) return;
      e.preventDefault(); openSessionFind();
    }
  }, true);
}

/* ── блочная библиотека сессии ── */


export { clearSessionFindHighlights, collectSessionFindRanges, updateSessionFindCount, paintSessionFind, updateSessionFind, scrollSessionFindCurrent, openSessionFind, closeSessionFind, replaceSessionFind, bindSessionFind, sessionFindRanges, sessionFindIndex };

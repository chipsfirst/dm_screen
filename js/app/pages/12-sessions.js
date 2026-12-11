import { mediaCache } from '../core/01-state.js';
import { uiPrompt } from '../ui/06-modals.js';
import { insertHtmlAtCaret, saveFile, updateSessionEmpty, updateHistoryButtons } from './12-sessions-core.js';
import { renderSessionsList, selectSession, newSession, openSessionById } from './12-sessions-list-ui.js';
import { sessionParticipants, applySessionMode, saveSessionFolds } from './12-sessions-list.js';
import { bindSessionControls } from './12-sessions-controls.js';
import { pushSessionVersion } from './12-sessions-history.js';
import { renderSessionLinks } from '../ui/17-sessions-ext.js';
import { setSessionHooks } from './12-sessions-hooks.js';
import { loadSessions, persistSessions, ensureSessions, findSession, sessionSavedLabel } from './12-sessions-storage.js';
import { htmlToMarkdown, safeFileName, downloadFile, openExternalLink } from './12-sessions-export.js';
import { sessionStatusOf, sessionStatusLabel, sessionTags, sessionTaskStats, sessionModeOf, localIsoDate, sessionMonthLabel, sessionPlain, sessionVersionTime, sessionDate } from './12-sessions-model.js';
import { stripSessionHtml, hydrateSessionHtml, ensureTaskDeleteButtons, isSessionHeading, applySessionFolds } from './12-sessions-html.js';
import { headingSectionNodes, currentHeading, caretAtTaskEdge, insertSessionTask, cycleSessionHeading, cycleHeadingTodo, moveCurrentHeading } from './12-sessions-org.js';

/* ════════════ Сессии (редактор в стиле Obsidian) ════════════ */
setSessionHooks({
  renderList: renderSessionsList,
  selectSession,
  newSession,
  bindControls: bindSessionControls,
  bindToolbar: bindSessionToolbar,
  pushVersion: pushSessionVersion,
  renderLinks: renderSessionLinks
});

function selRange(){
  const s=window.getSelection();
  return (s && s.rangeCount)? s.getRangeAt(0) : null;
}
/* проверка, что выделение (или его граница) внутри блока tag */
function isInBlock(tag){
  const r=selRange(); if(!r) return false;
  let n=r.commonAncestorContainer;
  if(n.nodeType===3) n=n.parentNode;
  while(n && n!==document.body){
    if(n.nodeType===1 && String(n.nodeName).toLowerCase()===tag) return true;
    n=n.parentNode;
  }
  return false;
}
/* все текстовые узлы редактора, пересекающиеся с диапазоном */
function textNodesInRange(range){
  const out=[]; const root=document.getElementById('sessionEditor');
  if(!root || !range) return out;
  const walker=document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; while((n=walker.nextNode())){
    if(n.nodeValue && n.nodeValue.trim()!=='' && range.intersectsNode(n)) out.push(n);
  }
  return out;
}
/* применить inline-стиль к выделению или каретке в редакторе сессий */
function applyInlineStyle(prop, value){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  ed.focus();
  const r=selRange(); if(!r) return;
  const px=Math.max(8, Math.min(96, parseInt(value,10)||16));
  const styleProp = prop==='font-size' ? 'fontSize' : 'fontFamily';
  const styleVal = prop==='font-size' ? px+'px' : String(value||'').trim();
  if(!styleVal) return;

  if(r.collapsed){
    // каретка: span с нулевой шириной — дальше текст печатается уже нужным стилем
    const span=document.createElement('span');
    span.style[styleProp]=styleVal;
    const zw=document.createTextNode('\u200b');
    span.appendChild(zw);
    r.insertNode(span);
    const nr=document.createRange();
    try{ nr.setStart(zw,1); nr.collapse(true); }
    catch(e){ nr.selectNodeContents(span); nr.collapse(false); }
    const sel=window.getSelection();
    sel.removeAllRanges(); sel.addRange(nr);
    return;
  }

  // выделение: оборачиваем текстовые узлы, размер — только в точных пикселях
  textNodesInRange(r).forEach((node)=>{
    const parent=node.parentNode;
    let wrap;
    if(parent && parent.nodeType===1 && parent.tagName==='FONT' && prop==='font-size'){
      wrap=parent;
      wrap.removeAttribute('size');
    } else if(parent && parent.nodeType===1 && parent.tagName==='SPAN' && parent.style && parent.style[styleProp]){
      wrap=parent;
    } else {
      wrap=document.createElement('span');
      parent.insertBefore(wrap, node);
      wrap.appendChild(node);
    }
    wrap.style[styleProp]=styleVal;
  });
}
function bindSessionToolbar(){
  const bar=document.getElementById('sessionToolbar');
  const ed=document.getElementById('sessionEditor');
  if(!bar || !ed) return;
  // mousedown с preventDefault — чтобы не терять выделение в редакторе
  bar.addEventListener('mousedown', e=>{ if(e.target.closest('button')) e.preventDefault(); });
  bar.querySelectorAll('[data-cmd]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      ed.focus();
      try{ document.execCommand(btn.dataset.cmd, false, null); }catch(e){}
      afterEdit();
    });
  });
  bar.querySelectorAll('[data-block]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      ed.focus();
      const tag=btn.dataset.block;
      if(tag==='blockquote'){
        // переключатель: внутри цитаты — вернуть обычный текст, иначе сделать цитатой
        const inside=isInBlock('blockquote');
        try{ document.execCommand('formatBlock', false, inside ? 'p' : 'blockquote'); }catch(e){}
      } else {
        try{ document.execCommand('formatBlock', false, tag); }catch(e){}
      }
      afterEdit();
    });
  });
  bar.querySelectorAll('[data-link]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      ed.focus();
      const url=await uiPrompt('Адрес ссылки (URL):','https://'); if(!url) return;
      try{ document.execCommand('createLink', false, url); }catch(e){}
      afterEdit();
    });
  });
  // вставка форматированного текста проходит через санитайзер
  ed.addEventListener('paste', e=>{
    const cd=e.clipboardData; if(!cd) return;
    const html=cd.getData('text/html');
    if(!html) return;
    e.preventDefault();
    const clean=(typeof sanitizeSessionHtml==='function' ? sanitizeSessionHtml(stripPastedColors(html)) : stripPastedColors(html));
    if(!clean || !insertHtmlAtCaret(clean)) return;
    afterEdit();
  });
  // перетаскивание файла в редактор
  ed.addEventListener('drop', e=>{
    const dt=e.dataTransfer; if(!dt) return;
    const f=[...(dt.files||[])].find(x=>/^image\//.test(x.type));
    if(f){ e.preventDefault(); insertImageIntoSession(f); afterEdit(); }
  });
  function afterEdit(){
    const s=findSession(activeSessionId); if(s){ s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); }
    updateSessionEmpty();
    updateHistoryButtons();
  }
}

/* Вставка сохраняет цвета источника: чёрный текст из светлой страницы
   в тёмной теме не читается. Снимаем цвет и фон, оформление оставляем. */
function stripPastedColors(html){
  const box=document.createElement('div');
  box.innerHTML=String(html||'');
  const drop=['color','background','background-color','-webkit-text-fill-color','text-fill-color'];
  Array.prototype.forEach.call(box.querySelectorAll('[style]'), el=>{
    const st=el.style;
    if(!st) return;
    drop.forEach(p=>{ try{ st.removeProperty(p); }catch(e){} });
    const left=(el.getAttribute('style')||'').replace(/[\s;]/g,'');
    if(!left) el.removeAttribute('style');
  });
  Array.prototype.forEach.call(box.querySelectorAll('font'), el=>{
    el.removeAttribute('color'); el.removeAttribute('face');
  });
  Array.prototype.forEach.call(box.querySelectorAll('[bgcolor]'), el=> el.removeAttribute('bgcolor'));
  return box.innerHTML;
}
/* В однострочных contenteditable (названия блоков, имена ресурсов) разметка не нужна */
document.addEventListener('paste', e=>{
  const t=e.target;
  if(!t || !t.isContentEditable) return;
  if(t.id==='sessionEditor') return;
  const cd=e.clipboardData;
  if(!cd) return;
  e.preventDefault();
  const text=cd.getData('text/plain')||'';
  let ok=false;
  try{ ok=document.execCommand('insertText', false, text); }catch(err){ ok=false; }
  if(!ok){
    const sel=window.getSelection && window.getSelection();
    if(sel && sel.rangeCount){
      const r=sel.getRangeAt(0); r.deleteContents();
      const node=document.createTextNode(text);
      r.insertNode(node);
      r.setStartAfter(node); r.collapse(true);
      sel.removeAllRanges(); sel.addRange(r);
    }
  }
});

function insertImageIntoSession(file){
  if(!file || !/^image\//.test(file.type)) return;
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const reader=new FileReader();
  reader.onload=()=>{
    const data=reader.result;
    const key='sessimg_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    mediaCache[key]=data; idbPut(key,data);
    const img=document.createElement('img');
    img.setAttribute('src',String(data));
    img.setAttribute('data-mkey',key);
    img.setAttribute('alt','');
    const sel=window.getSelection();
    let inserted=false;
    if(sel && sel.rangeCount){
      const range=sel.getRangeAt(0);
      if(ed.contains(range.commonAncestorContainer)){
        range.deleteContents(); range.insertNode(img);
        const after=document.createRange(); after.setStartAfter(img); after.collapse(true);
        sel.removeAllRanges(); sel.addRange(after); inserted=true;
      }
    }
    if(!inserted) ed.appendChild(img);
    const s=findSession(activeSessionId); if(s){ s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); }
  };
  reader.readAsDataURL(file);
}

/* Сохранение файла: в браузере — скачивание, в Tauri — диалог + запись на диск */

/* ════════════ Сессии: пустое состояние, slash-меню, подсказки, фокус ════════════ */

Object.assign(window, {
  openSessionById, loadSessions, persistSessions, ensureSessions, renderSessionsList, selectSession, saveFile, findSession, pushSessionVersion,
  htmlToMarkdown, safeFileName, downloadFile, openExternalLink, sessionStatusOf, sessionStatusLabel, sessionTags, sessionTaskStats, sessionModeOf, localIsoDate, sessionMonthLabel, sessionPlain, sessionVersionTime, sessionDate, stripSessionHtml, hydrateSessionHtml, ensureTaskDeleteButtons, isSessionHeading, applySessionFolds, headingSectionNodes, currentHeading, caretAtTaskEdge, insertSessionTask, cycleSessionHeading, cycleHeadingTodo, moveCurrentHeading, sessionSavedLabel, sessionParticipants, applySessionMode, saveSessionFolds
});

export {};

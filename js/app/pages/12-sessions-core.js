/* Общие помощники редактора сессий. */
import { toast } from '../core/01-state.js';

function insertHtmlAtCaret(html){
  const sel=window.getSelection && window.getSelection();
  if(!sel || !sel.rangeCount) return false;
  const range=sel.getRangeAt(0);
  range.deleteContents();
  const tmp=document.createElement('div');
  tmp.innerHTML=html;
  const frag=document.createDocumentFragment();
  let last=null;
  while(tmp.firstChild){ last=tmp.firstChild; frag.appendChild(last); }
  if(!last) return false;
  range.insertNode(frag);
  const after=document.createRange();
  after.setStartAfter(last); after.collapse(true);
  sel.removeAllRanges(); sel.addRange(after);
  return true;
}

async function saveFile(name, content, mime){
  const blob = (content instanceof Blob)
    ? content
    : new Blob([content], { type: mime || 'application/octet-stream' });
  const T = window.__TAURI__;
  if(T && T.core && typeof T.core.invoke === 'function'){
    try{
      const dataUrl = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ''));
        fr.onerror = () => reject(fr.error || new Error('не удалось прочитать файл'));
        fr.readAsDataURL(blob);
      });
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const path = await T.core.invoke('save_file_dialog', { defaultName: name, contentsB64: b64 });
      if(!path) return false;
      toast('Сохранено: ' + path);
      return true;
    }catch(e){
      toast('Не удалось сохранить файл: ' + (e && e.message ? e.message : e));
      return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1500);
  return true;
}

function updateSessionEmpty(){
  const ed=document.getElementById('sessionEditor');
  const empty=document.getElementById('sessionEmpty');
  if(!ed || !empty) return;
  const wrap=document.querySelector('.sessions-wrap');
  const has=!!(ed.textContent.trim() || ed.querySelector('img,hr,table,h1,h2,h3,ul,ol,blockquote,pre,.org-task'));
  const read=!!(wrap && wrap.classList.contains('read-mode'));
  empty.hidden = has || read || !activeSessionId;
}

function updateHistoryButtons(){
  const map={undo:'sessionUndoBtn', redo:'sessionRedoBtn'};
  Object.keys(map).forEach(cmd=>{
    const btn=document.getElementById(map[cmd]);
    if(!btn) return;
    let on=false;
    try{ on=document.queryCommandEnabled(cmd); }catch(e){}
    btn.disabled=!on;
  });
}

export { insertHtmlAtCaret, saveFile, updateSessionEmpty, updateHistoryButtons };

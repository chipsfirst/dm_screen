/* UX редактора сессии: горячие клавиши, вставка и панель. */
import { updateSessionEmpty, updateHistoryButtons } from './12-sessions-core.js';
import { insertSessionSecret, insertSessionLoot, insertSessionEncounter, insertSessionDice, openSessionMobPicker } from './12-sessions-blocks.js';
import { ensureEditorCaret, deleteSessionTask, insertSessionTemplate } from './12-sessions-list.js';
import { sessionTags } from './12-sessions-model.js';
import { insertSessionTask } from './12-sessions-org.js';
import { syncSessionEdit } from './12-sessions-rail.js';
import { scheduleSaveSessions, findSession } from './12-sessions-storage.js';
function bindSessionUX(){
  const ed=document.getElementById('sessionEditor');
  const canvas=document.querySelector('.session-canvas');
  if(!ed || !canvas || ed.dataset.uxBound) return;
  ed.dataset.uxBound='1';
  ed.dataset.ph='Начните с заголовка или выберите шаблон…';

  const emptyBox=document.getElementById('sessionEmpty');
  const slashMenu=document.getElementById('slashMenu');
  const suggestBox=document.getElementById('sessionSuggest');
  const floatBar=document.getElementById('sessionFloat');
  const wrap=document.querySelector('.sessions-wrap');

  function caretRect(){
    const sel=window.getSelection();
    if(!sel || !sel.rangeCount) return null;
    const r=sel.getRangeAt(0);
    let rect=r.getClientRects()[0];
    if(!rect || (!rect.width && !rect.height)){
      let n=r.startContainer;
      if(n && n.nodeType===3) n=n.parentNode;
      const block=n && n.closest ? n.closest('p,h1,h2,h3,div,li,blockquote,pre') : null;
      rect=block ? block.getBoundingClientRect() : null;
    }
    return rect;
  }
  function placePop(el, rect){
    const host=canvas.getBoundingClientRect();
    const w=el.offsetWidth || 300;
    const h=el.offsetHeight || 0;
    let left=Math.max(8, Math.min((rect ? rect.left : host.left+20)-host.left, host.width-w-8));
    let top=(rect ? rect.bottom : host.top+40)-host.top+6;
    if(top+h>host.height-8) top=Math.max(8, (rect ? rect.top : host.top+80)-host.top-h-6);
    el.style.left=left+'px';
    el.style.top=top+'px';
  }

  /* ── пустое состояние ── */
  emptyBox?.addEventListener('click', e=>{
    const b=e.target.closest('[data-empty-tpl]');
    if(b){
      insertSessionTemplate(b.dataset.emptyTpl);
      setTimeout(()=>{ updateSessionEmpty(); ed.focus(); }, 0);
      return;
    }
    if(e.target.closest('#seStart') || e.target.classList.contains('se-card')) ed.focus();
  });

  /* ── режим фокуса ── */
  const focusBtn=document.getElementById('sessionFocus');
  function setFocus(on){
    if(!wrap) return;
    wrap.classList.toggle('focus-mode', !!on);
    if(focusBtn){
      focusBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      focusBtn.textContent = on ? 'Выйти из фокуса' : 'Режим фокуса';
      focusBtn.title = on ? 'Выйти из режима фокуса (Esc)' : 'Режим фокуса (Alt+F)';
    }
    if(on) ed.focus();
  }
  focusBtn?.addEventListener('click', ()=> setFocus(!wrap.classList.contains('focus-mode')));
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && wrap && wrap.classList.contains('focus-mode')){
      e.preventDefault(); setFocus(false);
    }
    if(e.altKey && !e.ctrlKey && !e.metaKey && (e.key==='f' || e.key==='F')){
      const view=document.getElementById('view-sessions');
      if(!view || view.hidden) return;
      e.preventDefault(); setFocus(!wrap.classList.contains('focus-mode'));
    }
  });

  /* ── снимок версии ── */
  document.getElementById('sessionRestore')?.addEventListener('click', async ()=>{
    const s=findSession(activeSessionId);
    if(!s || !s.snapshot) return;
    if(!(await uiConfirm('Вернуть содержимое сессии на момент завершения? Текущий текст будет заменён.'))) return;
    s.html=s.snapshot.html||'';
    if(s.snapshot.title) s.title=s.snapshot.title;
    s.updated=Date.now();
    selectSession(s.id);
    scheduleSaveSessions();
    toast('Снимок восстановлен');
  });

  /* ── slash-команды ── */
  let slash={open:false, idx:0, query:''};
  const slashCmds=[
    { h:'Заголовок', d:'Раздел H2', run:()=>{ try{ document.execCommand('formatBlock', false, 'h2'); }catch(e){} } },
    { h:'Шаг', d:'Чекбокс для следующей сцены', run:()=> insertSessionTask('Новый шаг') },
    { h:'Цитата', d:'Выделенная мысль или реплика', run:()=>{ try{ document.execCommand('formatBlock', false, 'blockquote'); }catch(e){} } },
    { h:'Код', d:'Моноширинный блок', run:()=>{ try{ document.execCommand('formatBlock', false, 'pre'); }catch(e){} } },
    { h:'Сцена', d:'Заготовка сцены с шагом', run:()=> insertSessionTemplate('scene') },
    { h:'НПС', d:'Имя, желание, страх и секрет', run:()=> insertSessionTemplate('npc') },
    { h:'Сокровище', d:'Добыча и кому достанется', run:()=> insertSessionTemplate('treasure') },
    { h:'Итоги', d:'Что изменилось и что дальше', run:()=> insertSessionTemplate('summary') },
    { h:'Игроки / Мастер', d:'Две колонки: что знают игроки и что только мастер', run:()=> insertSessionTemplate('split') },
    { h:'Рекап для игроков', d:'Пересказ прошлой сессии в текущую', run:()=>{ if(window.ShiraDm && typeof window.ShiraDm.insertPlayerRecap === 'function') window.ShiraDm.insertPlayerRecap(); } },
    { h:'Статблок', d:'Вставить монстра из бестиария', run:()=> openSessionMobPicker() },
    { h:'Секрет', d:'Свёрнутая заметка для мастера', run:()=> insertSessionSecret() },
    { h:'Добыча', d:'Предметы, сумма и кому достанется', run:()=> insertSessionLoot() },
    { h:'Встреча', d:'Противники и шаг для инициативы', run:()=> insertSessionEncounter() },
    { h:'Бросок', d:'Кубик с формулой, например 2d6+3', run:()=> insertSessionDice() },
    { h:'Ссылка на карточку', d:'Выбрать героя, монстра или заметку', run:()=> document.getElementById('sessionCardLink')?.click() },
    { h:'Тег', d:'Добавить #тег для списка сессий', run:()=>{ try{ document.execCommand('insertText', false, '#'); }catch(e){} } },
    { h:'Удалить шаг', d:'Убрать шаг, в котором стоит курсор', run:()=>{
      const sel=window.getSelection();
      if(!sel || !sel.rangeCount) return;
      let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
      const task=n && n.closest ? n.closest('.org-task') : null;
      if(task) deleteSessionTask(task);
    } }
  ];
  function filteredSlash(){
    const q=slash.query.toLowerCase().replace(/ё/g,'е');
    if(!q) return slashCmds;
    return slashCmds.filter(c=> (c.h+' '+c.d).toLowerCase().replace(/ё/g,'е').includes(q));
  }
  function renderSlash(){
    const items=filteredSlash();
    if(!items.length){ slashMenu.innerHTML='<div class="sp-empty">Ничего не найдено</div>'; }
    else {
      if(slash.idx>=items.length) slash.idx=items.length-1;
      slashMenu.innerHTML=items.map((c,i)=>`<button type="button" class="sp-item${i===slash.idx?' on':''}" data-slash-i="${i}"><b>${escapeHtml(c.h)}</b><small>${escapeHtml(c.d)}</small></button>`).join('');
    }
    slashMenu.hidden=false;
    placePop(slashMenu, caretRect());
  }
  function closeSlash(){ slash.open=false; slash.query=''; slashMenu.hidden=true; updateSessionEmpty(); }
  function openSlash(){ slash.open=true; slash.idx=0; slash.query=''; if(emptyBox) emptyBox.hidden=true; renderSlash(); }
  function runSlash(i){
    const item=filteredSlash()[i]; if(!item) return;
    closeSlash();
    ed.focus();
    item.run();
    syncSessionEdit();
  }
  document.getElementById('sessionCmdBtn')?.addEventListener('click', ()=>{
    ed.focus(); ensureEditorCaret(ed);
    if(slash.open) closeSlash(); else openSlash();
  });
  slashMenu?.addEventListener('mousedown', e=>{ if(e.target.closest('.sp-item')) e.preventDefault(); });
  slashMenu?.addEventListener('click', e=>{
    const b=e.target.closest('[data-slash-i]');
    if(b) runSlash(+b.dataset.slashI);
  });

  /* ── подсказки [[карточек]] и #тегов ── */
  let suggest={open:false, kind:'', items:[], idx:0, node:null, start:0, end:0};
  function collectTags(){
    const set=new Set();
    sessions.forEach(s=> sessionTags(s).forEach(t=>set.add(t)));
    return [...set].slice(0, 40);
  }
  function renderSuggest(){
    if(!suggest.items.length){ suggestBox.hidden=true; suggest.open=false; return; }
    suggestBox.innerHTML=suggest.items.map((it,i)=>`<button type="button" class="sp-item${i===suggest.idx?' on':''}" data-suggest-i="${i}"><b>${escapeHtml(it.label)}</b>${it.sub?`<small>${escapeHtml(it.sub)}</small>`:''}</button>`).join('');
    suggestBox.hidden=false;
    placePop(suggestBox, caretRect());
  }
  function scanSuggestions(){
    if(slash.open) return;
    const sel=window.getSelection();
    if(!sel || !sel.rangeCount || !sel.isCollapsed) return hideSuggestions();
    const r=sel.getRangeAt(0);
    const node=r.startContainer;
    if(node.nodeType!==3 || !ed.contains(node)) return hideSuggestions();
    const before=node.nodeValue.slice(0, r.startOffset);
    let kind='', query='', start=0;
    let m=before.match(/\[\[([^\[\]\n]{0,50})$/);
    if(m){ kind='card'; query=m[1]; start=before.length-m[0].length; }
    else {
      m=before.match(/(?:^|\s)#([0-9A-Za-zА-Яа-яЁё_-]{1,30})$/);
      if(m){ kind='tag'; query=m[1]; start=before.length-m[0].length+(m[0].startsWith(' ')?1:0); }
    }
    if(!kind) return hideSuggestions();
    const q=query.toLowerCase().replace(/ё/g,'е');
    let items=[];
    if(kind==='card'){
      items=blocks.filter(b=>b && b.title && String(b.title).toLowerCase().replace(/ё/g,'е').includes(q))
        .slice(0,8).map(b=>({label:b.title, sub:(b.type==='mob'?'Монстр':'Карточка'), value:b.title, id:b.id}));
    } else {
      items=collectTags().filter(t=>t.includes(q)).slice(0,8).map(t=>({label:'#'+t, sub:'Тег', value:t}));
    }
    if(!items.length) return hideSuggestions();
    suggest={open:true, kind, items, idx:0, node, start, end:r.startOffset};
    renderSuggest();
  }
  function hideSuggestions(){ suggestBox.hidden=true; suggest.open=false; suggest.items=[]; }
  function applySuggestion(i){
    const it=suggest.items[i]; if(!it || !suggest.node) return;
    const node=suggest.node;
    const val=node.nodeValue;
    if(suggest.kind==='card' && it.id){
      node.nodeValue=val.slice(0,suggest.start)+val.slice(suggest.end);
      const r=document.createRange(); r.setStart(node,suggest.start); r.collapse(true);
      const a=document.createElement('a');
      a.href='#'; a.className='sess-card-link'; a.setAttribute('data-card-open',it.id);
      a.textContent=it.value; a.title=it.value;
      r.insertNode(a);
      const space=document.createTextNode(' '); a.after(space);
      const after=document.createRange(); after.setStart(space,1); after.collapse(true);
      const sel=window.getSelection(); sel.removeAllRanges(); sel.addRange(after);
    } else {
      const text='#'+it.value+' ';
      node.nodeValue=val.slice(0,suggest.start)+text+val.slice(suggest.end);
      const r=document.createRange();
      r.setStart(node, suggest.start+text.length); r.collapse(true);
      const sel=window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    }
    hideSuggestions();
    ed.focus();
    syncSessionEdit();
  }
  suggestBox?.addEventListener('mousedown', e=>{ if(e.target.closest('.sp-item')) e.preventDefault(); });
  suggestBox?.addEventListener('click', e=>{
    const b=e.target.closest('[data-suggest-i]');
    if(b) applySuggestion(+b.dataset.suggestI);
  });
  ed.addEventListener('input', ()=> setTimeout(scanSuggestions, 0));
  ed.addEventListener('keyup', e=>{ if(!['ArrowDown','ArrowUp','Enter','Tab','Escape'].includes(e.key)) scanSuggestions(); });
  ed.addEventListener('blur', ()=> setTimeout(()=>{ if(!suggestBox.matches(':hover')) hideSuggestions(); }, 120));

  /* ── плавающая панель форматирования ── */
  const floatDefs=[
    { c:'bold', t:'B', title:'Жирный (Ctrl+B)' },
    { c:'italic', t:'I', title:'Курсив (Ctrl+I)' },
    { c:'underline', t:'U', title:'Подчёркнутый' },
    { c:'strikeThrough', t:'S', title:'Зачёркнутый' },
    { sep:true },
    { cmd:'h2', t:'H2', title:'Заголовок раздела' },
    { cmd:'task', t:'☐', title:'Сделать шагом' },
    { cmd:'link', t:'🔗', title:'Ссылка' }
  ];
  if(floatBar){
    floatBar.innerHTML=floatDefs.map((b,i)=> b.sep ? '<span class="sf-sep"></span>' :
      `<button type="button" data-fc="${b.cmd||b.c}" title="${b.title}" aria-label="${b.title}">${b.t}</button>`).join('');
    floatBar.addEventListener('mousedown', e=>{ if(e.target.closest('button')) e.preventDefault(); });
    floatBar.addEventListener('click', async e=>{
      const b=e.target.closest('[data-fc]'); if(!b) return;
      const key=b.dataset.fc;
      ed.focus();
      if(key==='h2'){ try{ document.execCommand('formatBlock', false, 'h2'); }catch(err){} }
      else if(key==='task'){
        const sel=window.getSelection(); const txt=sel ? sel.toString() : '';
        if(sel && sel.rangeCount) sel.getRangeAt(0).deleteContents();
        insertSessionTask(txt.trim() || 'Новый шаг');
      }
      else if(key==='link'){
        const url=await uiPrompt('Адрес ссылки (URL):','https://');
        if(url){ try{ document.execCommand('createLink', false, url); }catch(err){} }
      }
      else { try{ document.execCommand(key, false, null); }catch(err){} }
      syncSessionEdit();
      hideFloat();
    });
  }
  function hideFloat(){ if(floatBar) floatBar.hidden=true; }
  function showFloat(){
    if(!floatBar) return;
    const sel=window.getSelection();
    if(!sel || !sel.rangeCount || sel.isCollapsed) return hideFloat();
    const r=sel.getRangeAt(0);
    if(!ed.contains(r.commonAncestorContainer)) return hideFloat();
    if(!sel.toString().trim()) return hideFloat();
    const rect=r.getClientRects()[0]; if(!rect) return hideFloat();
    const host=canvas.getBoundingClientRect();
    floatBar.hidden=false;
    const w=floatBar.offsetWidth || 250;
    const left=Math.max(6, Math.min(rect.left-host.left + rect.width/2 - w/2, host.width-w-6));
    let top=rect.top-host.top-38;
    if(top<6) top=rect.bottom-host.top+6;
    floatBar.style.left=left+'px';
    floatBar.style.top=top+'px';
  }
  let floatTimer=0;
  document.addEventListener('selectionchange', ()=>{
    clearTimeout(floatTimer);
    floatTimer=setTimeout(()=>{
      const sel=window.getSelection();
      if(sel && sel.rangeCount && !sel.isCollapsed && ed.contains(sel.getRangeAt(0).commonAncestorContainer)) showFloat();
      else hideFloat();
      updateHistoryButtons();
    }, 60);
  });
  ed.addEventListener('mouseup', showFloat);
  ed.addEventListener('keyup', e=>{ if(e.shiftKey || e.key==='Shift') showFloat(); });
  ed.addEventListener('scroll', hideFloat);
  ed.addEventListener('click', ()=> hideSuggestions());

  /* ── клавиатура попапов ── */
  ed.addEventListener('keydown', e=>{
    if((e.ctrlKey || e.metaKey) && (e.key==='/' || e.code==='Slash')){
      e.preventDefault(); e.stopPropagation();
      ed.focus(); ensureEditorCaret(ed);
      if(slash.open) closeSlash(); else openSlash();
      return;
    }
    if(slash.open){
      if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); closeSlash(); return; }
      if(e.key==='ArrowDown' || e.key==='ArrowUp'){
        e.preventDefault(); e.stopPropagation();
        const n=filteredSlash().length;
        if(n){ slash.idx=(slash.idx + (e.key==='ArrowDown'?1:-1) + n)%n; renderSlash(); }
        return;
      }
      if(e.key==='Enter' || e.key==='Tab'){ e.preventDefault(); e.stopPropagation(); runSlash(slash.idx); return; }
      if(e.key==='Backspace'){ e.preventDefault(); e.stopPropagation(); if(slash.query) { slash.query=slash.query.slice(0,-1); renderSlash(); } else closeSlash(); return; }
      if(e.key.length===1 && !e.ctrlKey && !e.metaKey && !e.altKey){
        e.preventDefault(); e.stopPropagation();
        slash.query+=e.key; slash.idx=0; renderSlash(); return;
      }
    }
    if(suggest.open){
      if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); hideSuggestions(); return; }
      if(e.key==='ArrowDown' || e.key==='ArrowUp'){
        e.preventDefault(); e.stopPropagation();
        const n=suggest.items.length;
        if(n){ suggest.idx=(suggest.idx + (e.key==='ArrowDown'?1:-1) + n)%n; renderSuggest(); }
        return;
      }
      if(e.key==='Enter' || e.key==='Tab'){ e.preventDefault(); e.stopPropagation(); applySuggestion(suggest.idx); return; }
    }
    if((e.key==='/' || e.code==='Slash') && !slash.open && !e.ctrlKey && !e.metaKey && !e.altKey){
      const sel=window.getSelection();
      if(!sel || !sel.rangeCount || !sel.isCollapsed) return;
      let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
      const block=n && n.closest ? n.closest('p,h1,h2,h3,div,li,blockquote,pre') : null;
      if(!block || !ed.contains(block)) return;
      if((block.textContent||'').trim()) return;
      e.preventDefault(); e.stopPropagation(); openSlash();
    }
  }, true);
}

/* ════════════ Сессии: панель, версии и поиск по документу ════════════ */

export { bindSessionUX };

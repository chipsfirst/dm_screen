/* ════════════ Сессии (редактор в стиле Obsidian) ════════════ */
const STORE_SESSIONS = KEYS.sessions;
/** @type {Session[]} */
let sessions = [];
let activeSessionId = null;
let sessionsInited = false;

function loadSessions(){
  const data = safeParseRaw(ShiraStore.text(STORE_SESSIONS), 'shirma_sessions');
  if(Array.isArray(data)){
    sessions = data.map(s=> Object.assign({}, s, { links: Array.isArray(s.links) ? s.links.filter(x=>typeof x==='string') : [] }));
    return sessions.length>0;
  }
  sessions=[]; return false;
}
/* Резервная копия сессий в IndexedDB (не ограничена квотой localStorage) */
const SESS_IDB_KEY = 'sess_backup_v1';
function sessionsFromIdb(){
  const raw = mediaCache[SESS_IDB_KEY];
  if(raw==null) return null;
  try{
    const arr = JSON.parse(typeof raw==='string' ? raw : String(raw));
    return (Array.isArray(arr) && arr.length) ? arr : null;
  }catch(e){ return null; }
}
const persistSessions = debounce(()=>{
  try{
    const out=sessions.map(s=>({...s, html:stripSessionHtml(s.html)}));
    const str=JSON.stringify(out);
    if(!ShiraStore.setText(STORE_SESSIONS, str)) console.warn('Сессии не влезли в localStorage — храним в IndexedDB');
    idbPut(SESS_IDB_KEY, str); // всегда дублируем в IndexedDB
    if(document.getElementById('sessionsList')) renderSessionsList();
  }catch(e){ console.warn('Не удалось сохранить сессии:', e); }
}, 300);
function scheduleSaveSessions(){
  persistSessions();
  const el=document.getElementById('sessionSaved');
  if(el){ el.textContent='Сохранение…'; setTimeout(()=>{ if(el) el.textContent='Сохранено'; }, 350); }
}
function findSession(id){ return sessions.find(s=>s.id===id); }
function stripSessionHtml(html){
  if(!html) return html||'';
  const d=document.createElement('div'); d.innerHTML=html;
  d.querySelectorAll('img[data-mkey]').forEach(img=> img.removeAttribute('src'));
  d.querySelectorAll('.org-hidden,.org-closed').forEach(el=>{
    el.classList.remove('org-hidden','org-closed');
    if(!el.className) el.removeAttribute('class');
  });
  return d.innerHTML;
}
function hydrateSessionHtml(html){
  if(!html) return html||'';
  const d=document.createElement('div'); d.innerHTML=html;
  let changed=false;
  // старые свёртки разделов убираем полностью: текст всегда развёрнут
  d.querySelectorAll('.sess-collapse').forEach(w=>{
    const head=w.querySelector('.sess-collapse-head');
    const body=w.querySelector('.sess-collapse-body');
    const h=head ? head.querySelector('h1,h2,h3,h4') : null;
    if(!h) return;
    head.querySelectorAll('.sess-collapse-btn').forEach(b=> b.remove());
    const frag=document.createDocumentFragment();
    frag.appendChild(h);
    if(body){ while(body.firstChild) frag.appendChild(body.firstChild); }
    w.parentNode.insertBefore(frag, w);
    w.remove();
    changed=true;
  });
  d.querySelectorAll('.sess-collapse-btn').forEach(b=>{ b.remove(); changed=true; });
  d.querySelectorAll('[data-sess-collapsed]').forEach(el=>{ el.removeAttribute('data-sess-collapsed'); changed=true; });
  d.querySelectorAll('.sess-folded').forEach(el=>{ el.classList.remove('sess-folded'); changed=true; });
  d.querySelectorAll('img[data-mkey]').forEach(img=>{
    const k=img.getAttribute('data-mkey');
    const src=(k && mediaCache[k]) || '';
    if(src){ img.setAttribute('src',src); changed=true; }
  });
  return changed ? d.innerHTML : (html||'');
}

function ensureSessions(){
  if(!sessionsInited){
    sessionsInited = true;
    if(!loadSessions()){
      const backup = sessionsFromIdb();         // localStorage пуст/не влез — пробуем IndexedDB
      if(backup){ sessions=backup; toast('Сессии восстановлены из резервной копии'); }
    }
    bindSessionControls();
    if(!sessions.length){ newSession(true); }
    else { renderSessionsList(); selectSession(sessions[0].id); }
  } else {
    renderSessionsList();
  }
}
function localIsoDate(ts){
  const d=new Date(ts);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function sessionDate(s){
  if(s && s.date){
    const d=new Date(s.date+'T00:00:00');
    if(!Number.isNaN(+d)) return d.toLocaleDateString('ru-RU',{day:'2-digit',month:'short'});
  }
  const ts=(s && (s.updated||s.created)) || 0;
  return ts ? new Date(ts).toLocaleDateString('ru-RU',{day:'2-digit',month:'short'}) : '';
}
function isSessionHeading(el){
  return !!(el && el.nodeType===1 && /^H[1-3]$/.test(el.tagName));
}
function applySessionFolds(){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  ed.querySelectorAll('.org-hidden').forEach(el=> el.classList.remove('org-hidden'));
  ed.querySelectorAll('h1.org-closed,h2.org-closed,h3.org-closed').forEach(h=>{
    const lvl=+h.tagName[1];
    let n=h.nextElementSibling;
    while(n && !(isSessionHeading(n) && +n.tagName[1] <= lvl)){
      n.classList.add('org-hidden');
      n=n.nextElementSibling;
    }
  });
}
function toggleSessionFold(h){
  if(!h) return;
  h.classList.toggle('org-closed');
  applySessionFolds();
  saveSessionFolds();
}
function ensureEditorCaret(ed){
  const sel=window.getSelection();
  let inside=false;
  if(sel && sel.rangeCount){ inside=ed.contains(sel.getRangeAt(0).commonAncestorContainer); }
  if(!inside){
    const r=document.createRange(); r.selectNodeContents(ed); r.collapse(false);
    sel.removeAllRanges(); sel.addRange(r);
  }
}
function insertSessionTask(text){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  ed.focus(); ensureEditorCaret(ed);
  const tmp='tk'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const html='<div class="org-task" data-tmp="'+tmp+'"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">'+escapeHtml(text||'')+'</span></div>';
  if(!insertHtmlAtCaret(html)) return;
  const task=ed.querySelector('[data-tmp="'+tmp+'"]'); if(!task) return;
  task.removeAttribute('data-tmp');
  const txt=task.querySelector('.org-task-text');
  if(txt){ const r=document.createRange(); r.selectNodeContents(txt); const sel=window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
}
function cycleSessionHeading(){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const sel=window.getSelection(); if(!sel || !sel.rangeCount) return;
  let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
  if(!n || !ed.contains(n)) return;
  if(n.closest && n.closest('.org-task')) return;
  const block=n.closest('h1,h2,h3,p,div,li');
  if(!block || block===ed) return;
  const tag=block.tagName.toLowerCase();
  const next=tag==='h1'?'h2':tag==='h2'?'h3':tag==='h3'?'p':'h1';
  try{ document.execCommand('formatBlock', false, next); }catch(e){}
}
function renderSessionOutline(){
  const panel=document.getElementById('sessionOutlinePanel');
  const ed=document.getElementById('sessionEditor');
  if(!panel || !ed) return;
  const heads=[...ed.querySelectorAll('h1,h2,h3')];
  panel.innerHTML = heads.length ? heads.map((h,i)=>{
    const lvl=+h.tagName[1];
    const text=(h.textContent||'').replace(/\s+/g,' ').trim().slice(0,70) || 'Без названия';
    return `<button type="button" data-outline-i="${i}" style="padding-left:${8+(lvl-1)*12}px">${escapeHtml(text)}</button>`;
  }).join('') : '<span class="menu-caption">Нет заголовков</span>';
  panel.querySelectorAll('[data-outline-i]').forEach(btn=> btn.addEventListener('click', ()=>{
    const list=[...ed.querySelectorAll('h1,h2,h3')];
    const h=list[+btn.dataset.outlineI];
    if(h){ h.scrollIntoView({block:'center', behavior:'smooth'}); ed.focus(); }
  }));
  let agenda='';
  sessions.forEach(ss=>{
    const d=document.createElement('div'); d.innerHTML=ss.html||'';
    const todos=[...d.querySelectorAll('h1[data-todo="TODO"],h2[data-todo="TODO"],h3[data-todo="TODO"]')].map(h=>(h.textContent||'').trim()).filter(Boolean);
    const tasks=[...d.querySelectorAll('.org-task')].filter(t=>{
      const cb=t.querySelector('input[type=checkbox]');
      return cb && !(cb.checked || cb.hasAttribute('checked'));
    }).map(t=>(t.textContent||'').trim()).filter(Boolean);
    if(!todos.length && !tasks.length) return;
    agenda+='<span class="menu-caption">'+escapeHtml(ss.title||'Сессия')+'</span>';
    todos.slice(0,8).forEach(t=> agenda+='<button type="button" data-agenda-sid="'+ss.id+'">TODO · '+escapeHtml(t)+'</button>');
    tasks.slice(0,12).forEach(t=> agenda+='<button type="button" data-agenda-sid="'+ss.id+'">☐ '+escapeHtml(t.slice(0,70))+'</button>');
  });
  if(agenda) panel.innerHTML += '<span class="menu-caption">Открытые шаги</span>'+agenda;
  panel.querySelectorAll('[data-agenda-sid]').forEach(btn=> btn.addEventListener('click', ()=>{
    const wrap=panel.closest('.menu-wrap'); if(wrap) wrap.classList.remove('open');
    selectSession(btn.dataset.agendaSid);
  }));
}
function sessionPlain(s){
  const d=document.createElement('div');
  d.innerHTML=(s && s.html)||'';
  return (d.textContent||'').replace(/\s+/g,' ').trim();
}
function sessionTaskStats(s){
  const d=document.createElement('div');
  d.innerHTML=(s && s.html)||'';
  const tasks=[...d.querySelectorAll('.org-task')];
  let done=0;
  tasks.forEach(t=>{
    const cb=t.querySelector('input[type=checkbox]');
    if(cb && (cb.checked || cb.hasAttribute('checked'))) done++;
  });
  return { total:tasks.length, done };
}
function sessionStatusOf(s){ return s && s.status==='done' ? 'done' : 'plan'; }
function sessionQuery(){ const el=document.getElementById('sessionSearch'); return el ? String(el.value||'').trim().toLowerCase().replace(/ё/g,'е') : ''; }
function updateSessionStats(){
  const el=document.getElementById('sessionStats');
  if(!el) return;
  const s=findSession(activeSessionId);
  const st=sessionTaskStats(s);
  el.textContent = st.total ? (st.done+'/'+st.total+' шагов') : '';
}
function saveSessionFolds(){
  const ed=document.getElementById('sessionEditor'); const s=findSession(activeSessionId);
  if(!ed || !s) return;
  const closed=[];
  [...ed.querySelectorAll('h1,h2,h3')].forEach((h,i)=>{ if(h.classList.contains('org-closed')) closed.push(i); });
  s.folds=closed;
  s.updated=Date.now();
  scheduleSaveSessions();
}
function applySavedFolds(s){
  const ed=document.getElementById('sessionEditor');
  if(!ed || !s || !Array.isArray(s.folds) || !s.folds.length) return;
  const heads=[...ed.querySelectorAll('h1,h2,h3')];
  s.folds.forEach(i=>{ if(heads[i]) heads[i].classList.add('org-closed'); });
  applySessionFolds();
}
function cycleHeadingTodo(h){
  if(!h) return;
  const order=['TODO','WAIT','DONE',''];
  const cur=h.getAttribute('data-todo')||'';
  const next=order[(order.indexOf(cur)+1) % order.length];
  if(next) h.setAttribute('data-todo', next); else h.removeAttribute('data-todo');
  const s=findSession(activeSessionId);
  if(s){ s.html=document.getElementById('sessionEditor').innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); }
}
function currentHeading(){
  const ed=document.getElementById('sessionEditor'); if(!ed) return null;
  const sel=window.getSelection(); if(!sel || !sel.rangeCount) return null;
  let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
  const h=n && n.closest ? n.closest('h1,h2,h3') : null;
  return h && ed.contains(h) ? h : null;
}
function headingSectionNodes(h){
  const lvl=+h.tagName[1]; const out=[h]; let n=h.nextElementSibling;
  while(n && !(isSessionHeading(n) && +n.tagName[1] <= lvl)){ out.push(n); n=n.nextElementSibling; }
  return out;
}
function moveCurrentHeading(dir){
  const h=currentHeading(); if(!h) return false;
  const nodes=headingSectionNodes(h);
  if(dir<0){
    let prev=h.previousElementSibling;
    while(prev && !isSessionHeading(prev)) prev=prev.previousElementSibling;
    if(!prev) return false;
    nodes.forEach(n=> prev.before(n));
  } else {
    const sec=nodes[nodes.length-1];
    let next=sec.nextElementSibling;
    while(next && !isSessionHeading(next)) next=next.nextElementSibling;
    if(!next) return false;
    const nextNodes=headingSectionNodes(next);
    const last=nextNodes[nextNodes.length-1];
    nodes.forEach(n=> last.after(n));
  }
  return true;
}
function updateStatusBtn(){
  const btn=document.getElementById('sessionStatusBtn');
  if(!btn) return;
  const s=findSession(activeSessionId);
  btn.textContent='Статус: '+(sessionStatusOf(s)==='done' ? 'проведена' : 'запланирована');
}
function toggleSessionStatus(){
  const s=findSession(activeSessionId); if(!s) return;
  s.status=sessionStatusOf(s)==='done' ? 'plan' : 'done';
  s.updated=Date.now();
  scheduleSaveSessions();
  updateStatusBtn();
  renderSessionsList();
}
function duplicateSession(){
  const s=findSession(activeSessionId); if(!s) return;
  newSession(true,{ title:(s.title||'Сессия')+' (копия)', html:s.html||'' });
  renderSessionsList();
}
function carryOverTasks(){
  const s=findSession(activeSessionId); if(!s) return;
  const d=document.createElement('div'); d.innerHTML=s.html||'';
  const open=[...d.querySelectorAll('.org-task')].filter(t=>{
    const cb=t.querySelector('input[type=checkbox]');
    return cb && !(cb.checked || cb.hasAttribute('checked'));
  });
  if(!open.length){ toast('Нет открытых шагов'); return; }
  newSession(true,{ title:'Следующая сессия', html:'<h1>Следующая сессия</h1>'+open.map(t=>t.outerHTML).join('') });
  renderSessionsList();
  toast('Перенесено шагов: '+open.length);
}
function sessionTags(s){
  const text=sessionPlain(s);
  const out=[]; const seen=new Set();
  const re=/(?:^|\s)#([\wа-яёА-ЯЁ-]{2,})/g; let m;
  while((m=re.exec(text))){ const t=m[1].toLowerCase(); if(!seen.has(t)){ seen.add(t); out.push(t); } }
  return out.slice(0,4);
}
function insertSessionTemplate(kind){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const T={
    scene:'<h2>Сцена</h2><p>Где и когда:</p><p>Кто участвует:</p><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Отыграть сцену</span></div>',
    npc:'<h2>НПС</h2><p>Имя и роль:</p><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Чего хочет</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Чего боится</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Секрет</span></div>',
    treasure:'<h2>Сокровище</h2><p>Что нашли и сколько:</p><p>Кому достанется:</p>',
    summary:'<h2>Итоги</h2><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Что изменилось в мире</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Что перенести на следующий раз</span></div>'
  };
  const html=T[kind]; if(!html) return;
  ed.focus(); ensureEditorCaret(ed); insertHtmlAtCaret(html);
}
function renderSessionsList(){
  const box=document.getElementById('sessionsList');
  if(!box) return;
  const q=sessionQuery();
  const list=sessions.filter(s=>{
    if(!q) return true;
    return ((s.title||'')+' '+sessionPlain(s)).toLowerCase().replace(/ё/g,'е').includes(q);
  });
  if(!sessions.length){ box.innerHTML='<div class="hint" style="padding:8px">Нет сессий</div>'; return; }
  if(!list.length){ box.innerHTML='<div class="hint" style="padding:8px">Ничего не найдено</div>'; return; }
  box.innerHTML = list.map(s=>{
    const st=sessionTaskStats(s);
    const done=sessionStatusOf(s)==='done';
    return `<div class="session-item ${s.id===activeSessionId?'active':''}" data-sid="${s.id}">
      <div class="si-title">${escapeHtml(s.title||'Без названия')}</div>
      <div class="si-meta">
        <span class="si-date">${escapeHtml(sessionDate(s))}</span>
        ${st.total ? `<span class="si-progress">${st.done}/${st.total}</span>` : ''}
        ${done ? '<span class="si-status">проведена</span>' : ''}
      </div>
      <div class="si-excerpt">${escapeHtml(sessionPlain(s).slice(0,90)||'Пустая сессия')}</div>
      ${sessionTags(s).length ? `<div class="si-tags">${sessionTags(s).map(t=>`<span class="si-tag" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
  box.querySelectorAll('[data-sid]').forEach(el=> el.addEventListener('click', ()=> selectSession(el.dataset.sid)));
}
function selectSession(id){
  const s=findSession(id); if(!s) return;
  activeSessionId=id;
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value = s.title||'';
  if(ed){ ed.innerHTML = hydrateSessionHtml(s.html||''); applySavedFolds(s); }
  const sv=document.getElementById('sessionSaved'); if(sv) sv.textContent='';
  renderSessionsList();
  updateSessionStats();
  updateStatusBtn();
  if(typeof renderSessionLinks==='function') renderSessionLinks();
}
function openSessionById(id){
  if(!findSession(id)) return;
  showTab('sessions');
  ensureSessions();
  selectSession(id);
}
function newSession(silent, opts){
  const o=opts||{};
  const now=Date.now();
  const s={ id:'s'+now.toString(36)+Math.random().toString(36).slice(2,6),
    title:o.title || ('Сессия '+new Date(now).toLocaleDateString('ru-RU')),
    html:o.html||'', links:[], updated:now, status:'plan', folds:[],
    date:localIsoDate(now) };
  sessions.unshift(s);
  persistSessions();
  activeSessionId=s.id;
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value=s.title;
  if(ed){ ed.innerHTML=s.html||''; applySavedFolds(s); }
  renderSessionsList();
  if(typeof renderSessionLinks==='function') renderSessionLinks();
  if(!silent){ scheduleSaveSessions(); }
}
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
      if(searchEl){ searchEl.value='#'+tag.dataset.tag; renderSessionsList(); }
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
  if(ed) ed.addEventListener('input', ()=>{
    const s=findSession(activeSessionId); if(!s) return;
    s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions();
  });
  if(ed){
    ed.addEventListener('click', e=>{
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
      if(e.shiftKey && e.key==='Enter' && hNow){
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
        else cycleSessionHeading();
        return;
      }
      if(e.key==='Enter' && !e.shiftKey && !e.altKey){
        const sel=window.getSelection();
        if(!sel || !sel.rangeCount) return;
        let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
        const task=n && n.closest ? n.closest('.org-task') : null;
        if(!task || !ed.contains(task)) return;
        e.preventDefault();
        const nt=task.cloneNode(true);
        nt.querySelectorAll('input').forEach(cb=>{ cb.checked=false; cb.removeAttribute('checked'); });
        const txt=nt.querySelector('.org-task-text'); if(txt) txt.textContent='';
        task.after(nt);
        if(txt){
          const r=document.createRange(); r.selectNodeContents(txt); r.collapse(false);
          sel.removeAllRanges(); sel.addRange(r);
        }
      }
    });
    ed.addEventListener('change', e=>{
      const cb=e.target && e.target.closest ? e.target.closest('.org-check') : null;
      if(!cb) return;
      cb.toggleAttribute('checked', cb.checked);
      const s=findSession(activeSessionId);
      if(s){ s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); updateSessionStats(); }
    });
    document.getElementById('sessionTaskBtn')?.addEventListener('click', ()=> insertSessionTask('Новый шаг'));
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
  bindSessionToolbar();
}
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

/* ── помощники форматирования редактора сессий ── */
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
  // перетаскивание файла в редактор
  ed.addEventListener('drop', e=>{
    const dt=e.dataTransfer; if(!dt) return;
    const f=[...(dt.files||[])].find(x=>/^image\//.test(x.type));
    if(f){ e.preventDefault(); insertImageIntoSession(f); afterEdit(); }
  });
  function afterEdit(){
    const s=findSession(activeSessionId); if(s){ s.html=ed.innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); }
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

/* ════════════ Экспорт сессии в Markdown / PDF ════════════ */
function htmlToMarkdown(html){
  const root=document.createElement('div'); root.innerHTML=html||'';
  function walk(node){
    if(node.nodeType===3) return node.nodeValue;
    if(node.nodeType!==1) return '';
    const tag=node.nodeName.toLowerCase();
    const inner=Array.from(node.childNodes).map(walk).join('');
    switch(tag){
      case 'h1': return '\n# '+inner.trim()+'\n';
      case 'h2': return '\n## '+inner.trim()+'\n';
      case 'h3': return '\n### '+inner.trim()+'\n';
      case 'h4': return '\n#### '+inner.trim()+'\n';
      case 'strong': case 'b': return '**'+inner+'**';
      case 'em': case 'i': return '_'+inner+'_';
      case 's': case 'strike': case 'del': return '~~'+inner+'~~';
      case 'u': return inner;
      case 'code': return '`'+inner+'`';
      case 'pre': return '\n```\n'+node.textContent.replace(/\n+$/,'')+'\n```\n';
      case 'blockquote': return '\n> '+inner.trim().replace(/\n/g,'\n> ')+'\n';
      case 'a': {
        const cid=node.getAttribute('data-card-open');
        if(cid) return '[['+inner.trim()+']]';
        return '['+inner+']('+(node.getAttribute('href')||'')+')';
      }
      case 'img': return '!['+(node.getAttribute('alt')||'')+']('+(node.getAttribute('src')||'')+')';
      case 'ul': return '\n'+Array.from(node.children).map(li=>'- '+li.textContent.trim()).join('\n')+'\n';
      case 'ol': return '\n'+Array.from(node.children).map((li,i)=>(i+1)+'. '+li.textContent.trim()).join('\n')+'\n';
      case 'li': return inner;
      case 'br': return '\n';
      case 'hr': return '\n---\n';
      case 'p': case 'div': return '\n'+inner+'\n';
      case 'button': return '';
      default: return inner;
    }
  }
  let md=walk(root);
  md=md.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  return md;
}
/* Сохранение файла: в браузере — скачивание, в Tauri — диалог + запись на диск */
async function saveFile(name, content, mime){
  const blob = (content instanceof Blob)
    ? content
    : new Blob([content], { type: mime || 'application/octet-stream' });
  const T = window.__TAURI__;
  if(T && T.dialog && T.core && typeof T.core.invoke === 'function'){
    try{
      const path = await T.dialog.save({ defaultPath: name });
      if(!path) return false;
      const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
      await T.core.invoke('save_file', { path, contents: bytes });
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

function downloadFile(name, content, mime){
  saveFile(name, content, mime || 'text/plain;charset=utf-8');
}
function safeFileName(name){ return String(name||'session').replace(/[\/\\:*?"<>|]+/g,'_').slice(0,80); }

/* Внешние ссылки: в нативном приложении вебвью не открывает target="_blank" сам */
function openExternalLink(url){
  const T = window.__TAURI__;
  if(T && T.core && typeof T.core.invoke === 'function'){
    T.core.invoke('open_external', { url }).catch(err=>{
      toast('Не удалось открыть ссылку: ' + (err && err.message ? err.message : err));
    });
    return true;
  }
  return false;
}
document.addEventListener('click', e=>{
  const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if(!a) return;
  const href = a.getAttribute('href') || '';
  if(!/^https?:\/\//i.test(href)) return;
  if(openExternalLink(a.href)) e.preventDefault();
});
function exportSessionMd(){
  const s=findSession(activeSessionId); if(!s){ uiAlert('Нет активной сессии'); return; }
  let md='# '+(s.title||'Сессия')+'\n\n'+htmlToMarkdown(hydrateSessionHtml(s.html||''));
  const linked=(s.links||[]).map(id=> (typeof findBlock==='function'? findBlock(id):null)).filter(Boolean);
  if(linked.length) md += '\n\n## Связанные карточки\n'+linked.map(b=>'- '+(b.title||'Карточка')).join('\n');
  downloadFile(safeFileName(s.title)+'.md', md, 'text/markdown;charset=utf-8');
}
function exportSessionPdf(){
  const s=findSession(activeSessionId); if(!s){ uiAlert('Нет активной сессии'); return; }
  const bodyHtml=hydrateSessionHtml(s.html||'');
  const linked=(s.links||[]).map(id=> (typeof findBlock==='function'? findBlock(id):null)).filter(Boolean);
  const linkedHtml = linked.length
    ? `<h2>Связанные карточки</h2><ul>${linked.map(b=>'<li>'+escapeHtml(b.title||'Карточка')+'</li>').join('')}</ul>`
    : '';
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>${escapeHtml(s.title||'Сессия')}</title>
    <style>
      body{font-family:-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;max-width:800px;margin:24px auto;padding:0 20px;line-height:1.6;font-size:14px}
      h1{font-size:24px;margin:0 0 14px}h2{font-size:19px}h3{font-size:16px}
      blockquote{border-left:3px solid #999;margin:10px 0;padding:4px 12px;color:#555}
      pre{background:#f4f4f4;padding:10px;border-radius:6px;white-space:pre-wrap;font-size:12px}
      code{background:#f4f4f4;padding:1px 4px;border-radius:3px}
      a{color:#1155cc} img{max-width:100%}
    </style></head><body><h1>${escapeHtml(s.title||'Сессия')}</h1>${bodyHtml}${linkedHtml}</body></html>`;
  if(window.__TAURI__ && window.__TAURI__.dialog){
    saveFile(safeFileName(s.title||'Сессия')+'.html', html, 'text/html;charset=utf-8');
    toast('Файл сохранён — откройте его в браузере и напечатайте в PDF');
    return;
  }
  const frame=document.createElement('iframe');
  frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  const doc=frame.contentWindow.document;
  doc.open(); doc.write(html); doc.close();
  setTimeout(()=>{
    try{ frame.contentWindow.focus(); frame.contentWindow.print(); }
    catch(e){ uiAlert('Не удалось открыть печать: '+e.message); }
    setTimeout(()=>frame.remove(), 1500);
  }, 400);
}


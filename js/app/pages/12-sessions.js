/* ════════════ Сессии (редактор в стиле Obsidian) ════════════ */
const STORE_SESSIONS = KEYS.sessions;
/** @type {Session[]} */
let sessions = [];
let activeSessionId = null;
let sessionsInited = false;
let sessionFilter = 'all';
let sessionTagFilterValue = '';
let sessionSortNewest = true;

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
function sessionSavedLabel(ts){
  const d=ts ? new Date(ts) : new Date();
  if(Number.isNaN(+d)) return 'Сохранено';
  return 'Сохранено в '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
}
function scheduleSaveSessions(){
  const current=findSession(activeSessionId);
  if(current){
    const last=Array.isArray(current.versions) && current.versions[0];
    if(!last || Date.now()-(last.at||0)>300000) pushSessionVersion(current,'Автосохранение');
  }
  persistSessions();
  const el=document.getElementById('sessionSaved');
  if(el){
    el.textContent='Сохранение…';
    const stamp=Date.now();
    setTimeout(()=>{ if(el) el.textContent=sessionSavedLabel(stamp); }, 350);
  }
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
  const sel=window.getSelection();
  let node=sel && sel.rangeCount ? sel.anchorNode : null;
  if(node && node.nodeType===3) node=node.parentNode;
  const block=node && node.closest ? node.closest('h1,h2,h3,p,li,blockquote,pre,.org-task') : null;
  const task=document.createElement('div');
  task.className='org-task';
  task.innerHTML='<span class="org-task-grip" contenteditable="false" draggable="true" aria-hidden="true" title="Перетащить шаг">⠿</span><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">'+escapeHtml(text||'')+'</span><button type="button" class="org-task-del" contenteditable="false" aria-label="Удалить шаг" title="Удалить шаг"></button>';
  let placed=false;
  if(block && block!==ed && ed.contains(block)){
    block.after(task);
    placed=true;
  } else {
    const tmp='tk'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
    task.setAttribute('data-tmp', tmp);
    if(insertHtmlAtCaret(task.outerHTML)) placed=true;
  }
  if(!placed) return;
  const finalTask=task.isConnected ? task : ed.querySelector('.org-task[data-tmp]');
  if(!finalTask) return;
  finalTask.removeAttribute('data-tmp');
  const txt=finalTask.querySelector('.org-task-text');
  if(txt){ const r=document.createRange(); r.selectNodeContents(txt); r.collapse(false); const s2=window.getSelection(); s2.removeAllRanges(); s2.addRange(r); }
  if(typeof syncSessionEdit==='function') syncSessionEdit();
}
function cycleSessionHeading(){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const sel=window.getSelection(); if(!sel || !sel.rangeCount) return;
  let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
  if(!n || !ed.contains(n)) return;
  if(n.closest && n.closest('.org-task')) return;
  const block=n.closest('h1,h2,h3,p,div,li');
  if(!block || block===ed){
    // «Голый» текст в пустом contenteditable: сначала превращаем его в H1
    try{ document.execCommand('formatBlock', false, 'h1'); }catch(e){}
    return;
  }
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
  d.querySelectorAll('h1,h2,h3,p,li,blockquote,pre,.org-task,summary,a,.sess-dice').forEach(el=> el.append(' '));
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
function sessionStatusOf(s){ const st=s && s.status; return st==='done' ? 'done' : st==='play' ? 'play' : 'plan'; }
function sessionStatusLabel(st){ return st==='done' ? 'проведена' : st==='play' ? 'идёт' : 'запланирована'; }
function sessionModeOf(s){ return s && (s.mode==='play'||s.mode==='recap') ? s.mode : 'prep'; }
function applySessionMode(){
  const s=findSession(activeSessionId);
  const mode=sessionModeOf(s);
  const wrap=document.querySelector('.sessions-wrap');
  if(wrap){ wrap.classList.toggle('mode-play',mode==='play'); wrap.classList.toggle('mode-recap',mode==='recap'); }
  document.querySelectorAll('[data-smode]').forEach(b=> b.setAttribute('aria-pressed', b.dataset.smode===mode?'true':'false'));
}
function setSessionMode(mode){
  const s=findSession(activeSessionId); if(!s) return;
  s.mode=['play','recap'].includes(mode)?mode:'prep';
  s.updated=Date.now();
  scheduleSaveSessions();
  applySessionMode();
}
function sessionMonthLabel(s){
  const raw=s && s.date ? s.date+'T00:00:00' : null;
  const d=raw ? new Date(raw) : new Date((s && (s.updated||s.created)) || Date.now());
  if(Number.isNaN(+d)) return 'Без даты';
  return d.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
}
function sessionParticipants(s){
  return ((s && s.links)||[]).map(id=> (typeof findBlock==='function' ? findBlock(id) : null)).filter(b=> b && b.type==='pc');
}
function updateSessionMeta(){
  const s=findSession(activeSessionId);
  const dateEl=document.getElementById('sessionDate');
  if(dateEl) dateEl.value = s ? (s.date || localIsoDate(s.created||Date.now())) : '';
  const st=sessionStatusOf(s);
  document.querySelectorAll('[data-sstatus]').forEach(b=> b.setAttribute('aria-pressed', b.dataset.sstatus===st ? 'true' : 'false'));
  const parts=document.getElementById('sessionParticipants');
  if(parts){
    const pcs=sessionParticipants(s);
    parts.innerHTML = pcs.length
      ? pcs.map(b=>`<button type="button" class="sm-chip pc" data-meta-card="${b.id}" title="${escapeHtml(b.title||'')}">${escapeHtml(b.title||'Персонаж')}</button>`).join('')
      : '<button type="button" class="sm-chip" data-meta-link="1">＋ Участники</button>';
  }
  const tags=document.getElementById('sessionMetaTags');
  if(tags){
    const list=sessionTags(s);
    tags.innerHTML = list.map(t=>`<button type="button" class="sm-chip tag" data-meta-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`).join('');
  }
  applySessionMode();
}
function setSessionStatus(status){
  const s=findSession(activeSessionId); if(!s) return;
  const next=['plan','play','done'].includes(status) ? status : 'plan';
  if(next===sessionStatusOf(s)) return;
  if(next==='done'){
    pushSessionVersion(s,'Завершение сессии');
    s.snapshot={ html:s.html||'', title:s.title||'', at:Date.now() };
  }
  s.status=next;
  s.updated=Date.now();
  scheduleSaveSessions();
  updateStatusBtn();
  updateSessionMeta();
  renderSessionsList();
}
function sessionQuery(){ const el=document.getElementById('sessionSearch'); return el ? String(el.value||'').trim().toLowerCase().replace(/ё/g,'е') : ''; }
function updateSessionStats(){
  const el=document.getElementById('sessionStats');
  if(!el) return;
  const s=findSession(activeSessionId);
  const st=sessionTaskStats(s);
  el.textContent = st.total ? (st.done+'/'+st.total+' шагов') : '';
  if(typeof renderSessionRail==='function') renderSessionRail();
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
  if(s){ s.html=document.getElementById('sessionEditor').innerHTML.replace(/\u200b/g,''); s.updated=Date.now(); scheduleSaveSessions(); scheduleSessionRail(); }
}
function currentHeading(){
  const ed=document.getElementById('sessionEditor'); if(!ed) return null;
  const sel=window.getSelection(); if(!sel || !sel.rangeCount) return null;
  let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
  const h=n && n.closest ? n.closest('h1,h2,h3') : null;
  return h && ed.contains(h) ? h : null;
}
/* Каретка стоит в начале или конце текста шага — для удаления шага клавишей */
function caretAtTaskEdge(task, edge){
  if(!task) return false;
  const txt=task.querySelector('.org-task-text');
  if(!txt) return false;
  const sel=window.getSelection();
  if(!sel || !sel.rangeCount || !sel.isCollapsed) return false;
  const r=sel.getRangeAt(0);
  if(!task.contains(r.startContainer)) return false;
  const before=document.createRange();
  before.selectNodeContents(txt);
  before.setEnd(r.startContainer, r.startOffset);
  if(edge==='start') return before.toString()==='';
  const after=document.createRange();
  after.selectNodeContents(txt);
  after.setStart(r.startContainer, r.startOffset);
  return after.toString()==='';
}
function ensureTaskDeleteButtons(ed){
  if(!ed) return;
  ed.querySelectorAll('.org-task').forEach(task=>{
    if(!task.querySelector('.org-task-grip')){
      const g=document.createElement('span');
      g.className='org-task-grip'; g.contentEditable='false'; g.draggable=true;
      g.setAttribute('aria-hidden','true'); g.title='Перетащить шаг';
      g.textContent='⠿';
      task.insertBefore(g, task.firstChild);
    }
    if(task.querySelector('.org-task-del')) return;
    const b=document.createElement('button');
    b.type='button'; b.className='org-task-del'; b.contentEditable='false';
    b.setAttribute('aria-label','Удалить шаг'); b.title='Удалить шаг';
    task.appendChild(b);
  });
}
function deleteSessionTask(task){
  const ed=document.getElementById('sessionEditor');
  if(!ed || !task) return;
  const sel=window.getSelection();
  const parent=task.parentNode;
  const next=task.nextElementSibling;
  const prev=task.previousElementSibling;
  const after=task.nextSibling;
  const neighbour=(next && next.classList && next.classList.contains('org-task')) ? next
    : (prev && prev.classList && prev.classList.contains('org-task')) ? prev : null;
  task.remove();
  let target=null;
  if(neighbour){
    target=neighbour.querySelector('.org-task-text');
  } else {
    const p=document.createElement('p');
    p.appendChild(document.createElement('br'));
    if(parent && after && after.parentNode===parent) parent.insertBefore(p, after);
    else if(parent) parent.appendChild(p);
    else ed.appendChild(p);
    target=p;
  }
  if(target && sel){
    const r=document.createRange();
    if(target.tagName==='P'){ r.selectNodeContents(target); r.collapse(true); }
    else if(neighbour===prev){ r.selectNodeContents(target); r.collapse(false); }
    else { r.selectNodeContents(target); r.collapse(true); }
    sel.removeAllRanges(); sel.addRange(r);
  }
  syncSessionEdit();
  updateSessionStats();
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
  btn.textContent='Статус: '+sessionStatusLabel(sessionStatusOf(s));
  const rb=document.getElementById('sessionRestore');
  if(rb){
    rb.hidden=!(s && s.snapshot && s.snapshot.html!=null);
    if(!rb.hidden){
      const at=s.snapshot.at ? new Date(s.snapshot.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}) : '';
      rb.textContent='↺ Вернуть снимок'+(at?' '+at:'');
    }
  }
}
function toggleSessionStatus(){
  const s=findSession(activeSessionId); if(!s) return;
  setSessionStatus(sessionStatusOf(s)==='done' ? 'plan' : 'done');
}
function duplicateSession(){
  const s=findSession(activeSessionId); if(!s) return;
  newSession(true,{ title:(s.title||'Сессия')+' (копия)', html:s.html||'' });
  renderSessionsList();
}
function carryOverTasks(){
  const s=findSession(activeSessionId); if(!s) return;
  pushSessionVersion(s,'Перед переносом шагов');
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
  ed.focus(); ensureEditorCaret(ed); if(!insertHtmlAtCaret(html)) return;
  ensureTaskDeleteButtons(ed);
  if(typeof syncSessionEdit==='function') syncSessionEdit();
}
function allSessionTags(){
  const set=new Set();
  sessions.forEach(s=> sessionTags(s).forEach(t=>set.add(t)));
  return [...set].sort((a,b)=>a.localeCompare(b,'ru'));
}
function updateSessionTagOptions(){
  const sel=document.getElementById('sessionTagFilter');
  if(!sel) return;
  const tags=allSessionTags();
  const cur=sel.value||sessionTagFilterValue||'';
  sel.innerHTML='<option value="">Все теги</option>'+tags.map(t=>`<option value="${escapeHtml(t)}">#${escapeHtml(t)}</option>`).join('');
  if(tags.includes(cur)) sel.value=cur;
  else { sel.value=''; sessionTagFilterValue=''; }
}
function renderSessionsList(){
  const box=document.getElementById('sessionsList');
  if(!box) return;
  updateSessionTagOptions();
  const q=sessionQuery();
  const list=sessions.filter(s=>{
    const st=sessionStatusOf(s);
    if(sessionFilter!=='all' && st!==sessionFilter) return false;
    if(sessionTagFilterValue && !sessionTags(s).includes(sessionTagFilterValue)) return false;
    if(!q) return true;
    return ((s.title||'')+' '+sessionPlain(s)).toLowerCase().replace(/ё/g,'е').includes(q);
  }).sort((a,b)=>{
    const da=String(a.date||''), db=String(b.date||'');
    if(da!==db) return sessionSortNewest ? db.localeCompare(da) : da.localeCompare(db);
    const ua=a.updated||a.created||0, ub=b.updated||b.created||0;
    return sessionSortNewest ? ub-ua : ua-ub;
  });
  if(!sessions.length){ box.innerHTML='<div class="hint" style="padding:8px">Нет сессий</div>'; return; }
  if(!list.length){ box.innerHTML='<div class="hint" style="padding:8px">Ничего не найдено</div>'; return; }
  let html='', lastGroup=null;
  list.forEach(s=>{
    const st=sessionTaskStats(s);
    const status=sessionStatusOf(s);
    const group=sessionMonthLabel(s);
    if(group!==lastGroup){
      lastGroup=group;
      html+=`<div class="si-group">${escapeHtml(group)}</div>`;
    }
    html+=`<div class="session-item ${s.id===activeSessionId?'active':''}" data-sid="${s.id}">
      <div class="si-title">${escapeHtml(s.title||'Без названия')}</div>
      <div class="si-meta">
        <span class="si-date">${escapeHtml(sessionDate(s))}</span>
        ${st.total ? `<span class="si-progress">${st.done}/${st.total}</span>` : ''}
        ${status!=='plan' ? `<span class="si-status">${sessionStatusLabel(status)}</span>` : ''}
      </div>
      <div class="si-excerpt">${escapeHtml(sessionPlain(s).slice(0,90)||'Пустая сессия')}</div>
      ${sessionTags(s).length ? `<div class="si-tags">${sessionTags(s).map(t=>`<span class="si-tag" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</span>`).join('')}</div>` : ''}
    </div>`;
  });
  box.innerHTML=html;
  box.querySelectorAll('[data-sid]').forEach(el=> el.addEventListener('click', ()=> selectSession(el.dataset.sid)));
}

function selectSession(id){
  const s=findSession(id); if(!s) return;
  if(activeSessionId && activeSessionId!==id){
    const prev=findSession(activeSessionId);
    if(prev){ prev.html=document.getElementById('sessionEditor')?.innerHTML.replace(/\u200b/g,'') || prev.html; pushSessionVersion(prev,'Перед переключением'); }
  }
  activeSessionId=id;
  const titleEl=document.getElementById('sessionTitle');
  const ed=document.getElementById('sessionEditor');
  if(titleEl) titleEl.value = s.title||'';
  if(ed){ ed.innerHTML = hydrateSessionHtml(s.html||''); applySavedFolds(s); ensureTaskDeleteButtons(ed); }
  const sv=document.getElementById('sessionSaved');
  if(sv) sv.textContent = s.updated ? sessionSavedLabel(s.updated) : '';
  renderSessionsList();
  updateSessionStats();
  updateStatusBtn();
  updateSessionMeta();
  if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  if(typeof updateHistoryButtons==='function') updateHistoryButtons();
  if(typeof renderSessionLinks==='function') renderSessionLinks();
  if(typeof renderSessionRail==='function') renderSessionRail();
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
  if(ed){ ed.innerHTML=s.html||''; applySavedFolds(s); ensureTaskDeleteButtons(ed); }
  const sv=document.getElementById('sessionSaved'); if(sv) sv.textContent=sessionSavedLabel(now);
  renderSessionsList();
  if(typeof renderSessionLinks==='function') renderSessionLinks();
  if(typeof updateSessionEmpty==='function') updateSessionEmpty();
  updateSessionMeta();
  if(typeof renderSessionRail==='function') renderSessionRail();
  const sw=document.querySelector('.sessions-wrap');
  if(sw && window.matchMedia && window.matchMedia('(max-width:820px)').matches && !sw.classList.contains('list-collapsed')){
    document.getElementById('sessionsListToggle')?.click();
  }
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
  if(ed) ed.addEventListener('input', ()=>{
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
      if((e.key==='Backspace' || e.key==='Delete') && !e.ctrlKey && !e.metaKey && !e.altKey){
        const sel=window.getSelection();
        if(sel && sel.rangeCount && sel.isCollapsed){
          let n=sel.anchorNode; if(n && n.nodeType===3) n=n.parentNode;
          const task=n && n.closest ? n.closest('.org-task') : null;
          if(task && ed.contains(task)){
            const txt=task.querySelector('.org-task-text');
            const empty=!txt || !txt.textContent.trim();
            if(empty || (e.key==='Backspace' && caretAtTaskEdge(task,'start')) || (e.key==='Delete' && caretAtTaskEdge(task,'end'))){
              e.preventDefault();
              deleteSessionTask(task);
              return;
            }
          }
        }
      }
      if(e.shiftKey && !e.altKey && e.key==='Enter' && hNow){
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
        else { cycleSessionHeading(); scheduleSessionRail(); }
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
        const txt=nt.querySelector('.org-task-text');
        if(txt) txt.textContent='\u200b';
        task.after(nt);
        ensureTaskDeleteButtons(ed);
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
  bindSessionToolbar();
  if(typeof bindSessionUX==='function') bindSessionUX();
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


/* ════════════ Сессии: пустое состояние, slash-меню, подсказки, фокус ════════════ */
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
let sessionRailTimer=0;
function scheduleSessionRail(){
  clearTimeout(sessionRailTimer);
  sessionRailTimer=setTimeout(()=>{ if(typeof renderSessionRail==='function') renderSessionRail(); }, 180);
}
function syncSessionEdit(){
  const ed=document.getElementById('sessionEditor');
  const s=findSession(activeSessionId);
  if(!ed || !s) return;
  s.html=ed.innerHTML.replace(/\u200b/g,'');
  s.updated=Date.now();
  scheduleSaveSessions();
  updateSessionEmpty();
  updateHistoryButtons();
  scheduleSessionRail();
}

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
function pushSessionVersion(s, reason){
  if(!s) return;
  const html=s.html||'';
  if(!html.trim()) return;
  if(!Array.isArray(s.versions)) s.versions=[];
  const title=s.title||'';
  const last=s.versions[0];
  if(last && (last.html||'')===html && (last.title||'')===title) return;
  s.versions.unshift({ html, title, at:Date.now(), reason:reason||'Изменение' });
  s.versions=s.versions.slice(0,20);
}
function sessionVersionTime(ts){
  const d=new Date(ts||Date.now());
  return d.toLocaleDateString('ru-RU',{day:'2-digit',month:'short'})+' '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
}
function renderSessionHistory(){
  const list=document.getElementById('sessionHistoryList');
  if(!list) return;
  const s=findSession(activeSessionId);
  if(!s || !Array.isArray(s.versions) || !s.versions.length){
    list.innerHTML='<div class="sh-empty">Пока нет сохранённых версий. Снимок создаётся автоматически при работе и завершении сессии.</div>';
    return;
  }
  list.innerHTML=s.versions.map((v,i)=>{
    const preview=sessionPlain({html:v.html||''}).slice(0,110)||'Пустая версия';
    return `<div class="sh-row">
      <div class="sh-main"><b>${escapeHtml(v.reason||'Версия')}</b><small>${escapeHtml(sessionVersionTime(v.at))} · ${escapeHtml(preview)}</small></div>
      <button type="button" data-version-restore="${i}">Вернуть</button>
    </div>`;
  }).join('');
}
function openSessionHistory(){
  renderSessionHistory();
  const modal=document.getElementById('sessionHistoryModal');
  if(modal) openModal(modal, document.getElementById('sessionHistoryBtn'));
}
async function restoreSessionVersion(index){
  const s=findSession(activeSessionId);
  if(!s || !Array.isArray(s.versions) || !s.versions[index]) return;
  const src=s.versions[index];
  if(!src) return;
  const modal=document.getElementById('sessionHistoryModal');
  if(modal) closeModal(modal);
  if(!(await uiConfirm('Вернуть эту версию? Текущий текст будет заменён.'))){ openSessionHistory(); return; }
  pushSessionVersion(s,'Перед восстановлением');
  s.html=src.html||'';
  s.title=src.title||s.title;
  s.updated=Date.now();
  selectSession(s.id);
  scheduleSaveSessions();
  toast('Версия восстановлена');
}
function renderSessionRail(){
  const body=document.getElementById('sessionRailBody');
  if(!body) return;
  const s=findSession(activeSessionId);
  if(!s){ body.innerHTML='<div class="sr-empty">Сессия не выбрана</div>'; return; }
  const ed=document.getElementById('sessionEditor');
  const heads=ed ? [...ed.querySelectorAll('h1,h2,h3')] : [];
  const tasks=ed ? [...ed.querySelectorAll('.org-task')] : [];
  let html='';
  html+='<div class="sr-section"><span class="sr-title">Структура</span>';
  html+=heads.length ? heads.map((h,i)=>`<button type="button" class="sr-row" data-rail-head="${i}" style="padding-left:${5+(+h.tagName[1]-1)*9}px">${escapeHtml((h.textContent||'Без названия').trim().slice(0,60)||'Без названия')}</button>`).join('') : '<div class="sr-empty">Заголовков пока нет</div>';
  html+='</div>';
  html+='<div class="sr-section"><span class="sr-title">Открытые шаги</span>';
  const open=tasks.map((t,i)=>({t,i})).filter(x=>{ const cb=x.t.querySelector('input[type=checkbox]'); return cb && !(cb.checked||cb.hasAttribute('checked')); });
  html+=open.length ? open.map(x=>`<div class="sr-row task" data-rail-task-row="${x.i}"><input type="checkbox" class="sr-check" data-rail-task="${x.i}"><span class="sr-task-text">${escapeHtml((x.t.textContent||'').trim().slice(0,70)||'Шаг')}<button type="button" class="sr-carry" data-rail-carry="${x.i}" title="Перенести этот шаг в новую сессию">→</button></span></div>`).join('') : '<div class="sr-empty">Все шаги закрыты</div>';
  html+='</div>';
  const cards=(s.links||[]).map(id=>findBlock(id)).filter(Boolean);
  html+='<div class="sr-section"><span class="sr-title">Карточки</span>';
  html+=cards.length ? `<div class="sr-chips">${cards.map(b=>`<button type="button" class="sr-chip" data-rail-card="${b.id}">${escapeHtml(b.title||'Карточка')}</button>`).join('')}</div>` : '<button type="button" class="sr-row" data-rail-link="1">＋ Связать карточки</button>';
  html+='</div>';
  /** @type {{sid:string,title:string,text:string}|null} */
  let next=null;
  sessions.forEach(ss=>{
    if(next || ss.id===s.id) return;
    const d=document.createElement('div'); d.innerHTML=ss.html||'';
    const t=[...d.querySelectorAll('.org-task')].find(x=>{ const cb=x.querySelector('input[type=checkbox]'); return cb && !(cb.checked||cb.hasAttribute('checked')); });
    if(t) next={sid:ss.id, title:ss.title||'Сессия', text:(t.textContent||'').trim()};
  });
  html+='<div class="sr-section"><span class="sr-title">Дальше</span>';
  html+=next ? `<button type="button" class="sr-row" data-rail-next="${next.sid}">${escapeHtml(next.text||'Открытый шаг')}<small>${escapeHtml(next.title)}</small></button>` : '<div class="sr-empty">Нет открытых шагов в других сессиях</div>';
  html+='</div>';
  body.innerHTML=html;
}
function railScrollTo(selector,index){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const el=[...ed.querySelectorAll(selector)][index]; if(!el) return;
  el.scrollIntoView({block:'center',behavior:'smooth'});
  ed.focus();
}

/* ── поиск и замена в документе ── */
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
function insertSessionBlock(html){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  ed.focus(); ensureEditorCaret(ed);
  const sel=window.getSelection();
  let node=sel && sel.rangeCount ? sel.anchorNode : null;
  if(node && node.nodeType===3) node=node.parentNode;
  const block=node && node.closest ? node.closest('h1,h2,h3,p,li,blockquote,pre,.org-task,.sess-statblock,.sess-secret') : null;
  const box=document.createElement('div');
  box.innerHTML=html;
  const frag=document.createDocumentFragment();
  while(box.firstChild) frag.appendChild(box.firstChild);
  if(block && block!==ed && ed.contains(block)){
    block.after(frag);
  } else if(!insertHtmlAtCaret(html)) return;
  ensureTaskDeleteButtons(ed);
  syncSessionEdit();
}
function insertSessionSecret(){
  insertSessionBlock('<details class="sess-secret"><summary>Секрет</summary><p>Что скрыто от игроков:</p></details>');
}
function insertSessionLoot(){
  insertSessionBlock('<h3>Добыча</h3><ul><li>Предмет или сумма:</li><li>Кому достанется:</li></ul>');
}
function insertSessionEncounter(){
  insertSessionBlock('<h3>Встреча</h3><p>Противники и обстановка:</p><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Выставить инициативу</span></div>');
}
function sessionRollFormula(formula){
  const m=String(formula||'').trim().match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if(!m) return null;
  const count=Math.max(1,Math.min(50,parseInt(m[1]||'1',10)));
  const faces=Math.max(2,Math.min(100,parseInt(m[2],10)));
  const mod=parseInt(m[3]||'0',10)||0;
  let total=mod, rolls=[];
  for(let i=0;i<count;i++){ const r=1+Math.floor(Math.random()*faces); rolls.push(r); total+=r; }
  return { total, rolls, text:(count>1?rolls.join(' + ')+' ':'')+(mod?(mod>0?'+':'')+mod+' ':'')+'= '+total };
}
async function insertSessionDice(){
  const formula=await uiPrompt('Формула броска:','1d20');
  if(!formula) return;
  const f=String(formula).trim();
  insertSessionBlock(`<button type="button" class="sess-dice" contenteditable="false" data-dice="${escapeHtml(f)}">🎲 ${escapeHtml(f)}</button> `);
}
function rollSessionDiceButton(btn){
  if(!btn) return;
  const formula=btn.getAttribute('data-dice')||'1d20';
  const r=sessionRollFormula(formula);
  if(!r){ toast('Формула не распознана'); return; }
  btn.innerHTML='🎲 '+escapeHtml(formula)+' <span class="sess-dice-result">= '+r.total+'</span>';
  btn.title=(r.rolls.length>1?r.rolls.join(' + ')+' = ':'')+r.total;
  syncSessionEdit();
}
function sessionMobEntries(){
  const out=[];
  blocks.filter(b=>b && b.type==='mob').forEach(b=> out.push({ key:'b:'+b.id, title:b.title||'Монстр', sub:blockSummary(b)||'Карточка бестиария' }));
  const best=(window.BESTIARY||[]).concat(typeof BOOKS_CREATURES!=='undefined'?BOOKS_CREATURES:[]);
  best.forEach((m,i)=>{
    if(!m) return;
    const title=m.n||m.en||'Монстр';
    const sub=[m.type, m.cr&&m.cr!=='—'?'CR '+m.cr:'', m.src].filter(Boolean).join(' · ');
    out.push({ key:'m:'+i, title, sub });
  });
  return out;
}
function renderSessionMobList(){
  const list=document.getElementById('sessionMobList');
  if(!list) return;
  const q=String(document.getElementById('sessionMobSearch')?.value||'').toLowerCase().replace(/ё/g,'е');
  const items=sessionMobEntries().filter(x=> !q || (x.title+' '+x.sub).toLowerCase().replace(/ё/g,'е').includes(q)).slice(0,150);
  list.innerHTML=items.length ? items.map(x=>`<button type="button" class="session-pick-row" data-mob-pick="${escapeHtml(x.key)}"><b>${escapeHtml(x.title)}</b><small>${escapeHtml(x.sub||'')}</small></button>`).join('') : '<div class="sr-empty">Монстры не найдены</div>';
}
function openSessionMobPicker(){
  const list=document.getElementById('sessionMobList');
  if(list && !(window.BESTIARY && window.BESTIARY.length)) list.innerHTML='<div class="sr-empty">Загружаю бестиарий…</div>';
  renderSessionMobList();
  const modal=document.getElementById('sessionMobModal');
  if(modal) openModal(modal, document.getElementById('sessionCmdBtn'));
  if(typeof ensureBestiary==='function' && !(window.BESTIARY && window.BESTIARY.length)){
    ensureBestiary().then(()=>renderSessionMobList()).catch(()=>renderSessionMobList());
  }
  setTimeout(()=>document.getElementById('sessionMobSearch')?.focus(),40);
}
function insertMobStatblock(key){
  const str=String(key||'');
  let b=null;
  if(str.startsWith('b:')) b=findBlock(str.slice(2));
  else if(str.startsWith('m:')){
    const best=(window.BESTIARY||[]).concat(typeof BOOKS_CREATURES!=='undefined'?BOOKS_CREATURES:[]);
    const m=best[+str.slice(2)];
    if(m){
      b={ title:m.n||m.en||'Монстр', type:'mob', mdata:{
        type:m.type, cr:m.cr, ac:m.ac, hp:m.hp, sp:m.sp, init:m.init,
        ab_list:m.ab_list||[], sk:m.sk||'', sen:m.sen||'', lang:m.lang||'',
        sav:m.sav||'', imm:m.imm||'', acts:m.acts||[]
      }};
    }
  }
  if(!b) return;
  const html='<div class="sess-statblock" contenteditable="false"><h3>'+escapeHtml(b.title||'Монстр')+'</h3>'+mobStatBlockHtml(b)+'</div>';
  insertSessionBlock(html);
  closeModal(document.getElementById('sessionMobModal'));
  toast('Статблок добавлен');
}
function carrySingleTask(index){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const task=[...ed.querySelectorAll('.org-task')][index]; if(!task) return;
  const title='Следующая сессия';
  newSession(true,{ title, html:'<h1>'+title+'</h1>'+task.outerHTML });
  toast('Шаг перенесён в новую сессию');
}

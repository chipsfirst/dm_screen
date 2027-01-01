import { ShiraStore } from '../core/00-storage.js';
import { hpMaxOf, hpCurOf } from './02-render-hp.js';
/* Главная «Пульт»: продолжить, инструменты и пустое состояние. */
(function(){
  const dash = document.getElementById('homeDashboard');
  const about = document.getElementById('homeAbout');
  const root = document.querySelector('.home-cover, .home-pult');
  if(!dash || !root) return;

  function sessionsCount(){
    if(typeof sessions !== 'undefined' && sessionsInited) return sessions;
    try { const a = JSON.parse(ShiraStore.text('shirma_sessions_v1') || '[]'); return Array.isArray(a) ? a : []; }
    catch(e){ return []; }
  }
  function orderedSessions(){
    const ss = sessionsCount().filter(s => s && s.id);
    const id = activeSessionId || ShiraStore.text('shirma_session_last_v1');
    const chosen = ss.find(s => s.id === id);
    return chosen ? [chosen,...ss.filter(s => s !== chosen)] : ss;
  }
  const coverTitle = document.getElementById('homeTitle');
  const lead = document.getElementById('coverLead');
  const kicker = document.getElementById('coverKicker');
  const welcome = [coverTitle,lead,kicker].map(el => el?.textContent);
  function readState(id){
    try{
      const all = JSON.parse(ShiraStore.text('shirma_session_read_pos_v1') || '{}');
      const p = all && all[id];
      return p && typeof p === 'object' ? p : null;
    }catch(e){ return null; }
  }
  function renderDesk(s, party){
    const desk = document.getElementById('campaignDesk');
    const resume = document.getElementById('coverContinue');
    const active = !!s;
    desk.hidden = !active;
    root.classList.toggle('has-campaign', active);
    document.getElementById('coverEdit').hidden = !active;
    resume.dataset.pult = active ? 'run' : 'session';
    resume.textContent = active ? 'Читать сессию' : 'Создать кампанию';
    const reading = active ? readState(s.id) : null;
    coverTitle.textContent = active ? s.title || 'Без названия' : welcome[0];
    lead.textContent = active ? (reading?.sceneTitle ? 'Место чтения: ' + reading.sceneTitle : 'Откройте сессию — история готова для чтения.') : welcome[1];
    kicker.textContent = active ? ['Текущая сессия',sessionDate(s)].filter(Boolean).join(' · ') : welcome[2];
    if(!active) return;
    const people = document.getElementById('deskParty');
    const tasks = document.getElementById('deskTasks');
    const doc = document.createElement('template');
    doc.innerHTML = s.html || '';
    const steps = [...doc.content.querySelectorAll('.org-task')];
    const pending = steps.filter(el =>
      !el.closest('.sess-secret') && !el.querySelector('input:checked'));
    people.innerHTML = '<h2>Партия · ' + party.length + '</h2>';
    tasks.innerHTML = '<h2>Открытые шаги · ' + pending.length + '</h2>';
    function action(parent,label,kind){
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      if(kind) button.dataset.pult = kind;
      parent.append(button);
      return button;
    }
    for(const pc of party.slice(0,4)){
      const button = action(people,pc.title || 'Без имени');
      button.dataset.recentId = pc.id;
      const max = hpMaxOf(pc);
      if(max){
        const hp = document.createElement('span');
        hp.textContent = hpCurOf(pc) + '/' + max + ' ХП';
        button.append(hp);
      }
    }
    if(!party.length) action(people,'+ Создать героя','newpc');
    if(party.length > 4) action(people,'Вся партия →','charsAll');
    for(const task of pending.slice(0,3)){
      const text = (task.querySelector('.org-task-text') || task).textContent.trim();
      action(tasks,'□  ' + (text || 'Шаг без названия'),'task').dataset.step = String(steps.indexOf(task));
    }
    if(!pending.length) action(tasks,'Открыть план →','session');
    if(pending.length > 3) action(tasks,'Все шаги →','session');
  }
  function mapLabel(){
    try {
      if(typeof maps !== 'undefined' && maps.length){
        const m = maps.find(x => x.id === activeMapId) || maps[0];
        return m ? m.name : '';
      }
      const a = JSON.parse(ShiraStore.text('shirma_map_v1') || '[]');
      return Array.isArray(a) && a[0] ? a[0].name : '';
    } catch(e){ return ''; }
  }
  function pcs(){
    return (typeof blocks !== 'undefined' ? blocks : []).filter(b => b && b.type === 'pc');
  }
  function lastPc(){ const a = pcs(); return a[a.length - 1]; }
  function noteCount(){
    return (typeof blocks !== 'undefined' ? blocks : []).filter(b => b && b.type === 'note').length;
  }
  function setMeta(id, text){
    const el = document.getElementById(id);
    if(el) el.textContent = text;
  }
  const STATUS_ICONS = { session:'sessions', pc:'character', map:'map', battle:'battle' };
  function plain(html){
    try{
      const d = document.createElement('div');
      d.innerHTML = html || '';
      return (d.textContent || '').replace(/\s+/g, ' ').trim();
    }catch(e){
      return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }
  }
  function sessionStats(s){
    let done = 0, total = 0;
    try{
      if(typeof sessionTaskStats === 'function'){
        const st = sessionTaskStats(s);
        done = st.done; total = st.total;
      }
    }catch(e){}
    if(!total && s && s.html){
      total = (String(s.html).match(/class="[^"]*org-task/g) || []).length;
      done = (String(s.html).match(/<input[^>]*checked/g) || []).length;
    }
    return { done, total };
  }
  function renderContinue(ss){
    const s0 = ss[0];
    const sub = document.getElementById('dashSub');
    const prog = document.getElementById('dashProgress');
    const progFill = document.getElementById('dashProgressFill');
    const noteBox = document.getElementById('dashLastNote');
    const noteText = document.getElementById('dashLastNoteText');
    const btn = document.getElementById('dashOpenBtn');
    if(!s0){
      if(sub) sub.textContent = '';
      if(prog) prog.hidden = true;
      if(noteBox) noteBox.hidden = true;
      if(btn) btn.hidden = true;
      return;
    }
    if(btn) btn.hidden = false;
    const parts = [];
    let dateTxt = '', statusTxt = '';
    try{ if(typeof sessionDate === 'function') dateTxt = sessionDate(s0); }catch(e){}
    try{ if(typeof sessionStatusLabel === 'function' && typeof sessionStatusOf === 'function') statusTxt = sessionStatusLabel(sessionStatusOf(s0)); }catch(e){}
    const st = sessionStats(s0);
    if(dateTxt) parts.push(dateTxt);
    if(statusTxt) parts.push('статус: ' + statusTxt);
    if(st.total) parts.push('шаги: ' + st.done + ' из ' + st.total);
    if(sub) sub.textContent = parts.join(' · ');
    if(prog){
      prog.hidden = !st.total;
      if(progFill) progFill.style.width = st.total ? Math.round(st.done / st.total * 100) + '%' : '0%';
    }
    const txt = plain(s0.html);
    if(noteBox && noteText){
      noteText.textContent = txt ? (txt.length > 170 ? txt.slice(0, 170) + '…' : txt) : '';
      noteBox.hidden = !txt;
    }
    if(btn) btn.textContent = 'Открыть сессию';
  }
  function blockKindLabel(b){
    const map = { pc:'Персонаж', mob:'Монстр', note:'Заметка', rule:'Правило', img:'Файл' };
    if(typeof TYPE_LABEL !== 'undefined' && TYPE_LABEL && TYPE_LABEL[b.type]) return TYPE_LABEL[b.type];
    return map[b.type] || 'Карточка';
  }
  function renderRecent(){
    const el = document.getElementById('homeRecent');
    if(!el) return;
    const arr = (typeof blocks !== 'undefined' && Array.isArray(blocks)) ? blocks : [];
    const last = arr.slice(-3).reverse();
    if(!last.length){
      el.innerHTML = '<p class="pult-recent-empty">Карточек пока нет. Создайте героя или заметку.</p>';
      return;
    }
    el.innerHTML = last.map(b => {
      const kind = (b.type === 'pc' || b.type === 'mob' || b.type === 'note') ? b.type : 'other';
      return `<button type="button" class="pult-recent-item" data-recent-id="${escapeHtml(String(b.id))}"><span class="pult-dot pult-dot-${kind}"></span><span class="pult-recent-copy"><b>${escapeHtml(b.title || 'Без названия')}</b><small>${escapeHtml(blockKindLabel(b))}</small></span></button>`;
    }).join('');
  }
  function openBlockById(id){
    showTab('chars');
    setTimeout(()=>{
      const safe = String(id).replace(/"/g, '\\"');
      const el = document.querySelector('#canvas [data-id="' + safe + '"]');
      if(!el) return;
      el.scrollIntoView({ block:'center', behavior:'smooth' });
      const titleEl = el.querySelector('.block-title');
      if(titleEl) titleEl.click();
    }, 90);
  }
  function render(){
    const ss = orderedSessions();
    const pcList = pcs();
    const pc = pcList[pcList.length - 1];
    const map = mapLabel();
    const bp = (typeof battleParts !== 'undefined' ? battleParts : []);
    const notes = noteCount();
    const allCards = (typeof blocks !== 'undefined' ? blocks.length : 0);
    const itemCards = (window.SRD_ITEMS && Array.isArray(window.SRD_ITEMS.items)) ? window.SRD_ITEMS.items.length : 0;
    const stateCards = Array.isArray(window.CONDITIONS_2024) ? window.CONDITIONS_2024.length : 0;
    const empty = !ss.length && !pcList.length && !map && !bp.length;
    setMeta('ppPartyMeta', 'в партии: ' + pcList.length);
    setMeta('ppInitMeta', bp.length ? 'в бою: ' + bp.length : 'из партии: ' + pcList.length);
    setMeta('ppNpcMeta', 'заметок: ' + notes);
    setMeta('ppItemsMeta', itemCards ? 'карточек: ' + itemCards : 'SRD 5.2.1');
    setMeta('ppStateMeta', stateCards ? 'состояний: ' + stateCards : 'карточки и жетоны');
    setMeta('ppBattleMeta', bp.length ? 'участников: ' + bp.length : 'нет боя');
    setMeta('ppScreenMeta', 'карточек: ' + allCards);
    setMeta('homePrintMeta', '8 наборов');
    renderDesk(ss[0],pcList);
    const start = document.getElementById('pultStart');
    const title = document.getElementById('dashTitle');
    const box = document.getElementById('dashLast');

    if(start) start.hidden = !empty;
    if(box){
      box.hidden = empty;
      box.innerHTML = empty ? '' : [
        { kind:'session', kicker:'Сессия', value: ss[0] ? ss[0].title : 'Не начата', meta: ss[0] ? 'открыть' : 'создать' },
        { kind:'pc', kicker:'Персонаж', value: pc ? pc.title : 'Нет персонажа', meta: pc ? 'открыть' : 'создать' },
        { kind:'map', kicker:'Карта', value: map || 'Не создана', meta: map ? 'открыть' : 'создать' },
        { kind:'battle', kicker:'Бой', value: bp.length ? bp.length + ' участников' : 'Не начат', meta: bp.length ? 'открыть' : 'собрать' }
      ].map(r => `<button type="button" class="pult-status-item" data-kind="${r.kind}" data-dash-open="${r.kind}" title="${escapeHtml(r.value)}"><span class="psi-ico">${typeof gi === 'function' ? gi(STATUS_ICONS[r.kind]) : ''}</span><span class="psi-kicker">${r.kicker}</span><b>${escapeHtml(r.value)}</b><small>${r.meta}</small></button>`).join('');
    }
    if(title) title.textContent = empty ? 'Начать кампанию' : (ss[0] && ss[0].title ? ss[0].title : 'За столом');
    renderContinue(ss);
    renderRecent();
    dash.dataset.ready = '1';
  }
  function openPcById(id){
    showTab('chars');
    setTimeout(()=>{
      const safe = String(id).replace(/"/g, '\\"');
      const el = document.querySelector('#canvas [data-id="' + safe + '"]');
      if(el) el.scrollIntoView({ block:'center', behavior:'smooth' });
    }, 90);
  }
  function openPcCard(){
    const pc = lastPc();
    if(!pc){
      if(window.openCharacterBuilder) window.openCharacterBuilder();
      else showTab('chars');
      return;
    }
    openPcById(pc.id);
  }
  async function open(kind, step){
    if(['session','newsession','run','task','edit'].includes(kind)){
      const id = orderedSessions()[0]?.id;
      showTab('sessions');
      await ensureSessions();
      if(kind === 'newsession' || !sessions.length) document.getElementById('sessionNew')?.click();
      else {
        if(id && id !== activeSessionId && findSession(id)) selectSession(id);
        if(kind === 'task'){
          document.getElementById('sessionReader').dispatchEvent(new CustomEvent('run-task',{detail:Number(step)}));
        }else if(kind === 'edit'){
          document.getElementById('sessionReader').hidden = true;
          document.getElementById('sessionEditor')?.focus({preventScroll:true});
        }else if(window.ShiraRun && typeof window.ShiraRun.open === 'function'){
          window.ShiraRun.open();
        }
      }
    } else if(kind === 'pc'){
      openPcCard();
    } else if(kind === 'newpc'){
      if(window.openCharacterBuilder) window.openCharacterBuilder();
      else showTab('chars');
    } else if(kind === 'map'){
      showTab('map');
      if(!mapLabel() && typeof addFullScreenMap === 'function') addFullScreenMap();
    } else if(kind === 'battle'){
      showTab('battle');
    } else if(kind === 'dice'){
      const dt = document.getElementById('diceTrayToggle');
      if(dt) dt.click();
    } else if(kind === 'charsAll'){
      showTab('chars');
    } else if(kind === 'mob' || kind === 'rules' || kind === 'gen' || kind === 'library' || kind === 'content'){
      const command = kind === 'mob' ? 'bestiary' : kind;
      if(window.ShiraCommands) window.ShiraCommands.run(command);
    }
    setTimeout(render, 250);
  }
  function openPrint(kind){
    if(kind === 'hub'){
      if(typeof window.openPrintKit === 'function') window.openPrintKit();
      else if(window.ShiraLazyPrint) window.ShiraLazyPrint.open();
      else toast('Печать недоступна');
      return;
    }
    if(kind === 'handouts'){ document.getElementById('btnHandouts')?.click(); return; }
    if(kind === 'battle'){ document.getElementById('btnPrintBattle')?.click(); return; }
    if(kind === 'screen'){ document.getElementById('btnPrintAll')?.click(); return; }
    if(typeof window.openPrintKit === 'function') window.openPrintKit(kind);
    else toast('Печать недоступна');
  }
  function show(on){
    dash.hidden = !on;
    if(about) about.hidden = on;
    if(on) render();
  }
  root.addEventListener('click', e => {
    const printAct = e.target.closest('[data-print-act]');
    if(printAct){ e.preventDefault(); openPrint(printAct.dataset.printAct); return; }
    const pult = e.target.closest('[data-pult]');
    if(pult){ e.preventDefault(); open(pult.dataset.pult, pult.dataset.step); return; }
    const rec = e.target.closest('[data-recent-id]');
    if(rec){ openBlockById(rec.dataset.recentId); return; }
    const row = e.target.closest('[data-dash-open]');
    if(row){ open(row.dataset.dashOpen); }
  });

  document.getElementById('pultChronicle')?.addEventListener('click', () => {
    document.getElementById('btnChronicle')?.click();
  });
  document.getElementById('pultTableMode')?.addEventListener('click', () => {
    document.getElementById('btnTableMode')?.click();
  });
  document.querySelectorAll('.tab').forEach(t => {
    if(t.dataset.tab === 'home') t.addEventListener('click', () => setTimeout(render, 60));
  });
  window.homeDashboardSet = show;
  window.renderHomeDashboard = render;
  setTimeout(() => { if(typeof window.renderQuickStart === 'function') window.renderQuickStart(); else render(); }, 0);
  setTimeout(() => { show(true); }, 30);
})();


/* ═══ Поиск: с главной и из шапки ═══ */
(function(){
  [document.getElementById('topSearchTrigger')].forEach(btn=>{
    if(!btn) return;
    btn.addEventListener('click', ()=>{
      if(typeof openGo==='function') openGo();
    });
  });
})();
